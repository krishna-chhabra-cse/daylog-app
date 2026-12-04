// Daylog meal reminders (Supabase Edge Function "daylog-push").
//
// GET                      -> { publicKey }  the VAPID public key a phone needs to subscribe
// POST {action: "tick"}    -> sends the reminders that are due right now. Called every 5 minutes by pg_cron.
// POST {action: "timers"}  -> sends "Time's up" for focus timers that have ended (daylog_timers). Called every 30 s by pg_cron
//                             only when one is due.
//                             Both need the x-cron-secret header (CRON_SECRET), which only the cron jobs send. Without
//                             that secret set, both are refused.
// POST {action: "do"}      -> a button on a notification (water +1, no sugar yes/no, meal eaten/skipped). Signed per person,
//                             day and reminder by this function, so it needs no sign-in. Each reminder's buttons save once.
// POST {action: "test"}    -> sends a test reminder to the signed-in caller's own phones (needs their sign-in token).
//
// Reminders: at each meal's start time, that weekday's menu from the diet plan plus the rule (e.g. "No sugar");
// at the check-in time, "No sugar today?" if the day isn't ticked yet; the morning plan and night review at the times in
// Settings; water every 2 hours (10 am-8 pm) until the goal; one "log something" nudge at 9 pm (streak saver or diary);
// a ping when a task with a time is due; one-off reminders ("remind me at 5 to call Mom"); goal pings at the times in
// Focus settings (your why and your next task, skipped once all of today's 3 are done, after the night review, or after
// the night review time). Times follow each phone's time zone.
// Calm by design: goal pings, water and nudges stay quiet from half an hour after the night review time until the
// morning time, and at most DAILY_BUDGET of them go out a day. The person's own reminders, timed tasks, meals and the
// morning and night notes are times they set themselves, so those always go out.
//
// Secrets (Supabase -> Edge Functions -> Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET (the same value as
// the vault secret daylog_cron_secret the cron jobs send), and optionally PUSH_ACT_SECRET (signs notification buttons;
// falls back to the VAPID key). SUPABASE_URL and the server key are provided by Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVER_KEY = (() => {
  try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; if (k) return k; } catch { /* older projects */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
})();
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
// Its own key for button signatures; the VAPID key until PUSH_ACT_SECRET is set.
const ACT_SECRET = Deno.env.get("PUSH_ACT_SECRET") || VAPID_PRIVATE;
const db = createClient(SUPABASE_URL, SERVER_KEY, { auth: { persistSession: false } });

const MEALS: Record<string, string> = { b: "Breakfast", l: "Lunch", s: "Snacks", d: "Dinner", n: "Night" };
const WINDOW_MIN = 30;                         // a reminder can still go out up to 30 minutes after its time
const DAILY_BUDGET = 8;                        // goal pings, water and nudges a day, at most
// Pings the app sends on its own (not at a time the person set): these follow quiet hours and the daily budget.
const unasked = (slot: string) => /^(goal-|water-|nudge-)/.test(slot);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: CORS });

type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string; tz: string };
type Btn = { action: string; title: string };
type Note = { slot: string; title: string; body: string; url: string; sticky?: boolean; actions?: Btn[] };

const okClock = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const toMin = (c: string) => +c.slice(0, 2) * 60 + +c.slice(3);
const pretty = (c: string) => { const h = +c.slice(0, 2), m = c.slice(3); return `${h % 12 || 12}${m === "00" ? "" : ":" + m} ${h < 12 ? "AM" : "PM"}`; };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const shiftDay = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
// Compares two strings in the same time whatever they hold, so a secret can't be guessed one character at a time.
const safeEq = (a: string, b: string) => a.length === b.length && ![...a].reduce((x, c, i) => x | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0);
// Quiet hours: from half an hour after the night review time (so the night review and a 10 pm nudge still fit)
// until the morning time. With either time switched off, 11:30 pm and 7 am stand in.
function quietAt(meta: any, mins: number) {
  const night = meta?.settings?.nightAt === undefined ? "22:00" : meta.settings.nightAt;
  const morning = meta?.settings?.morningAt === undefined ? "08:00" : meta.settings.morningAt;
  const from = ((okClock(night) ? toMin(night) : 23 * 60) + WINDOW_MIN) % 1440, to = okClock(morning) ? toMin(morning) : 7 * 60;
  return from <= to ? mins >= from && mins < to : mins >= from || mins < to;
}

// Local date, minutes since midnight and weekday (0 = Sunday) in a time zone.
function localNow(tz: string) {
  let zone = tz; try { new Intl.DateTimeFormat("en", { timeZone: zone }); } catch { zone = "Asia/Kolkata"; }
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, mins: +p.hour * 60 + +p.minute, wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}

// What to eat for meal k on weekday wd: that day's plan, else the same-every-day plan.
const planFor = (meta: any, wd: number, k: string) => str(meta?.diet?.week?.[wd]?.[k]) || str(meta?.plan?.[k]);
const ruleOf = (meta: any) => (typeof meta?.diet?.rule === "string" ? meta.diet.rule.trim() : "No sugar");

function mealNote(meta: any, wd: number, k: string, from: string, to?: string): Note | null {
  const food = planFor(meta, wd, k); if (!food) return null;
  const rule = ruleOf(meta);
  return { slot: "meal-" + k, title: `${MEALS[k]} · ${pretty(from)}${okClock(to) ? "–" + pretty(to) : ""}`, body: food + (rule ? ` · ${rule}` : ""), url: "#today/health",
    actions: [{ action: "meal-ate-" + k, title: "Ate it" }, { action: "meal-skip-" + k, title: "Skipped" }] };
}

const didSomething = (x: any) => !!x && ((Array.isArray(x.tasks) && x.tasks.some((t: any) => t?.done)) || x.review?.done || str(x.note) || x.mood || x.water
  || (x.sleep?.bed && x.sleep?.wake) || x.cardio?.status);
const openTasks = (x: any) => (Array.isArray(x?.tasks) ? x.tasks : []).filter((t: any) => t && !t.dropped && !t.done && !t.moved);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

// The morning note: what today holds (tasks, dated events, placement steps).
function morningNote(meta: any, today: any, date: string, her: string): Note {
  const open = openTasks(today).length;
  const events = (Array.isArray(meta?.events) ? meta.events : []).filter((e: any) => e?.date === date && str(e.title)).map((e: any) => str(e.title));
  const steps = (Array.isArray(meta?.apps) ? meta.apps : []).filter((a: any) => a?.nextDate === date).map((a: any) => `${str(a.company)}${a.next ? " " + str(a.next) : ""}`.trim());
  const bits = [open ? `${plural(open, "task")} planned` : "", ...events.slice(0, 2), ...steps.slice(0, 2).map((x: string) => x + " today")].filter(Boolean);
  return { slot: "morning", title: `${her}: good morning ☀️`, body: bits.length ? bits.join(" · ") : "Nothing planned yet. Two minutes to plan your day?", url: "#today" };
}

// Days in a row with something logged, counting back from yesterday (today is still open).
async function streakBefore(userId: string, date: string) {
  const { data } = await db.from("daylog_docs").select("key,tasks:data->tasks,review:data->review,note:data->note,mood:data->mood,water:data->water,sleep:data->sleep,cardio:data->cardio")
    .eq("user_id", userId).gte("key", "day:" + shiftDay(date, -400)).lt("key", "day:" + date);
  const did = new Set((data ?? []).filter((r: any) => didSomething(r)).map((r: any) => r.key.slice(4)));
  let n = 0, d = shiftDay(date, -1);
  while (did.has(d)) { n++; d = shiftDay(d, -1); }
  return n;
}

// Reminders due now for one person.
async function dueFor(userId: string, meta: any, tz: string): Promise<{ date: string; notes: Note[] }> {
  const now = localNow(tz), notes: Note[] = [];
  const times = meta?.diet?.times ?? {};
  // Check-ins come from Tara (or whatever she's been renamed to in the app), in her voice.
  const her = str(meta?.settings?.buddy).replace(/[^\p{L} ]/gu, "").trim().slice(0, 20) || "Tara";
  for (const k of Object.keys(MEALS)) {
    const t = times[k]; if (!t || !okClock(t.from)) continue;
    const start = toMin(t.from);
    if (now.mins >= start && now.mins < start + WINDOW_MIN) { const n = mealNote(meta, now.wd, k, t.from, t.to); if (n) notes.push(n); }
  }
  const at = meta?.diet?.checkAt;
  if (okClock(at) && now.mins >= toMin(at) && now.mins < toMin(at) + WINDOW_MIN) {
    const { data } = await db.from("daylog_docs").select("data").eq("user_id", userId).eq("key", "day:" + now.date).maybeSingle();
    if (!data?.data?.nosugar) notes.push({ slot: "sugar", title: `${her}: ${ruleOf(meta).split("·")[0].trim() || "No sugar"} today? 🍬`, body: "Be honest with me 😄 Tap Yes or No. Every clean day counts.", url: "#today/health",
      actions: [{ action: "sugar-yes", title: "Yes" }, { action: "sugar-no", title: "No" }] });
  }
  let todayDoc: any;   // read once, only if a reminder below needs it
  const today = async () => {
    if (todayDoc === undefined) todayDoc = (await db.from("daylog_docs").select("data").eq("user_id", userId).eq("key", "day:" + now.date).maybeSingle()).data?.data ?? null;
    return todayDoc;
  };
  const dueAt = (c: unknown) => okClock(c) && now.mins >= toMin(c) && now.mins < toMin(c) + WINDOW_MIN;
  const morningAt = meta?.settings?.morningAt === undefined ? "08:00" : meta.settings.morningAt;
  const nightAt = meta?.settings?.nightAt === undefined ? "22:00" : meta.settings.nightAt;
  if (dueAt(morningAt)) notes.push(morningNote(meta, await today(), now.date, her));
  if (dueAt(nightAt)) {
    const x = await today();
    if (!x?.review?.done) {
      const c = (Array.isArray(x?.tasks) ? x.tasks : []).filter((t: any) => t && !t.dropped);
      notes.push({ slot: "night", title: `${her}: time to close the day 🌙`, url: "#today/reflect",
        body: c.length ? `${c.filter((t: any) => t.done).length} of ${c.length} tasks done. Two minutes for your night review?` : "Two minutes for your night review?" });
    }
  }
  // Tasks scheduled for a time today, and one-off reminders: each at its time, once.
  const durText = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m / 60} hr`);
  const timed = openTasks(await today()).filter((t: any) => okClock(t.time) && dueAt(t.time) && /^[\w-]{1,24}$/.test(String(t.id)));
  for (const t of timed) notes.push({ slot: "task-" + t.id, title: `${her}: ${str(t.text).slice(0, 80)}`, url: "#today",
    body: `It's ${pretty(t.time)}${Number(t.mins) > 0 ? " · " + durText(Number(t.mins)) : ""}. Ready? 💪` });
  for (const r of Array.isArray(meta?.reminders) ? meta.reminders : []) {
    if (r?.date === now.date && okClock(r.time) && dueAt(r.time) && str(r.text) && /^[\w-]{1,24}$/.test(String(r.id)))
      notes.push({ slot: "rem-" + r.id, title: `${her}: ${str(r.text).slice(0, 80)}`, body: `Reminder for ${pretty(r.time)} ⏰`, url: "#today" });
  }
  // Everything below is sent on Daylog's own initiative, so none of it goes out in quiet hours.
  if (quietAt(meta, now.mins)) return { date: now.date, notes };
  // Goal pings: your why, and the next of today's 3 (or the first open task), with Start and Not now buttons.
  // None once the night review is done or its time has passed: the day is closed by then.
  const pings: string[] = Array.isArray(meta?.settings?.pings) ? meta.settings.pings.filter(okClock) : ["13:00", "17:00", "22:30"];
  const closed = okClock(nightAt) && now.mins >= toMin(nightAt);
  for (const at of pings.slice(0, 4)) {
    if (!dueAt(at) || closed) continue;
    const x = await today(), tasks = Array.isArray(x?.tasks) ? x.tasks : [];
    if (x?.review?.done) continue;
    const top = (Array.isArray(x?.top3) ? x.top3 : []).map((id: string) => tasks.find((t: any) => t?.id === id)).filter((t: any) => t && !t.dropped);
    if (top.length === 3 && top.every((t: any) => t.done)) continue;          // the day is already won: no nagging
    const next = top.find((t: any) => !t.done && !t.moved) ?? (top.length ? null : openTasks(x)[0]);
    const goals = Array.isArray(meta?.goals) ? meta.goals.filter((g: any) => g && !g.done && str(g.title)) : [];
    const why = str(meta?.settings?.why) || str(goals[0]?.title) || "your goals";
    notes.push({ slot: "goal-" + at, title: `${her}: ${why.slice(0, 80)}`, url: "#focus",
      body: next ? `25 minutes of "${str(next.text).slice(0, 60)}" now? Phone down, timer on 💪` : "Pick your 3 for today. Takes 30 seconds.",
      ...(next ? { actions: [{ action: "focus-start", title: "Start 25 min" }, { action: "focus-later", title: "Not now" }] } : {}) });
  }
  // Nudges (Settings -> Nudges, each can be switched off on its own): low steps at 6 pm, a deadline in 1-2 days at 8 pm,
  // one "log something" nudge at 9 pm (the streak saver, else no diary for 3 days), "log today's steps" at 10 pm if none
  // are saved yet, and water every 2 hours until the goal.
  if (meta?.settings?.nudges !== false) {
    const off: string[] = Array.isArray(meta?.settings?.off) ? meta.settings.off : [];
    const nearly = (min: number) => now.mins >= min && now.mins < min + WINDOW_MIN;
    if (!off.includes("steps") && nearly(18 * 60)) {
      const goal = Number(meta?.settings?.stepGoal) || 8000;
      const [{ data: srow }, { data: drow }] = await Promise.all([
        db.from("daylog_steps").select("steps").eq("user_id", userId).eq("day", now.date).maybeSingle(),
        db.from("daylog_docs").select("data").eq("user_id", userId).eq("key", "day:" + now.date).maybeSingle(),
      ]);
      const n = Math.max(srow?.steps ?? 0, Number(drow?.data?.steps) || 0);
      if (n < goal / 2) notes.push({ slot: "nudge-steps", title: `${her}: only ${n.toLocaleString("en-IN")} steps so far 👀`, body: "Chalo, a 20-minute walk adds about 2,000. I'll be counting!", url: "#today" });
    }
    if (!off.includes("deadline") && nearly(20 * 60)) {
      const items = [
        ...(Array.isArray(meta?.events) ? meta.events : []).filter((e: any) => e?.type === "deadline" || e?.type === "eval").map((e: any) => ({ date: e.date, title: str(e.title) })),
        ...(Array.isArray(meta?.apps) ? meta.apps : []).filter((a: any) => a?.nextDate).map((a: any) => ({ date: a.nextDate, title: `${str(a.company)}${a.next ? " " + str(a.next) : ""}` })),
      ].filter((i) => typeof i.date === "string" && i.title).map((i) => ({ ...i, in: daysBetween(now.date, i.date) })).filter((i) => i.in >= 1 && i.in <= 2).sort((a, b) => a.in - b.in);
      if (items.length) notes.push({ slot: "nudge-deadline", title: `${her}: ${items[0].title} is ${items[0].in === 1 ? "tomorrow" : "in 2 days"} ⏰`,
        body: items.length > 1 ? `And ${items.length - 1} more coming up. Give it one focused hour tonight, you've got this 💪` : "Give it one focused hour tonight and tomorrow-you will thank you 💪", url: "#plan/calendar" });
    }
    // 9 pm: one nudge about logging, never two. The streak saver comes first; the diary line only when there is no streak to save.
    if (nearly(21 * 60)) {
      let note: Note | null = null;
      const x = await today();
      if (!off.includes("streak") && !didSomething(x)) {
        const n = await streakBefore(userId, now.date), left = openTasks(x).length;
        if (n >= 2) note = { slot: "nudge-log", title: `${her}: your ${n}-day streak ends tonight 🔥`, url: "#today",
          body: left ? `${plural(left, "task")} left. Tick one off, or log anything to keep it alive.` : "Log anything to keep it alive: a task, water, your mood or one diary line." };
      }
      if (!note && !off.includes("diary")) {
        const keys = [0, 1, 2].map((n) => "day:" + shiftDay(now.date, -n));
        const { data: rows } = await db.from("daylog_docs").select("key,data").eq("user_id", userId).in("key", keys);
        if (!(rows ?? []).some((r: any) => typeof r.data?.note === "string" && r.data.note.trim()))
          note = { slot: "nudge-log", title: `${her}: one line about today?`, body: "Aaj ek line likh do? Whatever the day was, one sentence is enough.", url: `#today/${now.date}` };
      }
      if (note) notes.push(note);
    }
    if (!off.includes("water")) {
      const h = [10, 12, 14, 16, 18, 20].find((hr) => nearly(hr * 60));
      if (h) {
        const goal = Number(meta?.settings?.waterGoal) || 8, w = Number((await today())?.water) || 0;
        if (w < goal) notes.push({ slot: "water-" + h, title: `${her}: water break 💧`, body: `${w} of ${goal} glasses so far. One more?`, url: "#today",
          actions: [{ action: "water", title: "+1 glass" }] });
      }
    }
    if (!off.includes("steps") && nearly(22 * 60)) {
      const [{ data: srow }, { data: drow }] = await Promise.all([
        db.from("daylog_steps").select("steps").eq("user_id", userId).eq("day", now.date).maybeSingle(),
        db.from("daylog_docs").select("data").eq("user_id", userId).eq("key", "day:" + now.date).maybeSingle(),
      ]);
      if (!(srow?.steps > 0) && !(Number(drow?.data?.steps) > 0)) notes.push({ slot: "nudge-logsteps", title: `${her}: how many steps today? 🚶`, body: "Check your pedometer and tell me before bed. Takes 10 seconds.", url: `#today/${now.date}/steps` });
    }
  }
  return { date: now.date, notes };
}

// Buttons that save an answer carry a signature for this person, day and reminder (slot), so the phone can send it
// with no sign-in, and a water button's signature can't be used to answer the sugar check.
const enc = new TextEncoder();
let hmacKey: Promise<CryptoKey> | null = null;
async function sign(u: string, d: string, slot: string) {
  hmacKey ??= crypto.subtle.importKey("raw", enc.encode("daylog-act:" + ACT_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey, enc.encode(`${u}|${d}|${slot}`)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// "ok" when the phone took it, "gone" when the phone unsubscribed (its row is removed), "retry" for anything else.
type Sent = "ok" | "gone" | "retry";
async function send(sub: Sub, note: Note, date: string): Promise<Sent> {
  try {
    const saves = (note.actions ?? []).some((b) => !b.action.startsWith("timer-") && !b.action.startsWith("focus-"));
    const act = saves && date ? { url: SUPABASE_URL + "/functions/v1/daylog-push", u: sub.user_id, d: date, slot: note.slot, sig: await sign(sub.user_id, date, note.slot) } : undefined;
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ title: note.title, body: note.body, url: note.url, tag: note.sticky ? `daylog-${note.slot}` : `daylog-${note.slot}-${date}`, sticky: !!note.sticky,
        actions: note.actions ?? [], act }),
      { TTL: note.sticky ? 600 : 3600, urgency: "high" });
    return "ok";
  } catch (e) {
    const code = (e as { statusCode?: number })?.statusCode;
    if (code === 404 || code === 410) { await db.from("daylog_push").delete().eq("endpoint", sub.endpoint); return "gone"; }   // phone unsubscribed
    console.error("push failed", code ?? "", String((e as Error)?.message ?? e).slice(0, 200));
    return "retry";
  }
}

async function metasFor(userIds: string[]) {
  const { data, error } = await db.from("daylog_docs").select("user_id,data").eq("key", "meta").in("user_id", userIds);
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.user_id, r.data]));
}

async function tick() {
  const { data: subs, error } = await db.from("daylog_push").select("endpoint,user_id,p256dh,auth,tz");
  if (error) throw error;
  if (!subs?.length) return { users: 0, sent: 0 };
  const byUser = new Map<string, Sub[]>();
  for (const s of subs as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  const metas = await metasFor([...byUser.keys()]);
  let sent = 0;
  for (const [userId, list] of byUser) {
    // One person's bad data or a failed query must not stop everyone after them from getting their reminders.
    try {
      const meta = metas.get(userId); if (!meta) continue;
      const { date, notes } = await dueFor(userId, meta, list[0].tz);
      if (!notes.length) continue;
      // Today's budget: goal pings, water and nudges already sent today (claims of failed sends are removed below).
      const { data: today, error: countErr } = await db.from("daylog_push_sent").select("slot").eq("user_id", userId).eq("day", date);
      if (countErr) { console.error("tick count failed", userId, countErr.message); continue; }
      let used = (today ?? []).filter((r: any) => unasked(r.slot)).length;
      for (const note of notes) {
        if (unasked(note.slot) && used >= DAILY_BUDGET) continue;
        // Claim the slot first; if it was already claimed (sent earlier), skip it.
        const { data: claimed, error } = await db.from("daylog_push_sent").upsert({ user_id: userId, day: date, slot: note.slot }, { onConflict: "user_id,day,slot", ignoreDuplicates: true }).select("slot");
        if (error) { console.error("tick claim failed", userId, note.slot, error.message); continue; }
        if (!claimed?.length) continue;
        if (unasked(note.slot)) used++;
        const results: Sent[] = [];
        for (const s of list) results.push(await send(s, note, date));
        sent += results.filter((r) => r === "ok").length;
        // No phone took it and at least one may next time: give the slot back, so the next tick (every 5 minutes,
        // while the reminder is still inside its 30-minute window) tries again. If one phone got it, keep the claim
        // so it never gets a second copy.
        if (!results.includes("ok") && results.includes("retry")) {
          const { error: relErr } = await db.from("daylog_push_sent").delete().eq("user_id", userId).eq("day", date).eq("slot", note.slot);
          if (relErr) console.error("tick release failed", userId, note.slot, relErr.message);
          else if (unasked(note.slot)) used--;
        }
      }
    } catch (e) {
      console.error("tick user failed", userId, String((e as Error)?.message ?? e).slice(0, 300));
    }
  }
  return { users: byUser.size, sent };
}

// Focus timers that have ended: take each row (deleting it, so it goes out once) and alert that person's phones.
async function timers() {
  const { data: due, error } = await db.from("daylog_timers").delete().lte("end_at", new Date(Date.now() + 5000).toISOString()).select("user_id,title,body");
  if (error) throw error;
  if (!due?.length) return { timers: 0, sent: 0 };
  const { data: subs } = await db.from("daylog_push").select("endpoint,user_id,p256dh,auth,tz").in("user_id", due.map((t) => t.user_id));
  let sent = 0;
  for (const t of due) {
    const brk = str(t.title) === "Break over";
    const note: Note = { slot: "timer", title: str(t.title) || "Time's up", body: str(t.body), url: "#today", sticky: true,
      actions: brk ? [{ action: "timer-stop", title: "Back to work" }] : [{ action: "timer-more", title: "+15 min" }, { action: "timer-done", title: "Done" }] };
    for (const s of (subs ?? []) as Sub[]) if (s.user_id === t.user_id && await send(s, note, "") === "ok") sent++;
  }
  return { timers: due.length, sent };
}

// Which buttons belong to which reminder: water only on a water ping, the sugar answers only on the sugar check, and
// a meal's buttons only on that meal's reminder (or a test reminder, which shows the next meal).
function fitsSlot(what: string, slot: string) {
  if (what === "water") return /^water-\d{1,2}$/.test(slot);
  if (what === "sugar-yes" || what === "sugar-no") return slot === "sugar";
  const m = /^meal-(ate|skip)-([blsdn])$/.exec(what);
  return !!m && (slot === "meal-" + m[2] || slot === "test");
}

// A button on a notification: check the signature, then save the answer into that day (the app merges it on its next sync).
// Each reminder's buttons work once: the first tap claims "act:<slot>" for that day, and a second tap only says so.
async function act(b: any) {
  const u = str(b?.u), d = str(b?.d), what = str(b?.what), sig = str(b?.sig), slot = str(b?.slot);
  if (!/^[0-9a-f-]{36}$/.test(u) || !/^\d{4}-\d\d-\d\d$/.test(d) || !sig || !/^[\w-]{1,40}$/.test(slot)) return reply(400, { error: "Bad request" });
  if (!safeEq(await sign(u, d, slot), sig)) return reply(403, { error: "Not allowed" });
  if (Math.abs(daysBetween(new Date().toISOString().slice(0, 10), d)) > 2) return reply(410, { error: "That reminder is too old" });
  const m = /^(water|sugar-yes|sugar-no|meal-(ate|skip)-([blsdn]))$/.exec(what);
  if (!m || !fitsSlot(what, slot)) return reply(400, { error: "Unknown button" });
  const { data: claimed, error: claimErr } = await db.from("daylog_push_sent").upsert({ user_id: u, day: d, slot: "act:" + slot }, { onConflict: "user_id,day,slot", ignoreDuplicates: true }).select("slot");
  if (claimErr) { console.error("act claim failed", claimErr.message); return reply(500, { error: "Could not save" }); }
  if (!claimed?.length) return reply(200, { title: "Already saved", body: "" });
  const release = () => db.from("daylog_push_sent").delete().eq("user_id", u).eq("day", d).eq("slot", "act:" + slot);
  const key = "day:" + d;
  let row: any, meta: any;
  try {
    [{ data: row }, meta] = await Promise.all([
      db.from("daylog_docs").select("data").eq("user_id", u).eq("key", key).maybeSingle(),
      metasFor([u]).then((x) => x.get(u)),
    ]);
  } catch (e) { await release(); throw e; }
  const x: any = row?.data && typeof row.data === "object" ? { ...row.data } : {};
  let title = "Saved", body = "";
  if (what === "water") {
    x.water = Math.min(40, (Number(x.water) || 0) + 1);
    const goal = Number(meta?.settings?.waterGoal) || 8;
    title = x.water >= goal ? "Water goal reached 🎉" : "Water +1 💧"; body = `${x.water} of ${goal} glasses today.`;
  } else if (what.startsWith("sugar-")) {
    x.nosugar = what === "sugar-yes" ? "yes" : "no";
    title = x.nosugar === "yes" ? "Nice, no sugar today ✅" : "Noted. Tomorrow is a fresh start 💪";
  } else {
    const k = m[3], wd = new Date(d + "T12:00:00Z").getUTCDay();
    x.meals = { ...(x.meals && typeof x.meals === "object" ? x.meals : {}) };
    x.meals[k] = m[2] === "ate" ? (str(x.meals[k]) || planFor(meta, wd, k) || "Ate it") : "Skipped";
    title = `${MEALS[k]}: ${m[2] === "ate" ? "eaten ✅" : "skipped"}`; body = m[2] === "ate" ? x.meals[k].slice(0, 120) : "";
  }
  const { error } = await db.from("daylog_docs").upsert({ user_id: u, key, data: x, updated_at: new Date().toISOString() }, { onConflict: "user_id,key" });
  // Not saved: give the claim back so the same button can be tapped again.
  if (error) { console.error("act save failed", error.message); await release(); return reply(500, { error: "Could not save" }); }
  return reply(200, { title, body });
}

// A test reminder for the caller: the next meal on today's plan, or a plain line if the plan is empty.
async function test(token: string) {
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return reply(401, { error: "Sign in again to send a test reminder." });
  const { data: subs } = await db.from("daylog_push").select("endpoint,user_id,p256dh,auth,tz").eq("user_id", u.user.id);
  if (!subs?.length) return reply(404, { error: "Turn on phone reminders on this phone first." });
  const meta = (await metasFor([u.user.id])).get(u.user.id);
  const now = localNow(subs[0].tz), times = meta?.diet?.times ?? {};
  const next = Object.keys(MEALS).filter((k) => okClock(times[k]?.from) && planFor(meta, now.wd, k))
    .sort((a, b) => toMin(times[a].from) - toMin(times[b].from)).find((k) => toMin(times[k].from) >= now.mins)
    ?? Object.keys(MEALS).find((k) => okClock(times[k]?.from) && planFor(meta, now.wd, k));
  const note = (next && mealNote(meta, now.wd, next, times[next].from, times[next].to)) || { slot: "test", title: "Daylog reminders are on", body: "Add your diet plan in Settings to get meal reminders.", url: "#settings" };
  note.slot = "test";
  let sent = 0;
  for (const s of subs as Sub[]) if (await send(s, { ...note, title: "Test · " + note.title }, now.date) === "ok") sent++;
  return reply(sent ? 200 : 502, sent ? { sent } : { error: "The phone did not accept the reminder. Turn reminders off and on again." });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return reply(503, { error: "Reminders are not set up yet: add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Supabase." });
  webpush.setVapidDetails("https://www.krishnagoat.cv", VAPID_PUBLIC, VAPID_PRIVATE);
  if (req.method === "GET") return reply(200, { publicKey: VAPID_PUBLIC });
  if (req.method !== "POST") return reply(405, { error: "Use GET or POST" });
  let body: { action?: string; [k: string]: unknown } = {};
  try { body = await req.json(); } catch { /* empty body */ }
  // tick and timers run for every user with the server key, so only the cron jobs may call them. No secret set
  // means nobody can (fail closed): set CRON_SECRET together with the vault secret the cron jobs send.
  if ((body.action === "tick" || body.action === "timers") && !(CRON_SECRET && safeEq(req.headers.get("x-cron-secret") ?? "", CRON_SECRET)))
    return reply(401, { error: "Not allowed" });
  try {
    if (body.action === "tick") return reply(200, await tick());
    if (body.action === "timers") return reply(200, await timers());
    if (body.action === "do") return await act(body);
    if (body.action === "test") return await test((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
    return reply(400, { error: "Unknown action" });
  } catch (e) {
    console.error("daylog-push failed", String((e as Error)?.message ?? e).slice(0, 300));
    return reply(500, { error: "Something went wrong sending reminders." });
  }
});
