// Shared checks for the AI functions (assistant, coach letters, voice). Files starting with "_" are not routes on Vercel.
//
// Who can use AI: only a signed-in Daylog account whose email is in AI_ALLOWED_EMAILS, at most AI_DAILY_LIMIT
// AI requests a day across the assistant and coach letters (default 100). Everyone else is turned away before Claude is called.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://kurjdqvchzvlhqwmalme.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_FRVTi_xRG5_X9lvOma3UUw_-buWAh_d';

export const json = (status, body) => ({ status, body });

// The request body as an object ({} when empty), or null when it is not valid JSON.
export function readBody(req) {
  if (typeof req.body !== 'string') return req.body && typeof req.body === 'object' ? req.body : {};
  try { const b = JSON.parse(req.body || '{}'); return b && typeof b === 'object' ? b : {}; } catch { return null; }
}

// Signed-in Supabase user for this access token, or null.
async function userFor(token) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  return r.ok ? r.json() : null;
}

// Counts one AI request against today's limit with the user's token. daylog_ai_take only ever counts for that user, and
// nobody can write the counter directly (supabase.sql). Returns the new count.
async function takeOne(token) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/daylog_ai_take`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}',
  });
  if (!r.ok) throw new Error('usage counter unavailable');
  return Number(await r.json());
}

// Returns { error } (a ready response) or { user, left, body } when the caller may use AI right now.
// count: false checks who is calling without using up one of today's AI requests (used by the voice function).
// check(body): the caller's own checks of the request, returning a ready error response or nothing. It runs (with the
// size limit) before a request is counted, so a too-large or empty request never uses up one of today's requests.
export async function allowAI(req, what = 'AI', { count = true, key = 'ANTHROPIC_API_KEY', check = null, maxBody = 4_500_000 } = {}) {
  if (req.method !== 'POST') return { error: json(405, { error: 'Use POST' }) };
  if (!process.env[key]) return { error: json(503, { error: `Not set up yet: add ${key} in Vercel.` }) };
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return { error: json(401, { error: `Sign in to use ${what}.` }) };
  const user = await userFor(token);
  if (!user?.email) return { error: json(401, { error: `Sign in again to use ${what}.` }) };
  const allowed = String(process.env.AI_ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(String(user.email).toLowerCase())) return { error: json(403, { error: `${what} is not turned on for this account.` }) };
  const body = readBody(req);
  if (!body) return { error: json(400, { error: 'That request could not be read.' }) };
  const size = typeof req.body === 'string' ? req.body.length : JSON.stringify(body).length;
  if (size > maxBody) return { error: json(413, { error: 'That is too much to send in one go.' }) };
  const bad = check ? check(body) : null;
  if (bad) return { error: bad };
  if (!count) return { user, left: null, body };
  const limit = Number(process.env.AI_DAILY_LIMIT) || 100;
  const used = await takeOne(token);
  if (used > limit) return { error: json(429, { error: `That's ${limit} AI requests today. Try again tomorrow.` }) };
  return { user, left: Math.max(0, limit - used), body };
}

// Turns a thrown error into a friendly response, logging the detail for Vercel's logs.
export function failed(err, Anthropic, where) {
  const status = err instanceof Anthropic.RateLimitError ? 429
    : err instanceof Anthropic.AuthenticationError ? 503
    : err instanceof Anthropic.APIError ? 502 : 500;
  console.error(`${where} failed:`, err?.status ?? '', err?.message ?? err);
  return json(status, {
    error: status === 429 ? 'The AI is busy right now. Try again in a minute.'
      : status === 503 ? 'The AI key in Vercel is not working. Check ANTHROPIC_API_KEY.'
      : 'Something went wrong. Try again.',
  });
}

export function send(res, out) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(out.status).json(out.body);
}
