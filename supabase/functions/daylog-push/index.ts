// Daylog meal reminders (Supabase Edge Function "daylog-push").
//
// GET                      -> { publicKey }  the VAPID public key a phone needs to subscribe
// POST {action: "tick"}    -> sends the reminders that are due right now. Called every 5 minutes by pg_cron.
//                             Safe for anyone to call: it only sends what is due, and each reminder once a day.
// POST {action: "timers"}  -> sends "Time's up" for focus timers that have ended (daylog_timers). Called every 30 s by pg_cron
//                             only when one is due. Safe for anyone to call for the same reason.
// POST {action: "test"}    -> sends a test reminder to the signed-in caller's own phones (needs their sign-in token).
//
// Reminders: at each meal's start time, that weekday's menu from the diet plan plus the rule (e.g. "No sugar");
// at the check-in time, "No sugar today?" if the day isn't ticked yet. Times follow each phone's time zone.
//
// Secrets (Supabase -> Edge Functions -> Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY. SUPABASE_URL and the
// server key are provided by Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVER_KEY = (() => {
  try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; if (k) return k; } catch { /* older projects */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
})();
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const db = createClient(SUPABASE_URL, SERVER_KEY, { auth: { persistSession: false } });

const MEALS: Record<string, string> = { b: "Breakfast", l: "Lunch", s: "Snacks", d: "Dinner", n: "Night" };
const WINDOW_MIN = 30;                         // a reminder can still go out up to 30 minutes after its time
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: CORS });

type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string; tz: string };
type Note = { slot: string; title: string; body: string; url: string; sticky?: boolean };

const okClock = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const toMin = (c: string) => +c.slice(0, 2) * 60 + +c.slice(3);
const pretty = (c: string) => { const h = +c.slice(0, 2), m = c.slice(3); return `${h % 12 || 12}${m === "00" ? "" : ":" + m} ${h < 12 ? "AM" : "PM"}`; };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const shiftDay = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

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
  return { slot: "meal-" + k, title: `${MEALS[k]} · ${pretty(from)}${okClock(to) ? "–" + pretty(to) : ""}`, body: food + (rule ? ` · ${rule}` : ""), url: "#home" };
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
    if (!data?.data?.nosugar) notes.push({ slot: "sugar", title: `${her}: ${ruleOf(meta).split("·")[0].trim() || "No sugar"} today? 🍬`, body: "Be honest with me 😄 Tap to tick it. Every clean day counts.", url: "#home" });
  }
  // Nudges (Settings -> Nudges): low steps at 6 pm, a deadline in 1-2 days at 8 pm, no diary for 3 days at 9 pm,
  // and "log today's steps" at 10 pm if none are saved yet.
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
    if (nearly(20 * 60)) {
      const items = [
        ...(Array.isArray(meta?.events) ? meta.events : []).filter((e: any) => e?.type === "deadline" || e?.type === "eval").map((e: any) => ({ date: e.date, title: str(e.title) })),
        ...(Array.isArray(meta?.apps) ? meta.apps : []).filter((a: any) => a?.nextDate).map((a: any) => ({ date: a.nextDate, title: `${str(a.company)}${a.next ? " " + str(a.next) : ""}` })),
      ].filter((i) => typeof i.date === "string" && i.title).map((i) => ({ ...i, in: daysBetween(now.date, i.date) })).filter((i) => i.in >= 1 && i.in <= 2).sort((a, b) => a.in - b.in);
      if (items.length) notes.push({ slot: "nudge-deadline", title: `${her}: ${items[0].title} is ${items[0].in === 1 ? "tomorrow" : "in 2 days"} ⏰`,
        body: items.length > 1 ? `And ${items.length - 1} more coming up. Give it one focused hour tonight, you've got this 💪` : "Give it one focused hour tonight and tomorrow-you will thank you 💪", url: "#board" });
    }
    if (nearly(21 * 60)) {
      const keys = [0, 1, 2].map((n) => "day:" + shiftDay(now.date, -n));
      const { data: rows } = await db.from("daylog_docs").select("key,data").eq("user_id", userId).in("key", keys);
      if (!(rows ?? []).some((r: any) => typeof r.data?.note === "string" && r.data.note.trim())) notes.push({ slot: "nudge-diary", title: `${her}: no diary for 3 days 🥺`, body: "I miss hearing about your day. Just one line?", url: "#today" });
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

async function send(sub: Sub, note: Note, date: string): Promise<boolean> {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ title: note.title, body: note.body, url: note.url, tag: note.sticky ? `daylog-${note.slot}` : `daylog-${note.slot}-${date}`, sticky: !!note.sticky }),
      { TTL: note.sticky ? 600 : 3600, urgency: "high" });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number })?.statusCode;
    if (code === 404 || code === 410) await db.from("daylog_push").delete().eq("endpoint", sub.endpoint);   // phone unsubscribed
    else console.error("push failed", code ?? "", String((e as Error)?.message ?? e).slice(0, 200));
    return false;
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
    const meta = metas.get(userId); if (!meta) continue;
    const { date, notes } = await dueFor(userId, meta, list[0].tz);
    for (const note of notes) {
      // Claim the slot first; if it was already claimed (sent earlier), skip it.
      const { data: claimed } = await db.from("daylog_push_sent").upsert({ user_id: userId, day: date, slot: note.slot }, { onConflict: "user_id,day,slot", ignoreDuplicates: true }).select("slot");
      if (!claimed?.length) continue;
      for (const s of list) if (await send(s, note, date)) sent++;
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
    const note: Note = { slot: "timer", title: str(t.title) || "Time's up", body: str(t.body), url: "#today", sticky: true };
    for (const s of (subs ?? []) as Sub[]) if (s.user_id === t.user_id && await send(s, note, "")) sent++;
  }
  return { timers: due.length, sent };
}

// A test reminder for the caller: the next meal on today's plan, or a plain line if the plan is empty.
async function test(token: string) {
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return reply(401, { error: "Sign in again to send a test reminder." });
  const { data: subs } = await db.from("daylog_push").select("endpoint,user_id,p256dh,auth,tz").eq("user_id", u.user.id);
  if (!subs?.length) return reply(404, { error: "Turn on meal reminders on this phone first." });
  const meta = (await metasFor([u.user.id])).get(u.user.id);
  const now = localNow(subs[0].tz), times = meta?.diet?.times ?? {};
  const next = Object.keys(MEALS).filter((k) => okClock(times[k]?.from) && planFor(meta, now.wd, k))
    .sort((a, b) => toMin(times[a].from) - toMin(times[b].from)).find((k) => toMin(times[k].from) >= now.mins)
    ?? Object.keys(MEALS).find((k) => okClock(times[k]?.from) && planFor(meta, now.wd, k));
  const note = (next && mealNote(meta, now.wd, next, times[next].from, times[next].to)) || { slot: "test", title: "Daylog reminders are on", body: "Add your diet plan in Settings to get meal reminders.", url: "#settings" };
  note.slot = "test";
  let sent = 0;
  for (const s of subs as Sub[]) if (await send(s, { ...note, title: "Test · " + note.title }, now.date)) sent++;
  return reply(sent ? 200 : 502, sent ? { sent } : { error: "The phone did not accept the reminder. Turn reminders off and on again." });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return reply(503, { error: "Reminders are not set up yet: add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Supabase." });
  webpush.setVapidDetails("https://www.krishnagoat.cv", VAPID_PUBLIC, VAPID_PRIVATE);
  if (req.method === "GET") return reply(200, { publicKey: VAPID_PUBLIC });
  if (req.method !== "POST") return reply(405, { error: "Use GET or POST" });
  let body: { action?: string } = {};
  try { body = await req.json(); } catch { /* empty body */ }
  try {
    if (body.action === "tick") return reply(200, await tick());
    if (body.action === "timers") return reply(200, await timers());
    if (body.action === "test") return await test((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
    return reply(400, { error: "Unknown action" });
  } catch (e) {
    console.error("daylog-push failed", String((e as Error)?.message ?? e).slice(0, 300));
    return reply(500, { error: "Something went wrong sending reminders." });
  }
});
