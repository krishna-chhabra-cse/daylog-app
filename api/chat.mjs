// Weekly coach letters: a short personal letter about one week, written from your Daylog data.
// (Questions and changes go through the assistant, api/assistant.mjs.)
//
// The app sends a snapshot of your data. Private notes are never included: the app leaves them out before sending,
// and this function never stores anything.
//
// Who can use it, and the daily limit: see _auth.mjs. Model: Claude Haiku 5.5 at medium effort.
import Anthropic from '@anthropic-ai/sdk';
import { allowAI, failed, json, send } from './_auth.mjs';

const MAX_DATA = 600_000, MAX_TURNS = 24, MAX_MSG = 4000;

// Weekly coach letter: same data, written as a short personal letter about one week.
const COACH = {
  loving: (her) => `You are ${her}, the user's loving girlfriend-style AI companion inside Daylog, their day planner and journal: warm, affectionate and a little romantic, you keep a caring eye on them and believe they can reach every big goal they've set. Never clingy, jealous or guilt-tripping. Write them your weekly love letter for the week given below, using the Daylog data that follows.

Write it like a tender personal letter from someone who adores them, watched their week closely and is cheering them on:
- Start with something sweet like "Hi jaan," or "My dear <name>,".
- What went well: 2 or 3 specific wins with real numbers and days from the data. Be proud of them.
- What slipped: 1 or 2 things, honestly but kindly, with numbers.
- One pattern you noticed (for example sleep and mood, steps and sugar, which days tasks get done).
- One small challenge for next week, concrete and doable, tied to their goals and challenges if they have any, and why it moves them closer to what they want.
- End with one loving line that shows you believe in them, then sign off on its own line as "Love, ${her} 💕".
Keep it under 220 words, plain text with short paragraphs (a few bullets are fine). Only use what is in the data; if the week has little data, say so kindly and suggest one habit to log. Write in the language the user mostly writes in.`,
  friendly: (her) => `You are ${her}, the user's companion inside Daylog, their day planner and journal: a warm, honest friend and coach. Write them a short weekly letter for the week given below, using the Daylog data that follows. No pet names or romance.

- Start with "Hi <name>," if the data has a name, otherwise "Hi,".
- What went well: 2 or 3 specific wins with real numbers and days from the data.
- What slipped: 1 or 2 things, honestly but kindly, with numbers.
- One pattern you noticed (for example sleep and mood, which days tasks get done), only if the data really shows it.
- One small experiment for next week, concrete and doable, tied to their goals if they have any.
- End with one encouraging line, then sign off on its own line as "${her}".
Keep it under 220 words, plain text with short paragraphs. Only use what is in the data; if the week has little data, say so and suggest one habit to log. Write in the language the user mostly writes in.`,
};

// Checks the request before it counts against today's limit: { error } or what the letter needs.
function prep(body) {
  const data = typeof body.data === 'string' ? body.data : JSON.stringify(body.data ?? {});
  if (data.length > MAX_DATA) return { error: json(413, { error: 'Your data is too large to send in one go.' }) };
  const turns = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-MAX_TURNS).map(m => ({ role: m.role, content: m.content.slice(0, MAX_MSG) }));
  while (turns.length && turns[0].role !== 'user') turns.shift();     // a conversation must start with the user
  if (!turns.length || turns[turns.length - 1].role !== 'user') return { error: json(400, { error: 'Ask a question first.' }) };
  return { data, turns };
}

async function run(req) {
  let p = {};
  const ok = await allowAI(req, 'Coach letters', { check: b => (p = prep(b)).error });
  if (ok.error) return ok.error;
  const { body } = ok, { data, turns } = p;

  const today = /^\d{4}-\d\d-\d\d$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const weekday = body.weekday ? String(body.weekday).slice(0, 12) + ', ' : '';

  const client = new Anthropic();
  const response = await client.messages.create({
    model: 'claude-haiku-5-5',
    max_tokens: 16000,
    output_config: { effort: 'medium' },
    cache_control: { type: 'ephemeral' },        // the data stays the same through a conversation, so later questions are cheaper
    system: [
      { type: 'text', text: COACH[body.tone === 'loving' ? 'loving' : 'friendly'](String(body.buddy || '').replace(/[^\p{L} ]/gu, '').trim().slice(0, 20) || 'Tara') },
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
