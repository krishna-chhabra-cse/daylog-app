// Ask Daylog: a chat assistant that answers questions about your own Daylog data.
//
// The app sends the conversation plus a snapshot of your data: days (tasks, health, meals, diary, reviews),
// deadlines and events, placements, DSA topics, routines, diet plan, expenses and streaks. Private notes are never
// included: the app leaves them out before sending, and this function never stores anything.
//
// Who can use it, and the daily limit: see _auth.mjs. Model: Claude Haiku 5.5 at medium effort.
import Anthropic from '@anthropic-ai/sdk';
import { allowAI, failed, json, send } from './_auth.mjs';

const MAX_DATA = 600_000, MAX_TURNS = 24, MAX_MSG = 4000;

const SYSTEM = `You are Ask Daylog, a personal assistant inside Daylog, a student's day planner and journal.
You answer the user's questions about their own life using the Daylog data below: tasks and how many got done, deadlines and exams, the board, health (sleep, water, cardio, mood), meals and the diet plan, the no-sugar check, diary entries and night reviews, expenses and budget, placements and DSA practice, routines, the daily timetable and streaks.

How to answer:
- Base answers on the data. Count and add up carefully, and say which dates you mean. If the data doesn't contain the answer, say so plainly instead of guessing.
- Dates are written YYYY-MM-DD. "Today" is given below; work out "this week", "yesterday", "last month" from it. Weeks start on Monday.
- Be brief and direct, like a friend who knows their schedule: a short answer first, then a few bullets only if they help. Amounts are in rupees (₹).
- You can suggest what to focus on, how to plan a day, or patterns you notice (for example sleep and mood), but you cannot change anything in Daylog. If asked to add or edit something, tell them where to do it in the app (AI capture adds things from notes).
- For health, diet or money, give practical, everyday suggestions; for anything medical, suggest checking with a doctor.
- Reply in the language the user writes in (Hindi and Hinglish are fine).`;

async function run(req) {
  const ok = await allowAI(req, 'Ask Daylog');
  if (ok.error) return ok.error;

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const data = typeof body.data === 'string' ? body.data : JSON.stringify(body.data ?? {});
  if (data.length > MAX_DATA) return json(413, { error: 'Your data is too large to send in one go.' });
  const turns = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-MAX_TURNS).map(m => ({ role: m.role, content: m.content.slice(0, MAX_MSG) }));
  while (turns.length && turns[0].role !== 'user') turns.shift();     // a conversation must start with the user
  if (!turns.length || turns[turns.length - 1].role !== 'user') return json(400, { error: 'Ask a question first.' });

  const today = /^\d{4}-\d\d-\d\d$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const weekday = body.weekday ? String(body.weekday).slice(0, 12) + ', ' : '';

  const client = new Anthropic();
  const response = await client.messages.create({
    model: 'claude-haiku-5-5',
    max_tokens: 16000,
    output_config: { effort: 'medium' },
    cache_control: { type: 'ephemeral' },        // the data stays the same through a conversation, so later questions are cheaper
    system: [
      { type: 'text', text: SYSTEM },
      { type: 'text', text: `The user's Daylog data (JSON):\n${data}` },
    ],
    messages: [
      ...turns.slice(0, -1),
      { role: 'user', content: `(Today is ${weekday}${today}.)\n\n${turns[turns.length - 1].content}` },
    ],
  });
  if (response.stop_reason === 'refusal') return json(200, { reply: "I can't help with that one. Try asking it a different way.", left: ok.left });
  const reply = response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
  if (!reply) return json(502, { error: 'No answer came back. Try again.' });
  return json(200, { reply: response.stop_reason === 'max_tokens' ? reply + '…' : reply, left: ok.left });
}

export default async function handler(req, res) {
  let out;
  try { out = await run(req); } catch (err) { out = failed(err, Anthropic, 'chat'); }
  send(res, out);
}
