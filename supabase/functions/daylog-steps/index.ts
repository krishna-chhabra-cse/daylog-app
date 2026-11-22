// Daylog steps inbox (Supabase Edge Function "daylog-steps").
//
// A phone automation sends today's step count to your private link:
//   GET  .../functions/v1/daylog-steps?t=YOUR_SECRET&steps=8432            (date defaults to today, India time)
//   POST .../functions/v1/daylog-steps?t=YOUR_SECRET   body {"steps": 8432, "date": "2026-11-22"}
// The secret comes from Daylog (Settings -> Steps from your phone). Only its SHA-256 hash is stored, in daylog_inbox.
// Steps only go up within a day, so a lower number never replaces a higher one already saved.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SERVER_KEY = (() => {
  try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; if (k) return k; } catch { /* older projects */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
})();
const db = createClient(Deno.env.get("SUPABASE_URL")!, SERVER_KEY, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: CORS });

const sha256 = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");
const todayIn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const okDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "GET" && req.method !== "POST") return reply(405, { error: "Use GET or POST" });
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  if (req.method === "POST") { try { body = await req.json(); } catch { /* query only */ } }
  const token = String(url.searchParams.get("t") ?? body.t ?? "").trim();
  if (token.length < 20) return reply(401, { error: "Missing or wrong link. Copy it again from Daylog." });

  const { data: owner } = await db.from("daylog_inbox").select("user_id").eq("token_hash", await sha256(token)).maybeSingle();
  if (!owner) return reply(401, { error: "This link is not active any more. Copy the new one from Daylog." });

  const raw = String(url.searchParams.get("steps") ?? body.steps ?? "").replace(/[^\d]/g, "");
  const steps = Number(raw);
  if (!raw || !Number.isFinite(steps) || steps < 0 || steps > 200000) return reply(400, { error: "Send steps as a number, e.g. steps=8432" });
  const given = url.searchParams.get("date") ?? body.date;
  const day = okDate(given) ? given : todayIn(String(url.searchParams.get("tz") ?? body.tz ?? "Asia/Kolkata"));

  const { data: had } = await db.from("daylog_steps").select("steps").eq("user_id", owner.user_id).eq("day", day).maybeSingle();
  const keep = Math.max(steps, had?.steps ?? 0);
  const { error } = await db.from("daylog_steps").upsert({ user_id: owner.user_id, day, steps: keep, source: "phone", updated_at: new Date().toISOString() }, { onConflict: "user_id,day" });
  if (error) { console.error("steps save failed", error.message); return reply(500, { error: "Could not save. Try again." }); }
  return reply(200, { ok: true, day, steps: keep });
});
