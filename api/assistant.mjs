// Daylog assistant: one chat (typed or spoken, English or Hinglish) that answers questions from your own data and
// suggests changes: adding, editing, moving, deleting or ticking off tasks, and everything the old AI capture did
// (deadlines, diary, meals, health, expenses, placements, diet plan) including reading photos of diary pages.
//
// Nothing is changed here. Suggested changes come back as a list; the app shows them and only applies the ones the
// person keeps after tapping Apply. Private notes are never sent: the app leaves them out before calling this.
//
// Which model answers:
// - Claude Opus 5.5, only when the person asks for it ("use opus").
// - Claude Sonnet 5.5 for photos and for anything that sounds like a change ("add", "move", "kal pe shift karo"…).
// - Claude Haiku 5.5 for everything else (questions, summaries, chatting).
// Who can use it, and the daily limit: see _auth.mjs.
import Anthropic from '@anthropic-ai/sdk';
import { allowAI, failed, json, send } from './_auth.mjs';

const MAX_DATA = 600_000, MAX_TURNS = 24, MAX_MSG = 4000, MAX_IMAGES = 4, MAX_IMAGE_B64 = 1_500_000, MAX_OPS = 60;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const MODELS = {
  haiku: { id: 'claude-haiku-5-5', effort: 'medium' },
  sonnet: { id: 'claude-sonnet-5-5', effort: 'medium' },
  opus: { id: 'claude-opus-5-5', effort: 'high' },
};
// English and Hinglish words that usually mean "change something".
const ACTION = /\b(add|create|put|schedule|plan|move|shift|postpone|reschedule|push|delete|remove|cancel|drop|clear|log|mark|complete|finish|tick|check off|set|change|update|edit|rename|replace|spent|paid|bought|ate|remind|note down|write down|daal|dal|daalo|dalo|hata|hatao|hatado|badal|badlo|badaldo|kar ?do|likh|likho|likhdo|jod|jodo|khatam|ho gaya|hogaya)\b/i;

export function pickModel(text, hasImages) {
  if (/\bopus\b/i.test(text)) return 'opus';
  if (hasImages || ACTION.test(text)) return 'sonnet';
  return 'haiku';
}

const SYSTEM = `You are the Daylog assistant, a personal helper inside Daylog, a student's day planner and journal. You know their data (below): days with tasks, health (sleep, water, cardio, mood, steps, weight), meals and the diet plan, the no-sugar check, diary entries and night reviews, deadlines and events, expenses and budget, placements and DSA practice, routines, the daily timetable, goals, challenges, books and streaks.

You do two things:
1. Answer and advise. Base answers on the data; count and add up carefully and say which dates you mean. If the data doesn't have the answer, say so instead of guessing. Give crisp summaries when asked for one: the 3 to 5 things that matter, short lines, real numbers. You can review progress, spot patterns (sleep and mood, which days tasks get done) and suggest what to focus on.
2. Make changes, but only by calling the propose_changes tool. Nothing is saved until the user taps Apply, so never say something "is done" or "has been added"; say what you are suggesting ("Here's what I'll add — tap Apply"). Call it whenever the user asks to add, change, move, delete or tick off something, or shares notes or a photo of a diary page, to-do list, timetable or diet chart.

Rules for changes:
- Existing tasks, events and placements have an "id" in the data. Use it (with the task's date) for edit_task, move_task, delete_task, complete_task, delete_event and update_job. Never invent ids. If it's unclear which item they mean, ask instead of guessing.
- "Move my unfinished tasks to tomorrow" means one move_task per task that is not done.
- Dates are YYYY-MM-DD. "Today" is given with the question; work out "tomorrow", "Friday", "next week" from it (weeks start on Monday). For a photo with its own date written on it, relative days are from that date.
- From notes or photos: tasks are things to do; deadlines are anything due and exams (type eval for exams, tests, quizzes, vivas); events are holidays, trips home and other calendar items; diary is reflection in the writer's own words (fix only obvious spelling, never invent); meals and health only when actually written; expenses in rupees with the closest category; a weekly diet chart goes in set_diet_day and set_meal_time, never in meals. Never add anything that isn't written. Mention anything you couldn't read in your reply.
- Categories for tasks: placement, study, college, health, personal.

How to reply:
- Short and direct, like a friend who knows their schedule: the answer first, a few bullets only if they help. Amounts in rupees (₹).
- Reply in the language the user writes in. If they write Hinglish (Hindi in Latin letters), reply in Hinglish in Latin letters.
- For health, diet or money give practical everyday suggestions; for anything medical suggest a doctor.`;

const SPOKEN = `\n\nThe reply will be read aloud. Keep it under 70 words, in plain sentences with no bullets, headings, emoji or symbols, and say numbers the way people speak them.`;

const str = { type: 'string' }, int = { type: 'integer' };
const TOOL = {
  name: 'propose_changes',
  description: "Suggest changes to the user's Daylog. They are shown to the user and applied only after they tap Apply. Fill only the fields the action needs.",
  input_schema: {
    type: 'object',
    properties: {
      changes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            action: { type: 'string', enum: ['add_task', 'edit_task', 'move_task', 'delete_task', 'complete_task', 'add_deadline', 'add_event', 'delete_event', 'add_expense', 'log_meal', 'log_health', 'add_diary', 'add_job', 'update_job', 'set_diet_day', 'set_meal_time', 'set_rule', 'add_goal', 'add_book'] },
            date: { type: 'string', description: 'YYYY-MM-DD. The day the item is on (for an existing task: the day it is on now).' },
            id: { type: 'string', description: 'Id of an existing task, event or placement, from the data.' },
            to: { type: 'string', description: 'move_task: the new day, YYYY-MM-DD.' },
            text: { type: 'string', description: 'Task text, meal eaten, diary entry, diet plan meal, or new text for edit_task.' },
            cat: { type: 'string', enum: ['placement', 'study', 'college', 'health', 'personal'] },
            due: { type: 'string', description: 'Task due date YYYY-MM-DD, or "none" to clear it (edit_task).' },
            mins: { ...int, description: 'Expected minutes for a task.' },
            done: { type: 'boolean', description: 'complete_task: false to un-tick. Default true.' },
            title: { type: 'string', description: 'Deadline, event, goal or book title.' },
            type: { type: 'string', enum: ['deadline', 'eval', 'holiday', 'home', 'other'], description: 'add_deadline: deadline or eval (exam). add_event: holiday, home (trip home) or other.' },
            end: { type: 'string', description: 'add_event: last day for events lasting several days.' },
            meal: { type: 'string', enum: ['b', 'l', 's', 'd', 'n'], description: 'b breakfast, l lunch, s snacks, d dinner, n late night.' },
            water: { ...int, description: 'Glasses of water.' },
            mood: { ...int, description: '1 rough, 2 low, 3 okay, 4 good, 5 great.' },
            bed: { type: 'string', description: 'Bedtime HH:MM, 24-hour.' },
            wake: { type: 'string', description: 'Wake-up time HH:MM, 24-hour.' },
            cardio: { type: 'string', enum: ['done', 'trainer', 'skipped', 'rest'] },
            steps: int,
            weight: { type: 'number', description: 'Kg.' },
            item: { type: 'string', description: 'Expense: what it was.' },
            amt: { type: 'number', description: 'Expense amount in rupees.' },
            spendCat: { type: 'string', description: 'Expense category, one of the listed ones.' },
            sub: { type: 'string', description: 'Expense finer label, e.g. "auto" under travel.' },
            private: { type: 'boolean', description: 'add_diary: true only if marked private or clearly very personal.' },
            company: str, role: str,
            status: { type: 'string', enum: ['todo', 'applied', 'oa', 'interview', 'offer', 'rejected'] },
            next: { type: 'string', description: 'Placement next step, e.g. "OA".' },
            nextDate: { type: 'string', description: 'Date of the next step, YYYY-MM-DD.' },
            weekday: { type: 'string', enum: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] },
            from: { type: 'string', description: 'set_meal_time: start HH:MM, 24-hour.' },
            until: { type: 'string', description: 'set_meal_time: end HH:MM, 24-hour.' },
            rule: { type: 'string', description: 'set_rule: a very short diet rule repeated with meal reminders, e.g. "No sugar".' },
            by: { type: 'string', description: 'add_goal: target date YYYY-MM-DD.' },
            bookStatus: { type: 'string', enum: ['want', 'reading', 'done'] },
          },
          required: ['action'],
        },
      },
    },
    required: ['changes'],
  },
};

// Keep only known fields, with sane sizes. The app checks every change again before applying it.
const KEEP = Object.keys(TOOL.input_schema.properties.changes.items.properties);
function cleanOps(input) {
  const list = Array.isArray(input?.changes) ? input.changes : [];
  return list.slice(0, MAX_OPS).map(c => {
    if (!c || typeof c !== 'object' || typeof c.action !== 'string') return null;
    const o = {};
    for (const k of KEEP) {
      const v = c[k];
      if (typeof v === 'string' && v.trim()) o[k] = v.trim().slice(0, k === 'text' ? 20000 : 300);
      else if (typeof v === 'number' && Number.isFinite(v)) o[k] = v;
      else if (typeof v === 'boolean') o[k] = v;
    }
    return o;
  }).filter(Boolean);
}

async function run(req) {
  const ok = await allowAI(req, 'the assistant');
  if (ok.error) return ok.error;

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const data = typeof body.data === 'string' ? body.data : JSON.stringify(body.data ?? {});
  if (data.length > MAX_DATA) return json(413, { error: 'Your data is too large to send in one go.' });
  const turns = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-MAX_TURNS).map(m => ({ role: m.role, content: m.content.slice(0, MAX_MSG) }));
  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== 'user') return json(400, { error: 'Say or type something first.' });
  const images = (Array.isArray(body.images) ? body.images : []).slice(0, MAX_IMAGES)
    .filter(i => i && IMAGE_TYPES.has(i.media_type) && typeof i.data === 'string' && i.data.length <= MAX_IMAGE_B64);

  const today = /^\d{4}-\d\d-\d\d$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const weekday = body.weekday ? String(body.weekday).slice(0, 12) + ', ' : '';
  const spendCats = (Array.isArray(body.spendCats) ? body.spendCats : []).map(String).slice(0, 40);
  const last = turns[turns.length - 1].content;
  const which = pickModel(last, images.length > 0), model = MODELS[which];

  const params = {
    model: model.id,
    max_tokens: 16000,
    output_config: { effort: model.effort },
    cache_control: { type: 'ephemeral' },        // the data stays the same through a conversation, so later turns are cheaper
    system: [
      { type: 'text', text: SYSTEM + (body.voice ? SPOKEN : '') },
      { type: 'text', text: `Spending categories: ${spendCats.join(', ') || 'food, travel, shop, bills, study, health, fun, other'}.\n\nThe user's Daylog data (JSON):\n${data}` },
    ],
    tools: [TOOL],
    tool_choice: { type: 'auto' },
    messages: [
      ...turns.slice(0, -1),
      { role: 'user', content: [
        ...images.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.media_type, data: i.data } })),
        { type: 'text', text: `(Today is ${weekday}${today}.)\n\n${last}` },
      ] },
    ],
  };
  const client = new Anthropic();
  // Sonnet and Opus can fall back to another model if a safety check declines; Haiku has no fallback.
  const response = which === 'haiku'
    ? await client.messages.create(params)
    : await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });

  if (response.stop_reason === 'refusal') return json(200, { reply: "I can't help with that one. Try asking it a different way.", ops: [], model: which, left: ok.left });
  const reply = response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
  const ops = response.content.filter(b => b.type === 'tool_use' && b.name === 'propose_changes').flatMap(b => cleanOps(b.input));
  if (!reply && !ops.length) return json(502, { error: 'No answer came back. Try again.' });
  return json(200, { reply: response.stop_reason === 'max_tokens' && reply ? reply + '…' : reply, ops, model: which, left: ok.left });
}

export default async function handler(req, res) {
  let out;
  try { out = await run(req); } catch (err) { out = failed(err, Anthropic, 'assistant'); }
  send(res, out);
}
