// AI capture: reads typed notes and/or photos of handwritten diary pages and returns what belongs where in Daylog
// (tasks, deadlines, diary, meals, health, expenses, calendar events, job applications). Nothing is saved here:
// the app shows the result for review and only adds what the person keeps.
//
// Who can use it: only a signed-in Daylog account whose email is listed in AI_ALLOWED_EMAILS, at most
// AI_DAILY_LIMIT reads a day (default 30). Everyone else is turned away before Claude is called, so it costs nothing.
//
// Vercel environment variables: ANTHROPIC_API_KEY (required), AI_ALLOWED_EMAILS (comma-separated, required),
// AI_DAILY_LIMIT (optional). SUPABASE_URL / SUPABASE_ANON_KEY default to the public values in config.js.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://kurjdqvchzvlhqwmalme.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_FRVTi_xRG5_X9lvOma3UUw_-buWAh_d';
const MAX_IMAGES = 4, MAX_TEXT = 20000, MAX_IMAGE_B64 = 1_500_000;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

// Optional fields are plain values ("" or 0 = not given) rather than nullable unions: every union makes the
// constrained-output grammar bigger, and the API rejects grammars that are too large. The app ignores "" and 0.
const day = z.string().describe('YYYY-MM-DD');
const opt = (d) => z.string().describe(d + ' Empty string if not given.');
const Capture = z.object({
  summary: z.string().describe('One short sentence saying what was found, e.g. "3 tasks for this week, 1 exam, a diary entry for Monday".'),
  tasks: z.array(z.object({
    date: day.describe('The day the task should sit on (YYYY-MM-DD). Today if no day is given.'),
    text: z.string(),
    cat: z.enum(['placement', 'study', 'college', 'health', 'personal']),
    due: opt('A separate due date (YYYY-MM-DD), only if written.'),
    mins: z.number().int().describe('Expected minutes, only if stated; 0 otherwise.'),
  })),
  deadlines: z.array(z.object({
    date: day,
    title: z.string(),
    type: z.enum(['deadline', 'eval']).describe('eval = exam, test, quiz, viva or evaluation; deadline = anything else that is due.'),
  })),
  events: z.array(z.object({
    date: day,
    end: opt('Last day (YYYY-MM-DD), only for events lasting several days.'),
    title: z.string(),
    type: z.enum(['holiday', 'home', 'other']).describe('home = a trip home.'),
  })),
  diary: z.array(z.object({
    date: day,
    text: z.string().describe('The diary entry in the writer\'s own words, lightly cleaned up. Never invent content.'),
    private: z.boolean().describe('True only if the writer marks it private or it is clearly very personal.'),
  })),
  meals: z.array(z.object({
    date: day,
    meal: z.enum(['b', 'l', 's', 'd', 'n']).describe('b breakfast, l lunch, s snacks, d dinner, n late-night food.'),
    text: z.string(),
  })),
  health: z.array(z.object({
    date: day,
    water: z.number().int().describe('Glasses of water; 0 if not written.'),
    mood: z.number().int().describe('1 rough, 2 low, 3 okay, 4 good, 5 great, only if the writer says how the day felt; 0 otherwise.'),
    bed: opt('Bedtime as HH:MM, 24-hour.'),
    wake: opt('Wake-up time as HH:MM, 24-hour.'),
    cardio: opt('One of: done; trainer (the trainer missed the class); skipped (I skipped); rest (holiday).'),
  })),
  expenses: z.array(z.object({
    date: day,
    item: z.string(),
    amt: z.number().describe('Amount in rupees.'),
    cat: z.string().describe('One of the listed spending categories.'),
    sub: opt('A finer label, e.g. "auto" under travel.'),
  })),
  jobs: z.array(z.object({
    company: z.string(),
    role: opt('The role.'),
    status: z.enum(['todo', 'applied', 'oa', 'interview', 'offer', 'rejected']),
    next: opt('The next step, e.g. "OA" or "HR round".'),
    nextDate: opt('Date of the next step (YYYY-MM-DD).'),
  })),
  dietPlan: z.object({
    days: z.array(z.object({
      weekday: z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
      meal: z.enum(['b', 'l', 's', 'd', 'n']).describe('b breakfast, l lunch, s snacks, d dinner, n late-night.'),
      text: z.string().describe('What to eat, as written (portions included), shortened only if very long.'),
    })),
    times: z.array(z.object({
      meal: z.enum(['b', 'l', 's', 'd', 'n']),
      from: z.string().describe('Start time as HH:MM, 24-hour.'),
      to: opt('End time as HH:MM, 24-hour.'),
    })),
    rules: z.array(z.string()).describe('At most 2 very short rules to repeat with every meal reminder, e.g. "No sugar", "1 chapati or ½ cup rice per meal".'),
  }).describe('Only for a weekly diet chart or meal plan. Leave every list empty otherwise.'),
  unclear: z.array(z.string()).describe('Anything you could not read or place, quoted briefly so the writer can add it by hand.'),
});

const SYSTEM = `You turn a student's notes and handwritten diary pages into entries for Daylog, their day planner.
Put each thing where it belongs:
- tasks: things to do. Use the day they are written for; "tomorrow", "Friday", "next week" are relative to the page's own date if one is written on it, otherwise to today.
- deadlines: anything due (assignments, submissions, forms) and exams or evaluations. These go on the deadline board.
- events: holidays, trips home and other calendar events that are not tasks or deadlines.
- diary: reflections about the day, in the writer's own words. Keep the writer's voice; fix only obvious spelling. One entry per day.
- meals, health: what they ate, water, mood, sleep and cardio, only when actually written.
- expenses: money spent, in rupees, with the closest listed category.
- jobs: job or internship applications and their next steps.
- dietPlan: a weekly diet chart or meal plan (what to eat on each weekday, and at what times). It is a plan, not what was eaten, so it never goes in meals. If the writer says they want to cut sugar, include "No sugar" in its rules.
Rules: never invent anything that is not written. If a word is unreadable, leave it out of the entry and add a short quote to "unclear". If the same thing fits two places, choose the one that is most useful (a task with a hard due date is a deadline). Leave lists empty when nothing fits. Hindi or Hinglish is fine; write entries in the language used.`;

const json = (status, body) => ({ status, body });

// Signed-in Supabase user for this access token, or null.
async function userFor(token) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  return r.ok ? r.json() : null;
}

// Counts this read against today's limit, as the user (row-level security applies). Returns the new count.
async function takeOne(token) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/daylog_ai_take`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}',
  });
  if (!r.ok) throw new Error('usage counter unavailable');
  return Number(await r.json());
}

async function run(req) {
  if (req.method !== 'POST') return json(405, { error: 'Use POST' });
  if (!process.env.ANTHROPIC_API_KEY) return json(503, { error: 'AI is not set up yet: add ANTHROPIC_API_KEY in Vercel.' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Sign in to use AI capture.' });
  const user = await userFor(token);
  if (!user?.email) return json(401, { error: 'Sign in again to use AI capture.' });
  const allowed = String(process.env.AI_ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(String(user.email).toLowerCase())) return json(403, { error: 'AI capture is not turned on for this account.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const text = String(body.text || '').slice(0, MAX_TEXT).trim();
  const images = (Array.isArray(body.images) ? body.images : []).slice(0, MAX_IMAGES)
    .filter(i => i && IMAGE_TYPES.has(i.media_type) && typeof i.data === 'string' && i.data.length <= MAX_IMAGE_B64);
  if (!text && !images.length) return json(400, { error: 'Write some notes or add a photo first.' });

  const limit = Number(process.env.AI_DAILY_LIMIT) || 30;
  const used = await takeOne(token);
  if (used > limit) return json(429, { error: `That's ${limit} AI reads today. Try again tomorrow.` });

  const today = /^\d{4}-\d\d-\d\d$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const spendCats = (Array.isArray(body.spendCats) ? body.spendCats : []).map(String).slice(0, 40);
  const context = `Today is ${body.weekday ? String(body.weekday).slice(0, 12) + ', ' : ''}${today}.
Spending categories: ${spendCats.join(', ') || 'food, travel, shop, bills, study, health, fun, other'}.`;

  const client = new Anthropic();
  const format = betaZodOutputFormat(Capture);
  const content = [
    ...images.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.media_type, data: i.data } })),
    { type: 'text', text: `${context}\n\n${text ? `Notes:\n${text}` : 'Read the photo(s).'}` },
  ];
  const base = {
    model: 'claude-sonnet-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',                      // if a safety check declines, the API retries on another model
    system: SYSTEM,
  };
  let result;
  try {
    const response = await client.beta.messages.parse({ ...base, output_config: { effort: 'medium', format }, messages: [{ role: 'user', content }] });
    if (response.stop_reason === 'refusal') return json(422, { error: 'The AI could not read this one. Try typing it instead.' });
    if (response.stop_reason === 'max_tokens' || !response.parsed_output) return json(502, { error: 'That was too much to read at once. Try fewer pages.' });
    result = response.parsed_output;
  } catch (err) {
    if (!(err instanceof Anthropic.BadRequestError)) throw err;
    // The output format itself was rejected (e.g. "grammar too large"): ask for the same shape as plain JSON once.
    console.error('capture: structured output rejected, retrying as plain JSON:', err.message);
    const response = await client.beta.messages.create({
      ...base, output_config: { effort: 'medium' },
      messages: [{ role: 'user', content: [...content, { type: 'text', text: `Reply with only one JSON object, no other text, matching this JSON Schema:\n${JSON.stringify(format.schema)}` }] }],
    });
    if (response.stop_reason === 'refusal') return json(422, { error: 'The AI could not read this one. Try typing it instead.' });
    const raw = response.content.filter(b => b.type === 'text').map(b => b.text).join('');
    const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
    let parsed = null;
    try { parsed = Capture.safeParse(JSON.parse(raw.slice(start, end + 1))); } catch { parsed = null; }
    if (!parsed?.success) return json(502, { error: response.stop_reason === 'max_tokens' ? 'That was too much to read at once. Try fewer pages.' : 'Could not understand the AI\'s answer. Try again.' });
    result = parsed.data;
  }
  return json(200, { result, left: Math.max(0, limit - used) });
}

export default async function handler(req, res) {
  let out;
  try {
    out = await run(req);
  } catch (err) {
    const status = err instanceof Anthropic.RateLimitError ? 429
      : err instanceof Anthropic.AuthenticationError ? 503
      : err instanceof Anthropic.APIError ? 502 : 500;
    out = json(status, {
      error: status === 429 ? 'The AI is busy right now. Try again in a minute.'
        : status === 503 ? 'The AI key in Vercel is not working. Check ANTHROPIC_API_KEY.'
        : 'Something went wrong reading that. Try again.',
    });
    console.error('capture failed:', err?.status ?? '', err?.message ?? err);
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(out.status).json(out.body);
}
