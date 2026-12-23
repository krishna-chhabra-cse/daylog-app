(() => {
  'use strict';

  const KEY = 'daylog.v1', JOIN_KEY = 'daylog.join';
  const CATS = { placement: 'Placement', study: 'Study', college: 'College', health: 'Health', personal: 'Personal' };
  const EVT = { deadline: 'Deadline', eval: 'Eval / Exam', holiday: 'Holiday', home: 'Home trip', other: 'Other' };
  const CARDIO = { done: 'Done', trainer: 'Trainer missed', skipped: 'I skipped', rest: 'Holiday' };
  const MEALS = { b: 'Breakfast', l: 'Lunch', s: 'Snacks', d: 'Dinner', n: 'Night' };
  const MAX_MEAL_PHOTOS = 3;
  const mealsOf = v => Object.fromEntries(Object.keys(MEALS).map(k => [k, str(obj(v)[k])]));
  const DIET = { yes: 'On plan', partly: 'Partly', no: 'Off plan' };
  const CHIPS = { all: 'All', month: 'This month', reviewed: 'Reviewed', great: '80%+ days', cardio: 'Cardio done' };
  const MOOD = { 1: 'Rough', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' };
  const MAX_PHOTOS = 6;
  const TTABS = { tasks: 'Tasks', time: 'Time', health: 'Health', reflect: 'Reflect' };
  const PTABS = { calendar: 'Calendar', placements: 'Placements', goals: 'Goals' };
  const ITABS = { overview: 'Overview', week: 'Week', month: 'Month', money: 'Money', days: 'Days' };
  // Things that take time every day whether you plan them or not. They fill the 24-hour chart.
  const DEFAULT_BASICS = [['ready', 'Getting ready', 45], ['meals', 'Meals', 90], ['classes', 'Classes', 240], ['commute', 'Commute', 60], ['friends', 'Friends and family', 60]]
    .map(([id, name, mins]) => ({ id, name, mins }));
  const BASIC_OPTS = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 420, 480, 600];
  const MAX_BASICS = 12, DAY_MIN = 1440;
  const JOB = { todo: 'To apply', applied: 'Applied', oa: 'OA / Test', interview: 'Interview', offer: 'Offer', rejected: 'Rejected' };
  const DAYSETS = { daily: [0, 1, 2, 3, 4, 5, 6], weekdays: [1, 2, 3, 4, 5], mwf: [1, 3, 5], tts: [2, 4, 6], weekend: [0, 6] };
  const REPEAT = { '': "Doesn't repeat", daily: 'Every day', weekdays: 'Mon to Fri', mwf: 'Mon, Wed, Fri', tts: 'Tue, Thu, Sat', weekend: 'Sat and Sun' };
  const DEFAULT_TOPICS = [['arrays', 'Arrays'], ['strings', 'Strings'], ['linkedlist', 'Linked list'], ['stackqueue', 'Stack & queue'], ['recursion', 'Recursion & backtracking'],
    ['bsearch', 'Binary search'], ['trees', 'Trees & BST'], ['graphs', 'Graphs'], ['dp', 'Dynamic programming'], ['greedy', 'Greedy'], ['heap', 'Heap'], ['hashing', 'Hashing'], ['bits', 'Bit manipulation'], ['math', 'Math']]
    .map(([id, name]) => ({ id, name }));
  const TOPIC_CATS = new Set(['placement', 'study']);
  const SPEND = { food: 'Food', travel: 'Travel', shop: 'Shopping', bills: 'Bills & recharge', study: 'Study', health: 'Health', fun: 'Fun', other: 'Other' };
  // Things you can log every day. Any of them can be switched off in Settings; what was already logged is kept.
  const TRACK = { sleep: ['Sleep', 'Bed and wake-up times'], water: ['Water', 'Glasses a day'], cardio: ['Cardio', 'Sessions, trainer and holidays'], diet: ['Diet', 'Meals and whether you stayed on plan'],
    mood: ['Mood', 'How the day felt'], steps: ['Steps', 'Daily steps and your goal'], weight: ['Weight', 'Body weight, with a trend'], photos: ['Photos', 'Pictures in the diary'], time: ['Time chart', 'Where the 24 hours went'], spend: ['Quick expense box', 'Add an expense from Today'] };
  // Nudges that can be switched off one by one (Settings -> Reminders). Their keys share settings.off with TRACK,
  // so the reminder server reads them from the same list.
  const NUDGE = { deadline: ['Deadlines', 'At 8 pm when something is due in 1 or 2 days'], streak: ['Streak saver', 'At 9 pm when nothing is logged yet'], diary: ['Diary line', 'At 9 pm after 3 days without a diary entry'] };
  const WORTH = { yes: 'Worth it', ok: 'Okay', no: 'Not worth it' };
  // Diet plan: what to eat on each weekday (0 = Sunday), the meal times reminders follow, and one rule repeated with
  // every reminder. "nosugar" on a day is the evening check: yes = stayed off sugar.
  const SUGAR = { yes: 'Yes', no: 'No' };
  const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const blankDiet = () => ({ week: {}, times: { b: { from: '08:00', to: '09:00' }, l: { from: '13:00', to: '14:00' }, d: { from: '19:30', to: '20:30' } }, rule: 'No sugar', checkAt: '21:30' });
  const SPEND_COL = { food: '--mid', travel: '--water', shop: '--c-personal', bills: '--lo', study: '--c-study', health: '--hi', fun: '--c-placement', other: '--muted' };
  const ICON = {
    focus: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    today: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
    review: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
    jobs: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 13h18"/>',
    week: '<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    stats: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14h3M7.5 17h6"/>',
    insights: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    board: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8.5 21l1.5-4M15.5 21 14 17M7.5 9h5M7.5 12.5h8.5"/>',
    dsa: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    goals: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    ask: '<path d="M12 3.5l1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.8z"/><path d="M18.5 15.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/><path d="M6 17.5v3M4.5 19h3"/>',
    capture: '<path d="M5 4h9a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M8 8.5h5M8 12h3"/><path d="M19 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>',
    money: '<circle cx="12" cy="12" r="9"/><path d="M8.5 7.5h7M8.5 10.5h7M9 7.5c4 0 4 6 0 6h-.5l4.5 4"/>',
    more: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
    family: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9.5" r="2.5"/><path d="M16 14.3c.5-.2 1-.3 1.5-.3 2.5 0 4.5 2 4.5 4.6V20"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  };
  const ico = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

  // ---------- dates ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const add = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const diff = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
  const nice = (s, opt) => parse(s).toLocaleDateString('en-IN', opt || { weekday: 'short', day: 'numeric', month: 'short' });
  const LONG = { weekday: 'long', day: 'numeric', month: 'long' };
  const rel = s => {
    const n = diff(s, today());
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    return n > 0 ? `in ${n} days` : `${-n} days ago`;
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);

  // ---------- storage ----------
  const blankDay = () => ({
    title: '', desc: '',
    tasks: [], applied: [], water: 0, sleep: { bed: '', wake: '' },
    cardio: { status: '', mins: 60, makeup: false },
    meals: mealsOf({}), dietOk: '',
    note: '', mood: 0, nosugar: '', life: {}, at: {}, blocks: [], top3: [],
    steps: 0, weight: 0, focus: '', briefed: false, sessions: [],
    review: { done: false, well: '', fix: '', rating: 0, grateful: '' },
  });
  const blankDb = () => ({
    settings: { name: '', waterGoal: 8, glassMl: 250, followUrl: '', restAllowance: 4, off: [], budget: 6000, stepGoal: 8000, nudges: true, morningAt: '08:00', nightAt: '22:00', why: '', focusStart: true, pings: ['13:00', '17:00', '22:30'] },
    priv: {}, gone: {}, basics: DEFAULT_BASICS.map(b => ({ ...b })),
    plan: mealsOf({}),
    days: {}, events: [], routines: [], apps: [], topics: DEFAULT_TOPICS.map(t => ({ ...t })), weeks: {}, spend: [], diet: blankDiet(), memories: [],
    goals: [], challenges: [], letters: {}, books: [], future: [], problems: [], reminders: [],
  });

  // Everything read from storage, a backup file or the server goes through these, so a damaged or
  // hand-edited file can neither crash a view nor smuggle markup into the page.
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const str = v => (typeof v === 'string' ? v : '');
  const num = (v, lo, hi, def) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : def; };
  const pick = (v, set) => (typeof v === 'string' && Object.hasOwn(set, v) ? v : '');
  const okMins = v => Number.isInteger(v) && v >= 5 && v <= 720;
  const okClock = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  const okDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(parse(s)) === s;
  const safeId = (v, alt) => String(v ?? '').replace(/[^\w-]/g, '').slice(0, 24) || alt;
  const cleanUrl = v => {
    v = str(v).trim(); if (!v) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v;
    try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : ''; } catch { return ''; }
  };
  const cleanTask = (t, i) => {
    if (!t || typeof t !== 'object' || typeof t.text !== 'string') return null;
    const out = { id: safeId(t.id, 't' + i), text: t.text, cat: pick(t.cat, CATS) || 'personal', done: !!t.done };
    if (t.moved) out.moved = true;
    if (t.dropped) out.dropped = true;
    if (okDate(t.from)) out.from = t.from;
    if (t.src != null) out.src = safeId(t.src, '');
    if (okDate(t.due)) out.due = t.due;
    if (okMins(t.mins)) out.mins = t.mins;
    if (t.rid != null) { const r = safeId(t.rid, ''); if (r) out.rid = r; }
    if (Number.isInteger(t.spent) && t.spent > 0) out.spent = Math.min(t.spent, 1440);
    if (t.topic != null) { const tp = safeId(t.topic, ''); if (tp) out.topic = tp; }
    if (Number.isInteger(t.solved) && t.solved > 0) out.solved = Math.min(t.solved, 500);
    if (t.pid != null) { const p = safeId(t.pid, ''); if (p) out.pid = p; }
    if (okClock(t.time)) out.time = t.time;
    return out;
  };
  const cleanSettings = v => {
    const b = blankDb().settings; v = obj(v);
    return { name: str(v.name).slice(0, 40), waterGoal: num(v.waterGoal, 1, 20, b.waterGoal), glassMl: num(v.glassMl, 50, 1000, b.glassMl), followUrl: cleanUrl(v.followUrl), restAllowance: num(v.restAllowance, 0, 31, b.restAllowance), budget: num(v.budget, 0, 1e7, b.budget),
      stepGoal: num(v.stepGoal, 1000, 50000, b.stepGoal), nudges: v.nudges !== false,
      // morning plan and night review times, synced so the reminder server can send them ('' = off)
      morningAt: v.morningAt === '' ? '' : okClock(v.morningAt) ? v.morningAt : b.morningAt, nightAt: v.nightAt === '' ? '' : okClock(v.nightAt) ? v.nightAt : b.nightAt, buddy: str(v.buddy).replace(/[^\p{L} ]/gu, '').trim().slice(0, 20),
      ...(v.tone === 'loving' ? { tone: 'loving' } : {}),   // how Tara talks; friendly (the default) is not stored
      off: [...new Set((Array.isArray(v.off) ? v.off : []).filter(k => pick(k, TRACK) || pick(k, NUDGE)))].sort(),
      // Focus mode: your "why", whether the app opens on it, and the goal-ping times ([] = off)
      why: str(v.why).trim().slice(0, 120), focusStart: v.focusStart !== false,
      pings: Array.isArray(v.pings) ? [...new Set(v.pings.filter(okClock))].sort().slice(0, 4) : b.pings };
  };
  const cleanPlan = v => mealsOf(v);
  const cleanEvents = v => (Array.isArray(v) ? v : []).map((e, i) => {
    if (!e || typeof e !== 'object' || !okDate(e.date) || typeof e.title !== 'string') return null;
    const out = { id: safeId(e.id, 'e' + i), date: e.date, title: e.title, type: pick(e.type, EVT) || 'other' };
    if (okDate(e.end) && e.end > e.date) out.end = e.end;
    return out;
  }).filter(Boolean);
  const cleanRoutines = v => (Array.isArray(v) ? v : []).map((r, i) => {
    if (!r || typeof r !== 'object' || typeof r.text !== 'string' || !r.text.trim()) return null;
    const days = [...new Set((Array.isArray(r.days) ? r.days : []).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b);
    if (!days.length) return null;
    const out = { id: safeId(r.id, 'r' + i), text: r.text.slice(0, 140), cat: pick(r.cat, CATS) || 'personal', days, start: okDate(r.start) ? r.start : '2000-01-01' };
    if (okMins(r.mins)) out.mins = r.mins;
    if (okClock(r.time)) out.time = r.time;
    return out;
  }).filter(Boolean);
  const cleanApps = v => (Array.isArray(v) ? v : []).map((a, i) => {
    if (!a || typeof a !== 'object' || typeof a.company !== 'string' || !a.company.trim()) return null;
    const out = { id: safeId(a.id, 'j' + i), company: a.company.slice(0, 80), role: str(a.role).slice(0, 80), status: pick(a.status, JOB) || 'todo',
      next: str(a.next).slice(0, 60), link: cleanUrl(a.link), notes: str(a.notes).slice(0, 2000) };
    for (const k of ['nextDate', 'applied', 'updated']) if (okDate(a[k])) out[k] = a[k];
    return out;
  }).filter(Boolean);
  const cleanTopics = v => !Array.isArray(v) ? DEFAULT_TOPICS.map(t => ({ ...t }))
    : v.map((t, i) => (t && typeof t.name === 'string' && t.name.trim() ? { id: safeId(t.id, 'tp' + i), name: t.name.slice(0, 40) } : null)).filter(Boolean);
  const cleanWeeks = v => { const out = {}; for (const [k, w] of Object.entries(obj(v))) if (okDate(k) && w && typeof w === 'object') out[k] = { well: str(w.well).slice(0, 4000), change: str(w.change).slice(0, 4000) }; return out; };
  // Private notes live apart from the day so they sync as their own rows, which family viewers can never read.
  const cleanPriv = v => { const out = {}; for (const [k, t] of Object.entries(obj(v))) if (okDate(k) && typeof t === 'string' && t.trim()) out[k] = t.slice(0, 20000); return out; };
  const cleanBasics = v => !Array.isArray(v) ? DEFAULT_BASICS.map(b => ({ ...b }))
    : v.map((b, i) => (b && typeof b.name === 'string' && b.name.trim() ? { id: safeId(b.id, 'b' + i), name: b.name.slice(0, 40), mins: num(b.mins, 0, DAY_MIN, 60),
      ...(okClock(b.from) && okClock(b.to) && b.from !== b.to ? { from: b.from, to: b.to } : {}), ...cleanWeek(b.week) } : null)).filter(Boolean).slice(0, MAX_BASICS);
  // A basic's usual time on each weekday (0 = Sunday), for timetables that change through the week.
  function cleanWeek(v) {
    const out = {}; for (const [k, t] of Object.entries(obj(v))) { const t2 = obj(t); if (/^[0-6]$/.test(k) && okClock(t2.from) && okClock(t2.to) && t2.from !== t2.to) out[k] = { from: t2.from, to: t2.to }; }
    return Object.keys(out).length ? { week: out } : {};
  }
  // Expenses: one flat list here; synced as one private row per month, which family viewers can never read.
  const cleanSpend = v => (Array.isArray(v) ? v : []).map((e, i) => {
    if (!e || typeof e !== 'object' || !okDate(e.date) || typeof e.item !== 'string' || !e.item.trim()) return null;
    const amt = Math.round(Number(e.amt) * 100) / 100;
    if (!Number.isFinite(amt) || amt <= 0 || amt > 1e7) return null;
    // cat is one of the built-in keys or a name you typed yourself; sub (a finer label) and worth (was it money well spent) are optional
    const out = { id: safeId(e.id, 's' + i), date: e.date, item: e.item.trim().slice(0, 60), amt, cat: str(e.cat).trim().slice(0, 30) || 'other' };
    const sub = str(e.sub).trim().slice(0, 30); if (sub) out.sub = sub;
    if (pick(e.worth, WORTH)) out.worth = e.worth;
    return out;
  }).filter(Boolean);
  const cleanDiet = v => {
    if (!v || typeof v !== 'object') return blankDiet();
    const week = {};
    for (const [k, m] of Object.entries(obj(v.week))) if (/^[0-6]$/.test(k)) { const ms = mealsOf(m); if (Object.values(ms).some(Boolean)) week[k] = Object.fromEntries(Object.entries(ms).map(([a, b]) => [a, b.slice(0, 400)])); }
    const times = {};
    for (const [k, t] of Object.entries(obj(v.times))) { const t2 = obj(t); if (Object.hasOwn(MEALS, k) && okClock(t2.from)) times[k] = { from: t2.from, ...(okClock(t2.to) && t2.to !== t2.from ? { to: t2.to } : {}) }; }
    return { week, times, rule: typeof v.rule === 'string' ? v.rule.slice(0, 120) : 'No sugar', checkAt: okClock(v.checkAt) ? v.checkAt : '' };
  };
  // Growth: goals linked to habits, 30-day challenges, weekly coach letters, a reading list and letters to future you.
  const listOf = (v, f) => (Array.isArray(v) ? v : []).map(f).filter(Boolean);
  const cleanGoals = v => listOf(v, (g, i) => (g && typeof g.title === 'string' && g.title.trim() ? { id: safeId(g.id, 'g' + i), title: g.title.trim().slice(0, 80),
    by: okDate(g.by) ? g.by : '', habits: [...new Set((Array.isArray(g.habits) ? g.habits : []).filter(k => typeof k === 'string' && /^[a-z]{2,12}$/.test(k)))].slice(0, 6),
    done: okDate(g.done) ? g.done : '', start: okDate(g.start) ? g.start : '' } : null)).slice(0, 12);
  const cleanChallenges = v => listOf(v, (c, i) => (c && okDate(c.start) && typeof c.title === 'string' && c.title.trim() ? { id: safeId(c.id, 'c' + i), title: c.title.trim().slice(0, 80),
    habit: typeof c.habit === 'string' && /^[a-z]{2,12}$/.test(c.habit) ? c.habit : 'custom', start: c.start, len: num(c.len, 7, 100, 30),
    ticks: [...new Set((Array.isArray(c.ticks) ? c.ticks : []).filter(okDate))].sort().slice(-120) } : null)).slice(0, 20);
  const cleanLetters = v => { const out = {}; for (const [k, l] of Object.entries(obj(v))) if (okDate(k) && l && typeof l.text === 'string' && l.text.trim()) out[k] = { text: l.text.slice(0, 6000), at: str(l.at).slice(0, 40) }; return out; };
  const BOOK = { want: 'Want to read', reading: 'Reading', done: 'Finished' };
  const cleanBooks = v => listOf(v, (b, i) => (b && typeof b.title === 'string' && b.title.trim() ? { id: safeId(b.id, 'b' + i), title: b.title.trim().slice(0, 120), status: pick(b.status, BOOK) || 'want', ...(okDate(b.done) ? { done: b.done } : {}) } : null)).slice(0, 200);
  const cleanFuture = v => listOf(v, (f, i) => (f && typeof f.text === 'string' && f.text.trim() && okDate(f.openOn) ? { id: safeId(f.id, 'f' + i), text: f.text.slice(0, 6000), openOn: f.openOn, written: okDate(f.written) ? f.written : '' } : null)).slice(0, 50);
  // Tara's memory: short notes she saves about you. Synced in its own private row, never shown to family.
  // gone: { id: date deleted }. Kept 90 days, long enough for every device to sync at least once.
  const cleanGone = v => { const out = {}, keep = iso(new Date(Date.now() - 90 * 864e5)); for (const [k, d] of Object.entries(obj(v))) if (/^[\w-]{1,24}$/.test(k) && okDate(d) && d >= keep) out[k] = d; return out; };
  // DSA problem log. Each solved problem comes back for revision 3, 7, 21 and 60 days later, then counts as mastered.
  const DIFF = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  const REVISE = [3, 7, 21, 60];
  const cleanProblems = v => (Array.isArray(v) ? v : []).map((p, i) => {
    if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.name.trim()) return null;
    const out = { id: safeId(p.id, 'p' + i), name: p.name.trim().slice(0, 100), diff: pick(p.diff, DIFF) || 'medium', reps: num(p.reps, 0, REVISE.length, 0), added: okDate(p.added) ? p.added : today() };
    const link = cleanUrl(p.link); if (link) out.link = link;
    if (p.topic != null) { const tp = safeId(p.topic, ''); if (tp) out.topic = tp; }
    for (const k of ['next', 'last', 'queued']) if (okDate(p[k])) out[k] = p[k];
    return out;
  }).filter(Boolean).slice(-1000);
  // One-off reminders ("remind me at 5 to call Mom"): sent by the reminder server at that time, once. Kept a week after.
  const cleanReminders = v => { const keep = iso(new Date(Date.now() - 7 * 864e5));
    return (Array.isArray(v) ? v : []).map((r, i) => (r && typeof r.text === 'string' && r.text.trim() && okDate(r.date) && okClock(r.time) && r.date >= keep
      ? { id: safeId(r.id, 'r' + i), text: r.text.trim().slice(0, 140), date: r.date, time: r.time } : null)).filter(Boolean).slice(-200); };
  const cleanMemories = v => listOf(v, (m, i) => (m && typeof m.text === 'string' && m.text.trim() ? { id: safeId(m.id, 'm' + i), text: m.text.trim().slice(0, 200), at: okDate(m.at) ? m.at : '' } : null)).slice(-80);
  const cleanDb = raw => {
    raw = obj(raw); const days = {};
    for (const [d, x] of Object.entries(obj(raw.days))) if (okDate(d) && x && typeof x === 'object') days[d] = x;
    return { settings: cleanSettings(raw.settings), plan: cleanPlan(raw.plan), days, events: cleanEvents(raw.events), routines: cleanRoutines(raw.routines), apps: cleanApps(raw.apps), topics: cleanTopics(raw.topics), weeks: cleanWeeks(raw.weeks), priv: cleanPriv(raw.priv), basics: cleanBasics(raw.basics), spend: cleanSpend(raw.spend), diet: cleanDiet(raw.diet),
      goals: cleanGoals(raw.goals), challenges: cleanChallenges(raw.challenges), letters: cleanLetters(raw.letters), books: cleanBooks(raw.books), future: cleanFuture(raw.future), memories: cleanMemories(raw.memories), gone: cleanGone(raw.gone), problems: cleanProblems(raw.problems), reminders: cleanReminders(raw.reminders) };
  };

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      return raw ? cleanDb(raw) : blankDb();
    } catch { return blankDb(); }
  }
  let db = load();
  const on = k => !db.settings.off.includes(k);
  // A tab that was signed in but whose sync record is gone was wiped by another tab (sign-out or account switch):
  // never write its old account's days back. meta is declared further down; the try covers any call before that.
  const wipedHere = () => { try { return !!meta.uid && localStorage.getItem(SKEY) === null; } catch { return false; } };
  // rev goes up on every change to the data (an edit, a sync, a photo), so scans over every day (postDates, peek)
  // can be remembered until something changes. dirty: day rows whose remembered sync hash is out of date (docHash).
  let rev = 0;
  const dirty = new Set();
  // Writing the whole log on every keystroke gets slow as it grows: write at most every 300 ms, and straight away
  // when the page is hidden or closed (see flushPersist at boot).
  let persistTimer = 0;
  const persistNow = () => { clearTimeout(persistTimer); persistTimer = 0; if (wipedHere()) return; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Could not save — storage is full or blocked'); } };
  const persist = () => { rev++; clearTimeout(persistTimer); persistTimer = setTimeout(persistNow, 300); };
  const flushPersist = () => { if (persistTimer) persistNow(); };
  const save = () => { persist(); touch(); };

  // Thumbnails and photos are images, so they live in IndexedDB instead of localStorage.
  // photos: { "DATE:ID": dataURL }
  let thumbs = {}, photos = {};
  const idb = {
    db: null,
    open() {
      return new Promise(res => {
        try {
          const r = indexedDB.open('daylog', 2);
          r.onupgradeneeded = () => { for (const n of ['thumbs', 'photos']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
          r.onsuccess = () => { this.db = r.result; res(); };
          r.onerror = () => res();
        } catch { res(); }
      });
    },
    all(name = 'thumbs') {
      return new Promise(res => {
        const out = {}; if (!this.db) return res(out);
        const c = this.db.transaction(name).objectStore(name).openCursor();
        c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); };
        c.onerror = () => res(out);
      });
    },
    store(mode, name = 'thumbs') { return this.db?.transaction(name, mode).objectStore(name); },
    put(k, v, name) { this.store('readwrite', name)?.put(v, k); },
    del(k, name) { this.store('readwrite', name)?.delete(k); },
    clear(name) { this.store('readwrite', name)?.clear(); },
  };
  const okImg = v => typeof v === 'string' && v.startsWith('data:image/');
  const setThumb = (d, url) => { rev++; if (okImg(url)) { thumbs[d] = url; idb.put(d, url); } else { delete thumbs[d]; idb.del(d); } };
  const okPhotoKey = k => /^\d{4}-\d{2}-\d{2}:[\w-]{1,24}$/.test(k) && okDate(k.slice(0, 10));
  // Photo keys by day, so finding a day's photos doesn't scan every photo. One index per photos object (yours, or a
  // family member's while their days are shown), built on first use and kept current by setPhoto.
  const photoIdx = new WeakMap();
  const idxOf = () => {
    let m = photoIdx.get(photos);
    if (!m) { m = new Map(); for (const k of Object.keys(photos)) if (k[10] === ':') { const d = k.slice(0, 10); if (!m.has(d)) m.set(d, []); m.get(d).push(k); } photoIdx.set(photos, m); }
    return m;
  };
  const setPhoto = (k, url) => {
    if (!okPhotoKey(k)) return;
    rev++;
    const m = photoIdx.get(photos), d = k.slice(0, 10), keys = m?.get(d) || [];
    if (okImg(url)) { if (m && !photos[k]) { keys.push(k); m.set(d, keys); } photos[k] = url; idb.put(k, url, 'photos'); }
    else { if (m && photos[k]) m.set(d, keys.filter(x => x !== k)); delete photos[k]; idb.del(k, 'photos'); }
  };
  const photosOf = d => (idxOf().get(d) || []).slice().sort().map(k => ({ k, img: photos[k] }));
  const diaryPhotos = d => photosOf(d).filter(p => !p.k.startsWith(d + ':m-'));
  const mealPhotos = (d, k) => photosOf(d).filter(p => p.k.startsWith(`${d}:m-${k}-`));

  // Focus timer sessions on a day: when one started (ms), minutes focused, which task, and whether it was stopped early.
  // One entry per timer, so start + taskId identifies it on every device. At most 50 a day.
  const cleanSessions = v => (Array.isArray(v) ? v : []).map(s => {
    s = obj(s); const start = num(s.start, 0, 4102444800000, 0), mins = num(s.mins, 0, DAY_MIN, 0);
    return start && mins ? { start, mins, taskId: safeId(s.taskId, ''), early: !!s.early } : null;
  }).filter(Boolean).sort((a, b) => a.start - b.start).slice(-50);
  const fill = x => {
    x = obj(x); const c = obj(x.cardio), m = obj(x.meals), r = obj(x.review);
    const review = { done: !!r.done, well: str(r.well), fix: str(r.fix), rating: num(r.rating, 0, 5, 0), grateful: str(r.grateful).slice(0, 500) };
    if (typeof r.at === 'string') review.at = r.at.slice(0, 40);
    return {
      title: str(x.title), desc: str(x.desc),
      tasks: Array.isArray(x.tasks) ? x.tasks.map(cleanTask).filter(Boolean) : [],
      applied: Array.isArray(x.applied) ? [...new Set(x.applied.map(v => safeId(v, '')).filter(Boolean))] : [],
      water: num(x.water, 0, 40, 0),
      cardio: { status: pick(c.status, CARDIO), mins: num(c.mins ?? 60, 0, 300, 60), makeup: !!c.makeup },
      meals: mealsOf(m), dietOk: pick(x.dietOk, DIET),
      note: str(x.note), mood: num(x.mood, 0, 5, 0), nosugar: pick(x.nosugar, SUGAR), review,
      top3: [...new Set((Array.isArray(x.top3) ? x.top3 : []).map(v => safeId(v, '')).filter(Boolean))].slice(0, 3),
      steps: num(x.steps, 0, 200000, 0), weight: (w => (Number.isFinite(w) && w > 0 && w < 400 ? Math.round(w * 10) / 10 : 0))(Number(x.weight)),
      focus: str(x.focus).slice(0, 200), briefed: !!x.briefed, sessions: cleanSessions(x.sessions),
      life: Object.fromEntries(Object.entries(obj(x.life)).map(([k, v]) => [safeId(k, ''), num(v, 0, DAY_MIN, 0)]).filter(([k]) => k)),
      // from–to times for a basic on this day, e.g. classes 09:00 to 12:00
      // things that happen on this day only, e.g. Gym 18:00 to 19:00
      blocks: (Array.isArray(x.blocks) ? x.blocks : []).map((k, i) => (k && typeof k.name === 'string' && k.name.trim() && okClock(k.from) && okClock(k.to) && k.from !== k.to
        ? { id: safeId(k.id, 'x' + i), name: k.name.trim().slice(0, 40), from: k.from, to: k.to } : null)).filter(Boolean).slice(0, 12),
      at: Object.fromEntries(Object.entries(obj(x.at)).map(([k, v]) => [safeId(k, ''), obj(v)]).filter(([k, v]) => k && okClock(v.from) && okClock(v.to) && v.from !== v.to).map(([k, v]) => [k, { from: v.from, to: v.to }])),
      sleep: (sl => ({ bed: okClock(sl.bed) ? sl.bed : '', wake: okClock(sl.wake) ? sl.wake : '' }))(obj(x.sleep)),
    };
  };
  // Two copies of one day that both changed since they last agreed (edited on two devices, or a first sign-in on a
  // device that already has entries): keep both sides. Where both wrote different text, both texts are kept.
  const both = (x, y) => (!x ? y : !y || x === y || x.includes(y) ? x : y.includes(x) ? y : `${x}

${y}`);
  const mergeTask = (x, y) => ({ ...x, done: x.done || y.done, spent: Math.max(x.spent || 0, y.spent || 0) || undefined,
    mins: x.mins || y.mins, due: x.due || y.due, topic: x.topic || y.topic, solved: Math.max(x.solved || 0, y.solved || 0) || undefined });
  const forget = (...ids) => { const d = today(); for (const id of ids) if (id) db.gone[id] = d; };
  // Like Array.filter, but every item it removes is remembered as deleted.
  const dropWhere = (list, keep) => list.filter(x => (keep(x) ? true : (forget(x?.id), false)));
  // Routine and Revise copies used to get random ids, so two devices could each add today's copy and sync kept both.
  // Collapse copies of one routine (or one problem's Revise task) into one, keeping the ticked one (or a carried one,
  // so it is not open twice), else the smaller id so both devices settle on the same task. Its done/spent is folded in.
  // Carried copies (from/src) are left alone. The extra ids are not marked deleted, so no device loses the kept one.
  // Returns the tasks and old id -> kept id, so a slot in today's 3 follows the kept task.
  const dedupeTasks = tasks => {
    const out = [], at = new Map(), remap = new Map(), rank = t => (t.done ? 2 : t.moved ? 1 : 0);
    for (const t of tasks) {
      const key = t.from || t.src ? '' : t.rid ? 'r' + t.rid : t.pid && t.text.startsWith('Revise:') ? 'p' + t.pid : '';
      if (!key || !at.has(key)) { if (key) at.set(key, out.length); out.push(t); continue; }
      const i = at.get(key), k = out[i];
      const keepK = rank(k) > rank(t) || (rank(k) === rank(t) && k.id <= t.id);
      out[i] = keepK ? mergeTask(k, t) : mergeTask(t, k);
      remap.set(keepK ? t.id : k.id, out[i].id);
    }
    // a kept task can lose to a later copy, so follow the chain to the task that stayed (capped, for safety)
    const keptId = id => { for (let i = 0; i < 9 && remap.has(id); i++) id = remap.get(id); return id; };
    return { tasks: out, keptId };
  };
  // Sessions from both devices: one per start + task, keeping the longer copy (a timer extended with +15 on one side).
  const mergeSessions = (a, b) => {
    const m = new Map();
    for (const s of [...a, ...b]) { const k = s.start + ':' + s.taskId, o = m.get(k); if (!o || s.mins > o.mins) m.set(k, s); }
    return cleanSessions([...m.values()]);
  };
  const mergeDay = (mine, theirs) => {
    const a = fill(mine), b = fill(theirs), theirTask = new Map(b.tasks.map(t => [t.id, t])), ids = new Set(a.tasks.map(t => t.id));
    const { tasks, keptId } = dedupeTasks([...a.tasks.map(t => (theirTask.has(t.id) ? mergeTask(t, theirTask.get(t.id)) : t)), ...b.tasks.filter(t => !ids.has(t.id))].filter(t => !db.gone[t.id]));
    const top3 = [...new Set((a.top3.length ? a.top3 : b.top3).map(keptId))];
    return {
      ...a, title: a.title || b.title, desc: both(a.desc, b.desc), note: both(a.note, b.note),
      life: { ...b.life, ...a.life }, at: { ...b.at, ...a.at }, blocks: [...a.blocks, ...b.blocks.filter(k => !a.blocks.some(j => j.id === k.id))].slice(0, 12),
      tasks,
      applied: [...new Set([...a.applied, ...b.applied])],
      water: Math.max(a.water, b.water), cardio: a.cardio.status ? a.cardio : b.cardio,
      meals: Object.fromEntries(Object.keys(MEALS).map(k => [k, a.meals[k] || b.meals[k]])),
      dietOk: a.dietOk || b.dietOk, nosugar: a.nosugar || b.nosugar, top3, steps: Math.max(a.steps, b.steps), weight: a.weight || b.weight,
      focus: a.focus || b.focus, briefed: a.briefed || b.briefed, sessions: mergeSessions(a.sessions, b.sessions), sleep: a.sleep.wake ? a.sleep : b.sleep, mood: a.mood || b.mood,
      review: a.review.done ? a.review : b.review.done ? b.review
        : { done: false, well: a.review.well || b.review.well, fix: a.review.fix || b.review.fix, rating: a.review.rating || b.review.rating, grateful: a.review.grateful || b.review.grateful },
    };
  };
  // read only: the copy is remembered until the data changes (rev), so never change what peek returns
  let peeked = { db: null, rev: -1, m: new Map() };
  const peek = d => {
    if (peeked.db !== db || peeked.rev !== rev) peeked = { db, rev, m: new Map() };
    let x = peeked.m.get(d);
    if (!x) { x = db.days[d] ? fill(db.days[d]) : blankDay(); peeked.m.set(d, x); }
    return x;
  };
  const day = d => { rev++; dirty.add('day:' + d); return (db.days[d] = fill(db.days[d] || {})); };   // for writes

  const hasContent = (x, d) => x.tasks.length || x.sleep?.wake || x.water || x.cardio.status || Object.values(x.meals).some(Boolean) || x.note || x.mood || x.review.done || x.title || x.desc || thumbs[d] || photosOf(d).length;
  const counted = x => x.tasks.filter(t => !t.dropped);
  const pct = x => { const c = counted(x); return c.length ? c.filter(t => t.done).length / c.length : null; };
  const titleOf = (d, x) => x.title || nice(d, LONG);
  // Days with something logged, newest first. Remembered until the data, the date or whose days are shown changes.
  let posted = null;
  const postDates = () => {
    const t = today(), p = posted;
    if (p && p.db === db && p.rev === rev && p.t === t && p.thumbs === thumbs && p.photos === photos) return p.out.slice();
    const out = Object.keys(db.days).filter(d => d <= t && hasContent(peek(d), d)).sort().reverse();
    posted = { db, rev, t, thumbs, photos, out };
    return out.slice();
  };
  const streak = () => {
    let n = 0, s = db.days[today()]?.review?.done ? today() : add(today(), -1);
    while (db.days[s]?.review?.done) { n++; s = add(s, -1); }
    return n;
  };

  const eventsOn = d => db.events.filter(e => e.date <= d && d <= (e.end || e.date));
  const dueHere = d => deadlines().filter(x => x.t.due === d);
  const openApp = a => a.status !== 'offer' && a.status !== 'rejected';
  const jobSteps = () => db.apps.filter(a => a.nextDate && openApp(a)).sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const jobsOn = d => jobSteps().filter(a => a.nextDate === d);
  const stepName = a => `${a.company} · ${a.next || JOB[a.status]}`;
  const upcoming = () => db.events.filter(e => (e.end || e.date) >= today()).sort((a, b) => a.date.localeCompare(b.date));

  // ---------- state + routing ----------
  // Six sections (plus Family). Pages that used to have their own menu item are now tabs inside one of them.
  const VIEWS_LIST = ['focus', 'today', 'plan', 'ask', 'insights', 'settings', 'family', 'join', 'day', 'privacy'];
  // Old addresses (bookmarks, phone reminders, links in old notes) still land on the section and tab they moved to.
  const ALIAS = { home: 'focus', capture: 'ask', board: 'today/board', review: 'today/reflect', calendar: 'plan/calendar', jobs: 'plan/placements', dsa: 'plan/placements/dsa',
    goals: 'plan/goals', stats: 'insights', week: 'insights/week', report: 'insights/month', money: 'insights/money' };
  // List or Board on Today's Tasks tab: a per-device preference, like the theme.
  const TVKEY = 'daylog.taskView';
  const state = { edit: null, jedit: null, sedit: null, tedit: null, smonth: today().slice(0, 7), sdate: '', sall: false, pday: '', pscope: 'day', jfilter: 'active', view: 'focus', date: today(), month: today().slice(0, 7), cmonth: today().slice(0, 7), sel: today(), focus: null, q: '', chip: 'all',
    ptab: 'calendar', itab: 'overview', dsa: false, taskView: (() => { try { return localStorage.getItem(TVKEY) === 'board' ? 'board' : 'list'; } catch { return 'list'; } })() };
  const setTaskView = v => { state.taskView = v === 'board' ? 'board' : 'list'; try { localStorage.setItem(TVKEY, state.taskView); } catch { /* kept for this visit */ } };
  // Settings comes in five groups that fold away. Which ones are open is a per-device preference; Profile starts open.
  const SGKEY = 'daylog.sgroups';
  const SGROUPS = { profile: 'Profile & look', reminders: 'Reminders', track: 'What you track', account: 'Account & family', data: 'Data' };
  let sgOpen = (() => { try { const v = JSON.parse(localStorage.getItem(SGKEY) || 'null'); return v && typeof v === 'object' ? v : { profile: true }; } catch { return { profile: true }; } })();
  const setGroup = (k, open) => { if (!SGROUPS[k] || !!sgOpen[k] === open) return; sgOpen = { ...sgOpen, [k]: open }; try { localStorage.setItem(SGKEY, JSON.stringify(sgOpen)); } catch { /* kept for this visit */ } };
  const sgroup = (k, sub, body) => `<details class="sgroup" data-sgroup="${k}"${sgOpen[k] ? ' open' : ''}><summary><span><b>${SGROUPS[k]}</b><span class="muted">${sub}</span></span><i class="lead" aria-hidden="true"></i></summary>
    <div class="sg-body">${body}</div></details>`;
  function parseHash() {
    let parts = location.hash.slice(1).split('/');
    const old = ALIAS[parts[0]];
    if (old) parts = [...old.split('/'), ...parts.slice(1)];
    const [v, ...rest] = parts, d = rest.find(okDate), has = k => rest.includes(k);
    if (!VIEWS_LIST.includes(v)) return false;
    let tidy = !!old;
    state.view = v; state.jump = null;
    if (v === 'join') { const c = rest[0]; if (/^[0-9a-f]{32}$/.test(c || '')) { state.join = c; try { localStorage.setItem(JOIN_KEY, c); } catch { /* used this visit */ } } return true; }
    if (v === 'family') { state.fday = okDate(rest[0]) ? rest[0] : null; return true; }
    // #settings/account (from Tara when signed out, say) opens that group and scrolls to it.
    // Jump to the header, not the whole group: centring a tall open group would push its header off the top.
    if (v === 'settings' && SGROUPS[rest[0]]) { setGroup(rest[0], true); state.jump = `[data-sgroup="${rest[0]}"] > summary`; }
    if (v === 'plan') { state.ptab = PTABS[rest[0]] ? rest[0] : 'calendar'; state.dsa = state.ptab === 'placements' && has('dsa'); }
    if (v === 'insights') {
      state.itab = ITABS[rest[0]] ? rest[0] : 'overview';
      if (state.itab === 'month') state.rmonth = rest.find(p => /^\d{4}-\d\d$/.test(p)) || today().slice(0, 7);
      if (state.itab === 'week') state.date = d || today();
    }
    if (v === 'today') {
      if (has('steps')) { state.ttab = 'health'; state.jump = '[data-in="steps"]'; }   // from the 10 pm "log your steps" reminder
      else if (has('board')) {
        // #board opens the Board view once; the address then drops "board" so a later List choice survives a reload.
        state.ttab = 'tasks'; setTaskView('board');
        parts = parts.filter(p => p !== 'board'); tidy = true;
      } else { const t = rest.find(p => TTABS[p] || p === 'diary'); if (t) state.ttab = t === 'diary' ? 'reflect' : t; }
    }
    if (v === 'today' || v === 'day') state.date = d || today();
    if (tidy) history.replaceState(null, '', '#' + parts.join('/'));   // show where you actually are
    return true;
  }
  function go(view, d) {
    const h = '#' + view + (d ? '/' + d : '');
    if (location.hash === h) { parseHash(); render(); window.scrollTo(0, 0); } else location.hash = h;
  }

  // ---------- theme (a per-device preference, not synced) ----------
  const TKEY = 'daylog.theme';
  const getTheme = () => { try { return localStorage.getItem(TKEY) || 'system'; } catch { return 'system'; } };
  // Sets the theme in use (data-scheme, which the dark palette keys on) and keeps the phone's browser bar the same
  // colour as the page. Both theme-color tags get it: they differ only by the system setting, and your choice wins.
  const paintChrome = () => {
    const root = document.documentElement, t = root.dataset.theme;
    root.dataset.scheme = t === 'light' || t === 'dark' ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (bg) document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = bg; });
  };
  function applyTheme(t) {
    try { t === 'system' ? localStorage.removeItem(TKEY) : localStorage.setItem(TKEY, t); } catch { /* still applies for this visit */ }
    if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    paintChrome();
  }

  // ---------- bits ----------
  function ring(p, size = 64) {
    const r = 26, c = 2 * Math.PI * r, v = p ?? 0;
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${p == null ? 'No tasks' : Math.round(v * 100) + '% done'}">
      <circle cx="32" cy="32" r="${r}" class="ring-bg"/>
      <circle cx="32" cy="32" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" transform="rotate(-90 32 32)"/>
      <text x="32" y="37" text-anchor="middle">${p == null ? '–' : Math.round(v * 100) + '%'}</text></svg>`;
  }
  const catOptions = sel => Object.entries(CATS).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v}</option>`).join('');
  const seg = (act, d, opts, cur) => `<div class="seg">${Object.entries(opts).map(([k, v]) =>
    `<button type="button" class="${cur === k ? 'on' : ''}" data-act="${act}" data-d="${d}" data-v="${k}" aria-pressed="${cur === k}">${v}</button>`).join('')}</div>`;

  // While a family member's days are on screen, `viewing` is their data and links stay inside the family view.
  let viewing = null;
  const dayHref = d => (viewing ? '#family/' : '#day/') + d;
  const moodTag = m => (m ? `<span class="flair mood m-${m}"><i></i>${MOOD[m]}</span>` : '');

  // A day's thumbnail: the uploaded image, or a generated cover built from the date and score.
  function thumb(d, x, cls = '') {
    const img = thumbs[d], p = pct(x), c = counted(x), dt = parse(d);
    return `<div class="thumb ${cls}">
      ${okImg(img) ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<div class="gen wd-${dt.getDay()}">
        <span class="gen-top"><span>${nice(d, { weekday: 'long' })}</span>${p != null ? `<span>${Math.round(p * 100)}%</span>` : ''}</span>
        <span class="gen-bot"><span class="gen-day">${dt.getDate()}</span><span class="gen-mon">${nice(d, { month: 'short', year: 'numeric' })}</span></span></div>`}
      ${c.length ? `<span class="badge">${c.filter(t => t.done).length}/${c.length} done</span>` : ''}
      ${p != null ? `<span class="prog"><i style="width:${p * 100}%"></i></span>` : ''}</div>`;
  }
  function flairs(x) {
    const f = [];
    if (x.mood && on('mood')) f.push(moodTag(x.mood));
    if (x.review.rating) f.push(`<span class="flair star">★ ${x.review.rating}</span>`);
    if (x.review.done) f.push('<span class="flair ok">Reviewed</span>');
    if (x.cardio.status && on('cardio')) f.push(`<span class="flair f-${x.cardio.status}">Cardio · ${CARDIO[x.cardio.status].toLowerCase()}</span>`);
    if (x.water && on('water')) f.push(`<span class="flair">${x.water}/${db.settings.waterGoal} water</span>`);
    if (x.dietOk && on('diet')) f.push(`<span class="flair">Diet · ${DIET[x.dietOk].toLowerCase()}</span>`);
    return f.join('');
  }
  const initial = () => esc((db.settings.name.trim()[0] || 'D').toUpperCase());
  // Follow opens the owner's profile link (set in their Settings). Only family reading someone's days sees it;
  // following yourself makes no sense, so the owner never gets the button.
  const followBtn = () => {
    const u = db.settings.followUrl;
    if (!viewing || !u) return '';
    return `<a class="follow" href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="Opens ${esc(new URL(u).hostname.replace(/^www\./, ''))}">Follow</a>`;
  };

  const CAL_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
  const LOCK_ICO = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
  const CAM_ICO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const PEN_ICO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
  // ---------- margin sketches: small pen drawings for empty states ----------
  // Each one is an outline in ink-2 (currentColor) over ONE flat spot of accent-soft, printed slightly off-register
  // (the spot sits 2px down and right). A few tiny subjects get a second spot in the editor's red (.ac).
  // Outlines carry pathLength="1" so they can draw in on navigation; the meaning always lives in the text beside them.
  const ILLUS = {
    focus: { spot: '<circle cx="62" cy="23" r="13"/>', ln: ['M51 17 C54 11 63 9 69.5 12.6 C75 15.8 77.4 22.6 74.6 29', 'M27.5 34 C37 36.6 49 36.6 58.6 33.6', 'M28 34.4 C28.4 43 29.6 51.6 33 57.6 C35.6 61 50.4 61.2 53.8 57.8 C57 52.6 58.2 43 58.4 34',
      'M58.2 39.2 C65.6 38 68.4 46.6 62.4 50.2 C60.4 51.2 58 51.2 56 50.4', 'M21.5 62.4 C34 65.2 55 65.4 66.6 61.4', 'M36 28.6 C33 24.6 39 21.4 36 17.2', 'M43.2 27.6 C40 22.8 46.4 20 43.2 14.2', 'M50.4 28.6 C47.6 24.4 53.4 21.6 50.4 17.4'] },
    tasks: { spot: '<path d="M48 20 C58 17 70 17 80 20 L79.5 56 C70 53 58 53 48 56 Z"/>', ln: ['M48 20.2 C38 17 26 17.2 16 20.4 C15.8 32 16 44 16.6 56.2 C26 53 38 53.2 48 56', 'M48 20.2 C58 17 70 17.2 80 20.4 C80.4 32 80.2 44 79.6 56.2 C70 53 58 53.2 48 56', 'M48 20.4 C48.4 32 47.8 44 48 55.8',
      'M22 27.2 C30 25.6 36 25.6 42 26.6', 'M22 34.2 C30 32.6 36 32.8 42 33.6', 'M22 41.2 C28 40 33 40.2 38 40.8', 'M54.2 52 L82 30', 'M57.6 55.6 L85.4 33.6', 'M82 30 C84 30.4 85.6 32 85.4 33.6', 'M54.2 52 L50.6 58.6 L57.6 55.6'],
      ac: '<path class="ac" d="M51.9 56.2 L50.6 58.6 L53.2 57.5 Z"/>' },
    time: { spot: '<circle cx="46" cy="36" r="19"/>', ln: ['M46.5 15 C58.5 15.4 67 24.6 66.6 36.4 C66.2 48 57.6 57 45.6 56.8 C33.8 56.6 25.2 47.6 25.4 35.6 C25.6 24 34.6 14.8 46.5 15', 'M41.6 13.6 C43.4 10.8 48.8 10.8 50.6 13.6', 'M46 35.8 L46.2 24.6', 'M46 35.8 L53.8 40.4',
      'M32.6 52.6 L28 59.6', 'M59.4 52.4 L64 59.4', 'M20 61.6 C40 60.2 60 60.4 80 61.8 L76.2 64.8 L80.2 67.8 C60 66.4 40 66.4 20.2 67.6'] },
    health: { spot: '<path d="M18 34 L20.6 58 C21.4 60 33 60 33.6 58 L36.2 34 Z"/>', ln: ['M16 18.2 C16.6 32 18 46 20.2 59 C21.2 61.6 33 61.6 34 59 C36 46 37.4 32 38.2 18', 'M15.6 18 C23 19.4 31 19.4 38.6 18', 'M17.6 33.2 C24 34.6 30 32.2 36.4 33.6',
      'M44 58 C58 60.2 74 60 88 57 C89 54 88 51.6 86 50.6', 'M44 58 C43.4 52 44.4 46 46 41 C50 42 54 41.8 57 39 C62 44 70 47 78 48 C82 48.6 85 49.6 86 50.6', 'M45 54 C58 55.6 74 55.4 87.4 53.6', 'M52 44.2 L55 41.6', 'M56 46.2 L59.6 43.2', 'M60.6 47.6 L64.2 45'] },
    diary: { spot: '<path d="M48 9 C55.6 14.6 59.6 22 57.6 30 L48 45 L38.6 30 C36.6 22 40.6 14.6 48 9 Z"/>', ln: ['M48 8.4 C56 14 60 22 58 30.2 C55 35.4 51.4 40.6 48 46 C44.6 40.6 41 35.4 38 30.2 C36 22 40 14 48 8.4', 'M40.4 16.2 C45 18.2 51 18.2 55.6 16.2', 'M48 46 L48 30.6',
      'M14 52.4 C34 51.2 58 51.6 82 52.6', 'M14 59.2 C36 58.2 60 58.6 82 59.4', 'M14 66 C30 65.4 44 65.6 58 66.2'], ac: '<circle class="ac" cx="48" cy="27.6" r="2.2"/>' },
    month: { spot: '<path d="M28 46 C28 34 37 25 48 25 C59 25 68 34 68 46 Z"/>', ln: ['M27 46 C27.4 33.6 36.6 24.6 48.4 24.8 C60 25 68.6 34 69 46', 'M10 46.6 C30 45.6 64 45.8 86 47', 'M48 13.6 L48.2 19', 'M30 20.6 L33 24.8', 'M66.2 20.8 L63.2 25', 'M20 33.8 L25 35.8', 'M76 33.6 L71 35.8',
      'M22 54 C34 53.4 46 53.6 56 54.2', 'M40 61 C50 60.6 60 60.8 70 61.4'] },
    goals: { spot: '<path d="M54 34 C62 26.4 76 26 84 34 Z"/>', ln: ['M52 34.6 C60 27 76 26.6 86 34.2', 'M12 66.6 C30 62.4 22 52.4 40 50.2 C56 48.4 52 40.6 66 34.6', 'M24.4 68.4 C42 64.4 34 54.6 50 52.4 C64 50.6 60.4 42.6 72.6 36.4', 'M70 34.6 L70.2 12'], ac: '<path class="ac" d="M70.2 12.6 C75 11 78 14.6 83 13 C82.6 15.8 82.4 18.4 82 21 C77 22.6 74.6 19 70.2 20.6 Z"/>' },
    tara: { spot: '<circle cx="48" cy="42" r="7.5"/>', ln: ['M16 22 C36 21 60 21 80 22.6 C80.6 34 80.4 46 79.6 56 C58 57 36 57 16.4 56 C15.6 44 15.6 32 16 22', 'M16 22.6 C26 31 34 37 41 40.4', 'M80 22.6 C70 31 62 37 55 40.4', 'M16.4 56 C25 49 31 45 37.6 41.6', 'M79.6 56 C71 49 65 45 58.4 41.6',
      'M48 34.4 C52.4 34.2 55.8 37.6 55.6 42 C55.4 46.4 52 49.6 47.8 49.4 C43.6 49.2 40.4 45.8 40.6 41.6 C40.8 37.6 44 34.6 48 34.4', 'M48 46 C44.4 43.4 43.6 40.4 45.6 39.2 C46.8 38.6 47.8 39.2 48 40.2 C48.2 39.2 49.2 38.6 50.4 39.2 C52.4 40.4 51.6 43.4 48 46'], soft: 'tara' },
    insights: { spot: '<path d="M32 46 L36 64 C38 66 58 66 60 64 L64 46 Z"/>', ln: ['M29 40 C42 38.6 54 38.6 67 40 C67 42 66.8 44 66.4 46 C54 44.8 42 44.8 29.6 46 C29.2 44 29 42 29 40', 'M31.6 46.2 C33 52 34.6 58 36 64 C42 66 54 66 60 64 C61.4 58 63 52 64.4 46.2',
      'M48 39.6 C48 32 47 26 48.6 20', 'M48 28.4 C42 30.4 34 28 32 20.2 C40 18 46 21 48 28.4', 'M48.6 22 C52 15 60 12 66.2 14 C64 21 56 25 48.6 22'] },
    days: { spot: '<circle cx="64" cy="42" r="10.5"/>', ln: ['M18 18 C30 17 42 17 52 18.4 C52.6 32 52.4 46 51.6 60 C40 59 30 59 18.4 60 C17.6 46 17.6 32 18 18', 'M24 17.6 C24.4 32 24.2 46 23.6 59.6', 'M31 28 C37 27.4 41 27.4 46 28', 'M31 33.2 C36 32.6 40 32.8 44 33.2',
      'M64 30.6 C70.6 30.4 75.6 35.6 75.4 42 C75.2 48.4 70 53.4 63.8 53.2 C57.4 53 52.6 48 52.8 41.6 C53 35.4 58 30.6 64 30.6', 'M71.8 51.2 L80.2 60.4', 'M74.2 49 L82.6 58.2', 'M80.2 60.4 C81.2 61.4 83 60 82.6 58.2'] },
    placements: { spot: '<path d="M84 16 L38 44 L46 60 Z"/>', ln: ['M84 16 C60 22 34 30 12 38.6 C20 40 30 42.4 38 44 C40.8 49.4 43.4 54.6 46 60 C48 55 50 51 52 47.4', 'M84 16 C70 26 54 36 38 44', 'M84 16 C74 26.6 63 37 52 47.4 C60 48.6 68 50 76 51.4 C79 40 81.6 28 84 16',
      'M8 60.4 C14 58.2 18 62.4 24 60.2 C27 59 29 57.4 30 56'] },
    signedOut: { spot: '<path d="M26 50 C18 50 16 40 23 37 C22 28 32 24 38 29 C41 20 56 19 60 28 C68 26 76 32 74 40 C80 42 79 50 72 50 Z"/>', ln: ['M38.4 50.4 C32 50.6 27.4 50.6 25.4 50.2 C18 49.6 16 40.4 22.8 37.2 C21.4 28.4 31.6 23.6 38.2 28.8 C41 20 55.6 19 60 28.4 C68 25.8 76.2 32 74 40 C80.4 42 79.4 50 72 50.4 C66 50.6 60 50.6 54 50.4',
      'M44 56.2 L42.2 60.4', 'M51.8 56.2 L53.6 60.4'] },
  };
  const illus = k => { const s = ILLUS[k]; if (!s) return '';
    return `<svg class="illus" viewBox="0 0 96 72" width="96" height="72" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><g class="spot${s.soft ? ' ' + s.soft : ''}" transform="translate(2 2)">${s.spot}</g>${s.ln.map(p => `<path class="ln" pathLength="1" d="${p}"/>`).join('')}${s.ac || ''}</svg>`; };
  // An empty state: the sketch, one italic line, a quiet hint and an optional button.
  const emptyState = (k, line, hint, btn = '') => `<div class="empty">${illus(k)}<p class="empty-t">${line}</p>${hint ? `<p class="empty-h">${hint}</p>` : ''}${btn}</div>`;
  // The fleuron: a hand-drawn swash, only under Tara's masthead on a fresh chat and after "The day is closed."
  const FLEURON = '<svg class="fleuron" viewBox="0 0 40 8" width="40" height="8" fill="none" aria-hidden="true" focusable="false"><path d="M2 4.6 C6 1.6 10 1.8 13 4 C15.6 5.9 18 5.8 20 4 C22 2.2 24.6 2.2 27 4 C30 6.2 34 6.4 38 3.4"/></svg>';
  // His why, underlined by hand in red: a slight wobble and an upturned flick. It draws once per session (.draw).
  const WHY_KEY = 'daylog.whyDrawn';
  const whyLine = () => { let draw = false; try { draw = !sessionStorage.getItem(WHY_KEY); if (draw) sessionStorage.setItem(WHY_KEY, '1'); } catch { /* drawn already */ }
    return `<svg class="why-line${draw ? ' draw' : ''}" viewBox="0 0 240 12" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M2 8 C 40 4, 90 10, 140 6 S 220 5, 236 3"/></svg>`; };
  // One-shot motion flags, read by the next render and cleared after it, so later redraws never replay the motion:
  // tick = the task just ticked (check fills, red strike), won = today's 3 just finished, water = [from, to] glasses.
  const fx = { tick: null, won: false, water: null };
  // "FRI · 4 DEC 2026 · DAY 338", the issue line on Focus
  const issueLine = d => { const dt = parse(d), doy = Math.round((dt - new Date(dt.getFullYear(), 0, 1)) / 864e5) + 1;
    return `${nice(d, { weekday: 'short' })} · ${dt.getDate()} ${nice(d, { month: 'short' })} ${dt.getFullYear()} · Day ${doy}`; };
  const short = s => nice(s, { day: 'numeric', month: 'short' });
  // "due Sat 18 Nov", "due tomorrow", "2 days overdue". Red when late or within two days.
  function dueTag(t) {
    if (!t.due) return '';
    const n = diff(t.due, today()), open = !t.done && !t.dropped;
    const txt = !open ? `due ${short(t.due)}` : n < 0 ? `${-n} day${n === -1 ? '' : 's'} overdue` : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : `due ${nice(t.due)}`;
    return `<span class="due ${open && n < 0 ? 'late' : open && n <= 2 ? 'soon' : ''}" title="Deadline: ${nice(t.due, LONG)}">${CAL_ICO}${txt}</span>`;
  }
  const CLOCK_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  // How long a task should take. "45 min", "1 hr", "1.5 hr".
  const DURS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480];
  const fmtDur = m => (m < 60 ? `${m} min` : m % 30 === 0 ? `${m / 60} hr` : `${Math.floor(m / 60)} hr ${m % 60} min`);
  const timeTag = t => (t.time ? `<span class="tag ttime" title="Scheduled time">${fmtClock(t.time)}</span>` : '');
  const durTag = t => {
    if (!t.mins && !t.spent) return '';
    const txt = t.spent && t.mins ? `${fmtDur(t.spent)} / ${fmtDur(t.mins)}` : t.spent ? `${fmtDur(t.spent)} spent` : fmtDur(t.mins);
    return `<span class="when ${t.spent && t.mins && t.spent >= t.mins ? 'met' : ''}" title="${t.spent ? `Focused ${fmtDur(t.spent)}` : ''}${t.spent && t.mins ? ' of ' : ''}${t.mins ? `planned ${fmtDur(t.mins)}` : ''}">${CLOCK_ICO}${txt}</span>`;
  };
  const PLAY_ICO = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.7L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>';
  const focusBtn = (d, t) => (t.done || t.dropped || t.moved ? '' : timer && timer.d === d && timer.id === t.id
    ? '<span class="x play on" title="Timer running" aria-label="Timer running for this task"><i class="pulse"></i></span>'
    : `<button class="x play" data-act="focus" data-d="${d}" data-id="${t.id}" aria-label="Start a focus timer for ${esc(t.text)}" title="Start focus timer">${PLAY_ICO}</button>`);
  const sumMins = list => list.reduce((n, t) => n + (t.mins || 0), 0);
  const durInput = v => `<label class="duepick timepick" title="How long it takes (optional)">${CLOCK_ICO}
    <select name="mins" aria-label="How long it takes (optional)" ${v ? '' : 'data-empty'}><option value="">Duration</option>${
      [...new Set([...DURS, ...(v ? [v] : [])])].sort((a, b) => a - b).map(m => `<option value="${m}"${m === v ? ' selected' : ''}>${fmtDur(m)}</option>`).join('')}</select></label>`;
  const dueInput = (v, d) => `<label class="duepick" title="Deadline (optional)">${CAL_ICO}<span class="duepick-lbl">Due</span>
    <input type="date" name="due" value="${v || ''}" ${v ? '' : 'data-empty'} ${d ? `min="${d}"` : ''} aria-label="Deadline (optional)"></label>`;

  // ---------- repeating tasks ----------
  const REP_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5"/></svg>';
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const repeatKey = days => Object.keys(DAYSETS).find(k => DAYSETS[k].join() === days.join()) || '';
  const daysLabel = days => REPEAT[repeatKey(days)] || [...days.filter(n => n), ...days.filter(n => !n)].map(n => WD[n]).join(', ');
  const routineOf = t => (t.rid ? db.routines.find(r => r.id === t.rid) : null);
  const repTag = t => { const r = routineOf(t); return r ? `<span class="rep" title="Repeats: ${daysLabel(r.days)}" aria-label="Repeats ${daysLabel(r.days)}">${REP_ICO}</span>` : ''; };
  const repeatInput = (cur, custom) => `<label class="duepick reppick" title="Repeat (optional)">${REP_ICO}
    <select name="rep" aria-label="Repeat" ${cur ? '' : 'data-empty'}>${Object.entries(REPEAT).map(([k, v]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${v}</option>`).join('')}${
      custom ? `<option value="keep" selected>${esc(custom)}</option>` : ''}</select></label>`;
  // Drop today's (and later) copies of a routine into their days. Past days are never back-filled.
  function applyRoutines(d) {
    if (!db.routines.length || d < today()) return false;
    const wd = parse(d).getDay(), done = peek(d).applied; let x = null;
    for (const r of db.routines) {
      if (!r.days.includes(wd) || d < r.start || done.includes(r.id)) continue;
      x = x || day(d);
      // The id comes from the day and the routine, so two devices that both add today's copy make the same task.
      x.tasks.push({ id: safeId('r' + d.replace(/-/g, '') + r.id, uid()), text: r.text, cat: r.cat, done: false, rid: r.id, ...(r.mins ? { mins: r.mins } : {}), ...(r.time ? { time: r.time } : {}) });
      x.applied.push(r.id);
    }
    return !!x;
  }
  // Problems due for revision become "Revise: …" tasks on today, once each. Ticking one schedules the next revision.
  function queueRevisions(d) {
    if (d !== today() || !db.problems.length) return false;
    const due = db.problems.filter(p => p.next && p.next <= d && p.queued !== d);
    if (!due.length) return false;
    const x = day(d), open = new Set(Object.values(db.days).flatMap(y => (y.tasks || []).filter(t => t.pid && !t.done && !t.dropped && !t.moved).map(t => t.pid)));
    for (const p of due) {
      p.queued = d;
      if (open.has(p.id)) continue;      // still waiting on an earlier day's board
      x.tasks.push({ id: safeId('v' + d.replace(/-/g, '') + p.id, uid()), text: 'Revise: ' + p.name, cat: 'placement', done: false, pid: p.id, mins: 30, ...(p.topic ? { topic: p.topic } : {}) });
    }
    return true;
  }
  function revised(pid, undo) {
    const p = db.problems.find(k => k.id === pid); if (!p) return;
    if (undo) { p.reps = Math.max(0, p.reps - 1); p.next = today(); return; }
    p.reps = Math.min(REVISE.length, p.reps + 1); p.last = today();
    if (p.reps >= REVISE.length) delete p.next; else p.next = add(today(), REVISE[p.reps]);
  }
  // Stopping a repeat also clears the copies already waiting on later days that you have not touched.
  function dropFuture(rid) {
    for (const d of Object.keys(db.days)) if (d > today() && peek(d).tasks.some(t => t.rid === rid && !t.done)) { const x = day(d); x.tasks = dropWhere(x.tasks, t => t.rid !== rid || t.done); }
  }
  function makeRoutine(t, key, d) {
    const r = { id: uid(), text: t.text, cat: t.cat, days: DAYSETS[key], start: d, ...(t.mins ? { mins: t.mins } : {}) };
    db.routines.push(r); t.rid = r.id;
    const x = day(d); if (!x.applied.includes(r.id)) x.applied.push(r.id);
    return r;
  }

  // ---------- DSA topics on tasks ----------
  const BELL_ICO = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>';
  const HEART_ICO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>';
  const HASH_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 4 7 20M17 4l-2 16M4.5 9h16M3.5 15h16"/></svg>';
  const TICK_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const topicName = id => db.topics.find(t => t.id === id)?.name || '';
  const topicInput = cur => `<label class="duepick selpick topicpick" title="DSA topic (optional)">${HASH_ICO}
    <select name="topic" aria-label="DSA topic (optional)" ${cur ? '' : 'data-empty'}><option value="">Topic</option>${db.topics.map(t => `<option value="${t.id}"${t.id === cur ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>`;
  const solvedInput = v => `<label class="duepick solvedpick" title="Problems solved">${TICK_ICO}<input type="number" name="solved" min="0" max="500" inputmode="numeric" value="${v || ''}" placeholder="Solved" aria-label="Problems solved"></label>`;
  const topicTag = t => (t.topic && topicName(t.topic) ? `<a class="topic" href="#plan/placements/dsa" title="DSA topic">${HASH_ICO}${esc(topicName(t.topic))}${t.solved ? ` · ${t.solved} solved` : ''}</a>` : t.solved ? `<span class="topic">${TICK_ICO}${t.solved} solved</span>` : '');
  // Time a task counts for: the minutes focused, or the planned time if it was ticked off without the timer.
  const worked = t => (t.done ? Math.max(t.spent || 0, t.mins || 0) : t.spent || 0);

  // star: the night review's "Plan tomorrow" list, where a star puts the task in that day's 3.
  function taskItem(d, t, review, star) {
    if (state.edit === d + ':' + t.id) return `<li class="task editing">
      <form class="editrow" data-form="editTask" data-d="${d}" data-id="${t.id}" ${TOPIC_CATS.has(t.cat) || t.topic ? 'data-topic' : ''}>
        <input name="text" value="${esc(t.text)}" maxlength="140" required autocomplete="off" aria-label="Task">
        <select name="cat" aria-label="Category">${catOptions(t.cat)}</select>
        <label class="duepick tpick" title="Time (optional)"><input type="time" name="time" value="${t.time || ''}" aria-label="Time (optional)"></label>${durInput(t.mins)}${(() => { const r = routineOf(t), k = r ? repeatKey(r.days) : ''; return repeatInput(k, r && !k ? daysLabel(r.days) : ''); })()}${dueInput(t.due, d)}${topicInput(t.topic)}${solvedInput(t.solved)}
        <span class="editbtns"><button type="button" class="btn ghost" data-act="cancelEdit">Cancel</button><button class="btn">Save</button></span>
      </form></li>`;
    const status = t.moved ? `<span class="tag">→ ${short(add(d, 1))}</span>` : t.dropped ? '<span class="tag">dropped</span>' : '';
    const edit = `<button class="x" data-act="editTask" data-d="${d}" data-id="${t.id}" aria-label="Edit task" title="Edit">${PEN_ICO}</button>`;
    const actions = review && !t.done
      ? (t.moved || t.dropped
        ? `<button class="link" data-act="undoTask" data-d="${d}" data-id="${t.id}">Undo</button>`
        : `<button class="mini" data-act="carry" data-d="${d}" data-id="${t.id}">→ Tomorrow</button><button class="mini ghost" data-act="drop" data-d="${d}" data-id="${t.id}">Drop</button>${edit}`)
      : `${star && !t.done && !t.dropped && !t.moved ? (s => `<button class="x star${s ? ' on' : ''}" data-act="${s ? 'unpick' : 'pick'}" data-d="${d}" data-id="${t.id}" aria-pressed="${s}" aria-label="${s ? 'Unstar' : 'Star'} ${esc(t.text)}" title="${s ? 'In tomorrow’s 3' : 'Star for tomorrow’s 3'}">${s ? '★' : '☆'}</button>`)(peek(d).top3.includes(t.id)) : focusBtn(d, t)}${edit}<button class="x" data-act="delTask" data-d="${d}" data-id="${t.id}" aria-label="Delete task" title="Delete">×</button>`;
    return `<li class="task ${t.done ? 'done' : ''} ${t.dropped ? 'dropped' : ''}${review && !t.done ? ' rv' : ''}${t.done && fx.tick === t.id ? ' just' : ''}">
      <button class="check" data-act="toggle" data-d="${d}" data-id="${t.id}" aria-label="${t.done ? 'Mark not done' : 'Mark done'}" aria-pressed="${!!t.done}"></button>
      <span class="t-text">${esc(t.text)}${t.from ? ` <span class="tag">from ${short(t.from)}</span>` : ''}</span>
      <span class="t-meta">${timeTag(t)}${repTag(t)}${durTag(t)}<span class="chip c-${t.cat}">${CATS[t.cat] || esc(t.cat)}</span>${topicTag(t)}${dueTag(t)}${status}</span>
      <span class="t-act">${actions}</span></li>`;
  }
  // Quick add: "DBMS revision 7pm 45m" becomes the task "DBMS revision" at 19:00 for 45 minutes, filed under Study.
  // Only words at the end are read (time, duration, tmrw), so "LC 2 graphs" keeps its 2. The guess is always shown in a toast.
  // "tmrw" always means the real tomorrow, whichever day's list it was typed into.
  const QUICK_CATS = [
    ['placement', /\b(dsa|leetcode|lc|dp|graphs?|interviews?|resumes?|oa|placements?|aptitude|mock)\b/],
    ['study', /\b(dbms|os|cn|exams?|notes|study|revise|revision|chapter|syllabus)\b/],
    ['college', /\b(assignments?|labs?|class(es)?|college|lecture|project|submission)\b/],
    ['health', /\b(gym|run|walk|sleep|workout|yoga|cardio|doctor)\b/],
    // not in the plan's list, but "call mom" filed under Study would look broken
    ['personal', /\b(call|mom|dad|family|friends?|buy|groceries|laundry|clean|bank|pay|birthday|shopping)\b/],
  ];
  function parseQuick(raw) {
    let text = str(raw).trim(), m;
    const out = {};
    for (let i = 0; i < 4; i++) {
      if (!out.date && (m = /(?:^|\s)(tmrw|tmr|tomorrow)$/i.exec(text))) { out.date = add(today(), 1); }
      else if (!out.time && (m = /(?:^|\s)(?:at\s+|@\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)$/i.exec(text)) && +m[1] >= 1 && +m[1] <= 12 && +(m[2] || 0) < 60) {
        const h = (+m[1] % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0); out.time = `${pad(h)}:${pad(+(m[2] || 0))}`;
      }
      else if (!out.time && (m = /(?:^|\s)(?:at\s+|@\s*)?(\d{1,2}):(\d{2})$/i.exec(text)) && okClock(`${pad(+m[1])}:${m[2]}`)) { out.time = `${pad(+m[1])}:${m[2]}`; }
      else if (!out.mins && (m = /(?:^|\s)(\d{1,2}(?:\.\d)?)\s*(?:h|hr|hrs|hours?)\s*(?:(\d{1,2})\s*(?:m|min|mins)?)?$/i.exec(text)) && okMins(Math.round(+m[1] * 60 + +(m[2] || 0)))) { out.mins = Math.round(+m[1] * 60 + +(m[2] || 0)); }
      else if (!out.mins && (m = /(?:^|\s)(\d{1,3})\s*(?:m|min|mins|minutes)$/i.exec(text)) && okMins(+m[1])) { out.mins = +m[1]; }
      else break;
      text = text.slice(0, m.index).trim();
    }
    // nothing but a time or a duration was typed: keep it as the task name rather than add an empty task
    out.text = (text || str(raw).trim()).slice(0, 140);
    const low = out.text.toLowerCase();
    out.cat = (QUICK_CATS.find(([, re]) => re.test(low)) || ['study'])[0];
    return out;
  }
  // Name, time and Add by default. Category, duration, repeat, deadline and topic wait under More.
  const addTaskForm = (d, ph) => `<form class="addrow quick" data-form="addTask" data-d="${d}" data-topic>
    <input name="text" placeholder="${ph}" maxlength="140" required autocomplete="off" aria-label="New task">
    <label class="duepick tpick" title="Time (optional)"><input type="time" name="time" aria-label="Time (optional)"></label><button class="btn">Add</button>
    <details class="add-more"${state.addMore ? ' open' : ''}><summary>More</summary><div class="add-more-body">
      <select name="cat" aria-label="Category"><option value="">Category: guess</option>${catOptions()}</select>${durInput(0)}${repeatInput('')}${dueInput('', d)}${topicInput('')}</div></details></form>`;

  // Open tasks that carry a deadline, wherever they were assigned. Moved tasks are skipped: their copy on the next day counts.
  function deadlines() {
    const out = [];
    for (const d of Object.keys(db.days)) for (const t of peek(d).tasks) if (t.due && !t.done && !t.dropped && !t.moved) out.push({ d, t });
    return out.sort((a, b) => a.t.due.localeCompare(b.t.due) || a.d.localeCompare(b.d));
  }
  function dueRow({ d, t }) {
    const n = diff(t.due, today());
    const count = n < 0 ? 'late' : n === 0 ? 'today' : `${n}d`;
    return `<li class="event"><span class="dot e-task"></span>
      <a class="e-main" href="#today/${d}"><b>${esc(t.text)}</b><span class="muted">${CATS[t.cat]} · due ${nice(t.due)}${d !== t.due ? ` · from ${short(d)}` : ''}</span></a>
      <span class="count ${n <= 3 ? 'soon' : ''}">${count}</span></li>`;
  }
  function jobRow(a) {
    const n = diff(a.nextDate, today());
    return `<li class="event"><span class="dot e-job"></span>
      <a class="e-main" href="#plan/placements"><b>${esc(stepName(a))}</b><span class="muted">Placement${a.role ? ' · ' + esc(a.role) : ''} · ${nice(a.nextDate)}</span></a>
      <span class="count ${n <= 3 ? 'soon' : ''}">${n < 0 ? 'late' : n === 0 ? 'today' : n + 'd'}</span></li>`;
  }
  // Dates and deadlines in one list, soonest first (overdue tasks lead).
  const agenda = del => [...upcoming().map(e => ({ k: e.date, html: eventRow(e, del) })), ...deadlines().map(x => ({ k: x.t.due, html: dueRow(x) })), ...jobSteps().filter(a => a.nextDate >= add(today(), -7)).map(a => ({ k: a.nextDate, html: jobRow(a) }))]
    .sort((a, b) => a.k.localeCompare(b.k));

  function eventRow(e, del) {
    const n = diff(e.date, today());
    const when = e.end && e.end !== e.date ? `${nice(e.date)} – ${nice(e.end)}` : nice(e.date);
    const count = n > 0 ? `${n}d` : (e.end || e.date) >= today() ? 'now' : 'past';
    return `<li class="event"><span class="dot e-${e.type}"></span>
      <div class="e-main"><b>${esc(e.title)}</b><span class="muted">${EVT[e.type]} · ${when}</span></div>
      <span class="count ${n >= 0 && n <= 3 ? 'soon' : ''}">${count}</span>
      ${del ? `<button class="x" data-act="delEvent" data-id="${e.id}" aria-label="Delete event">×</button>` : ''}</li>`;
  }

  function cardioStats() {
    let trainer = 0, makeup = 0;
    for (const x of Object.values(db.days)) {
      if (x.cardio?.status === 'trainer') trainer++;
      if (x.cardio?.status === 'done' && x.cardio.makeup) makeup++;
    }
    return { trainer, makeup, owed: Math.max(0, trainer - makeup) };
  }

  // mast: the journal masthead (a mono kicker above the serif title, then a double rule), used by Today
  const datebar = (title, sub, act = 'shift', mast = false) => `<div class="datebar${mast ? ' mast' : ''}">
    <button class="icon" data-act="${act}" data-n="-1" aria-label="Previous">‹</button>
    <div class="datebar-mid">${mast ? `${sub ? `<span class="kicker">${sub}</span>` : ''}<h1>${title}</h1>` : `<h1>${title}</h1>${sub ? `<span class="muted">${sub}</span>` : ''}`}</div>
    <button class="icon" data-act="${act}" data-n="1" aria-label="Next">›</button></div>`;
  // A masthead without arrows (Plan, Insights, Settings, Family): the mono issue line, the serif title, an italic deck,
  // then the double rule. `aside` sits at the right of the title (the period choice on Stats, Refresh on Family).
  const mast = (kicker, title, deck = '', aside = '', cls = '') => `<header class="mast${cls ? ' ' + cls : ''}">${kicker ? `<span class="kicker">${kicker}</span>` : ''}
    <div class="mast-row"><h1>${title}</h1>${aside}</div>${deck ? `<p class="deck">${deck}</p>` : ''}</header>`;
  // Plan and Insights put their section tabs right under the masthead: a view marks the spot with TABS.
  const TABS = '<!--tabs-->';

  // ---------- home: the feed ----------
  function vcard(d) {
    const x = peek(d);
    const f = flairs(x);
    const loved = viewing ? viewing.hearts?.has(d) : fam.hearts[d]?.length;
    return `<a class="vcard" href="${dayHref(d)}">${thumb(d, x)}
      <div class="vbody"><h3>${loved ? `<span class="vheart" title="${viewing ? 'You sent love' : 'Family sent love'}">${HEART_ICO}</span>` : ''}${esc(titleOf(d, x))}</h3>
        <p class="vmeta">${rel(d)} · ${nice(d, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
        ${f ? `<p class="flairs">${f}</p>` : ''}</div></a>`;
  }
  const FEED_STEP = 40;
  function gridHtml() {
    const q = state.q.trim().toLowerCase(), ym = today().slice(0, 7);
    const all = postDates();
    const list = all.filter(d => {
      const x = peek(d);
      if (state.chip === 'month' && !d.startsWith(ym)) return false;
      if (state.chip === 'reviewed' && !x.review.done) return false;
      if (state.chip === 'great' && !((pct(x) ?? 0) >= .8)) return false;
      if (state.chip === 'cardio' && x.cardio.status !== 'done') return false;
      if (!q) return true;
      return [titleOf(d, x), x.desc, x.note, x.review.well, x.review.fix, ...x.tasks.map(t => t.text), ...Object.values(x.meals)].join('\n').toLowerCase().includes(q);
    });
    const t = today(), needToday = !q && state.chip === 'all' && !all.includes(t);
    const ghost = needToday ? `<a class="vcard ghost" href="#today/${t}"><div class="thumb"><div class="gen empty"><span class="plus">+</span><span>Log today</span></div></div>
      <div class="vbody"><h3>${nice(t, LONG)}</h3><p class="vmeta">Nothing logged yet today</p></div></a>` : '';
    const noneYet = emptyState('days', 'No days yet.', viewing ? 'Days show up here once they are logged.' : 'Log today and it becomes the first book on the shelf.').replace('class="empty"', 'class="empty wide"');
    if (!list.length && !ghost) return all.length ? emptyState('days', 'No days match that.', 'Try another word, or clear the filter.').replace('class="empty"', 'class="empty wide"') : noneYet;
    // A brand-new shelf: the "Log today" cover, then the closed-book sketch under it
    if (!all.length) return ghost + noneYet;
    // 40 cards at a time: each one carries a cover picture, so a year of days would make every keystroke slow
    const max = state.feedMax || FEED_STEP, left = list.length - max;
    return ghost + list.slice(0, max).map(vcard).join('')
      + (left > 0 ? `<button type="button" class="btn ghost feed-more" data-act="feedMore">Show more (${left} more ${left === 1 ? 'day' : 'days'})</button>` : '');
  }
  // ---------- where the 24 hours go ----------
  const fmtT = m => (m < 60 ? m + 'm' : fmtHM(m));
  const span = (from, to) => { let n = toMin(to) - toMin(from); if (n <= 0) n += DAY_MIN; return n; };
  // Where a basic's time comes from, most specific first: this day, this weekday, every day.
  const usualAt = (b, d) => b.week?.[parse(d).getDay()] || (b.from ? { from: b.from, to: b.to } : null);
  const atOf = (x, b, d) => x.at[b.id] || (x.life[b.id] == null ? usualAt(b, d) : null);
  const lifeOf = (x, b, d) => { if (x.life[b.id] != null) return x.life[b.id]; const t = atOf(x, b, d); return t ? span(t.from, t.to) : b.mins; };
  const timeSrc = (x, b, d) => (x.at[b.id] ? 'day' : x.life[b.id] != null ? '' : b.week?.[parse(d).getDay()] ? 'week' : b.from ? 'all' : '');
  const toClock = m => `${pad(Math.floor(((m % DAY_MIN) + DAY_MIN) % DAY_MIN / 60))}:${pad(((m % 60) + 60) % 60)}`;
  // ---------- Focus mode: the one screen that matters ----------
  // Your why, today's 3 and one big Start button. The app opens here, so starting work takes one tap.
  const goalLine = () => db.settings.why || activeGoals()[0]?.title || '';
  // A task you dropped, deleted or carried to tomorrow no longer holds one of today's 3 slots.
  const topOf = d => { const x = peek(d); return x.top3.map(id => x.tasks.find(k => k.id === id)).filter(k => k && !k.dropped && !k.moved); };
  const liveTop3 = x => x.top3.filter(id => x.tasks.some(k => k.id === id && !k.dropped && !k.moved));
  const openOf = d => peek(d).tasks.filter(k => !k.done && !k.dropped && !k.moved);
  // What the Start button (and a goal ping) works on: the first unfinished of your 3, else the first open task,
  // so finishing the 3 early keeps you going instead of leaving an empty screen.
  const focusTarget = d => topOf(d).find(k => !k.done) || openOf(d)[0] || null;
  // Focus sessions (logged by the timer) on a day, and days in a row with at least 25 of those minutes.
  const deepMins = d => peek(d).sessions.reduce((n, s) => n + s.mins, 0);
  const focusStreak = () => {
    let n = 0, d = deepMins(today()) >= 25 ? today() : add(today(), -1);
    while (db.days[d] && deepMins(d) >= 25 && n < 3650) { n++; d = add(d, -1); }
    return n;
  };
  function focusCard() {
    const p = db.settings.pings, slots = [0, 1, 2, 3].map(i => p[i] || '');
    return `<section class="card"><div class="card-head"><div><h2>${ico('focus')} Focus and goal pings</h2><span class="muted">The screen with your why, today's 3 and one Start button</span></div></div>
      <label class="checkline"><input type="checkbox" data-act="focusStartOn" ${db.settings.focusStart ? 'checked' : ''}> Open Daylog on Focus</label>
      <div class="field"><span>Goal pings</span>
        <p class="muted small">At these times ${esc(her())} sends one line with your why and your next task, with a Start button. Pick the times you usually end up scrolling. Clear a box to remove it.</p>
        <div class="pings">${slots.map((v, i) => `<input type="time" value="${v}" data-in="ping" data-i="${i}" aria-label="Goal ping ${i + 1}">`).join('')}</div></div>
    </section>`;
  }
  // What is on the timetable right now and what starts next, from scheduleItems. Finished tasks are never now or next.
  function nowAndNext() {
    const t = today(), n = new Date(), now = n.getHours() * 60 + n.getMinutes(), live = scheduleItems(t).filter(i => !i.task?.done);
    return { now, cur: live.find(i => i.from <= now && now < Math.max(i.to, i.from + 1)), next: live.find(i => i.from > now) };
  }
  // Block 3 of Focus: one line, only when something is on now or starts within the hour. The full timetable is in Today → Time.
  function nowNext() {
    const { now, cur, next } = nowAndNext(), soon = next && next.from - now <= 60 ? next : null;
    if (!cur && !soon) return '';
    // a margin note in pen blue, not a box
    return `<div class="nownext">${cur ? `<p><b>Now</b> ${esc(cur.name)}${cur.to > cur.from ? ` until ${clockOf(cur.to)}` : ''}</p>` : ''}${soon ? `<p><b>Next</b> ${esc(soon.name)} at ${clockOf(soon.from)}</p>` : ''}
      <a class="link" href="#today/time">Timetable</a></div>`;
  }
  // The line under your why: date, streak, the next timetable item (when it is more than an hour away, so it never
  // repeats the now/next line) and anything overdue, which links to the calendar's deadline list.
  // The streak here is the focus streak (25+ timer minutes a day), so logging water no longer keeps it alive.
  // It is hidden on a welcome-back day: a broken streak is not the first thing to see after a gap.
  // The date and the streak now sit in the masthead's issue line (focusMast), so this line carries the rest.
  function ctxStrip() {
    const t = today(), late = deadlines().filter(k => k.t.due < t).length, { now, next } = nowAndNext();
    const ss = peek(t).sessions, mins = deepMins(t);
    const bits = [ss.length ? `${mins} deep minute${mins === 1 ? '' : 's'} today · ${ss.length} session${ss.length === 1 ? '' : 's'}` : '', next && next.from - now > 60 ? `Next: ${esc(next.name)} at ${clockOf(next.from)}` : '',
      late ? `<a class="ctx-late" href="#plan/calendar">${late} overdue</a>` : ''].filter(Boolean);
    return bits.length ? `<p class="ctx">${bits.join('<span aria-hidden="true"> · </span>')}</p>` : '';
  }
  // Focus opens like a journal page: the issue line (date, day of the year, and the focus streak at the right).
  function focusMast() {
    const t = today(), st = welcomeDay() ? 0 : focusStreak();
    return `<header class="fmast"><h1 class="sr-only">Focus</h1><p class="issue"><span>${issueLine(t)}</span>${st ? `<span class="streak">${st}-day streak</span>` : ''}</p>${ctxStrip()}</header>`;
  }
  // Block 4 of Focus: exactly one thing from Tara, never a stack. In order: welcome back after a gap (it shows once,
  // so it goes first), the morning briefing, closing the day after 6 pm, the weekly letter, then her one-line check-in.
  // A primary button only when Focus has no Start button.
  function taraSlot(primary) {
    const t = today(), h = new Date().getHours();
    const back = welcomeCard(primary); if (back) return back;
    const brief = briefingCard(); if (brief) return brief;
    if (!viewing && h >= 18 && !peek(t).review.done) return `<section class="card tara-slot">${taraAv(36)}<span class="ts-body"><b>Night review</b>
      <span class="ts-line">Two minutes: what got done, what moves to tomorrow, one line about today.</span></span>
      <a class="${primary ? 'btn' : 'link'}" href="#today/reflect">Close the day</a></section>`;
    return letterCard(!primary) || taraCard();
  }

  // ---------- coming back after a gap ----------
  // daylog.lastOpen is when this device last had Daylog on screen. Three days or more away brings a one-time
  // welcome-back card on Focus; ten minutes or more hidden during the day offers a 10-minute restart (once an hour).
  const LAST_KEY = 'daylog.lastOpen', WELCOME_KEY = 'daylog.welcome', COMEBACK_KEY = 'daylog.comeback';
  const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch { /* this visit only */ } };
  // { d: the day it was shown, done: answered } — kept for the day so the streak stays hidden after the card goes
  let welcome = (() => { try { const v = JSON.parse(lsGet(WELCOME_KEY) || 'null'); return v && v.d === today() ? v : null; } catch { return null; } })();
  const saveWelcome = () => lsSet(WELCOME_KEY, welcome ? JSON.stringify(welcome) : null);
  // A welcome-back day on this device, unless yesterday was logged on another one (then nobody was away).
  const welcomeDay = () => !!welcome && welcome.d === today() && !didSomething(peek(add(today(), -1)));
  // Open tasks left on days more than 2 days back (the last month only, and none with a deadline still ahead).
  const parkedTasks = () => {
    const t = today(), from = add(t, -30), to = add(t, -2), out = [];
    for (const d of Object.keys(db.days)) if (d >= from && d < to) for (const k of peek(d).tasks) if (!k.done && !k.dropped && !k.moved && !(k.due && k.due >= t)) out.push({ d, id: k.id });
    return out;
  };
  function welcomeCard(primary) {
    if (viewing || !welcomeDay() || welcome.done) return '';
    const t = today(), dl = deadlineItems().filter(i => i.date >= t).length, old = parkedTasks().length;
    return `<section class="card tara-slot welcome">${taraAv(36)}<span class="ts-body"><b>Welcome back.</b>
      <span class="ts-line">${dl} deadline${dl === 1 ? '' : 's'} ahead, ${old} old task${old === 1 ? '' : 's'} parked.</span></span>
      <span class="row">${old ? `<button class="${primary ? 'btn' : 'linkbtn'}" data-act="freshStart">Fresh start</button>` : ''}<a class="link" href="#today" data-act="welcomeDone">Review them</a></span>
      <button class="x" data-act="welcomeDone" aria-label="Dismiss" title="Dismiss">×</button></section>`;
  }
  // lastOpen is written on open, on coming back and every 30 minutes on screen. Not on hide or close: a reload
  // would overwrite it then. Days matter here, so half an hour of slack is fine.
  // How long the tab was hidden is kept in memory instead (hiddenAt), for the 10-minute restart offer.
  const seen = () => lsSet(LAST_KEY, Date.now());
  let hiddenAt = 0;
  // Called on boot and whenever Daylog comes back on screen. prev is when it was last seen.
  // The 10-minute restart offer is only for coming back to an open tab, not for a fresh open (boot).
  function cameBack(boot) {
    const now = Date.now(), prev = +lsGet(LAST_KEY) || 0, away = hiddenAt ? now - hiddenAt : 0; seen(); hiddenAt = 0;
    if (viewing) return;
    const t = today();
    if (prev && now - prev >= 3 * 864e5) { if (!welcome || welcome.d !== t) { welcome = { d: t, gap: Math.floor((now - prev) / 864e5) }; saveWelcome(); render(); } return; }
    if (boot || away < 10 * 60000 || now - (+lsGet(COMEBACK_KEY) || 0) < 3600000) return;
    // only between waking up and the night review, and never over a running timer or right after a session
    const d = new Date(), mins = d.getHours() * 60 + d.getMinutes(), wake = peek(t).sleep.wake || '07:00', bed = db.settings.nightAt || '23:00';
    if (mins < toMin(wake) || mins >= toMin(bed)) return;
    if (timer && !timer.done && !timer.paused) return;
    const ping = db.settings.pings.filter(p => toMin(p) <= mins).pop() || wake, since = new Date(); since.setHours(...ping.split(':').map(Number), 0, 0);
    if (!(timer && (timer.done || timer.paused)) && peek(t).sessions.some(s => s.start >= +since)) return;
    const k = focusTarget(t); if (!k) return;
    lsSet(COMEBACK_KEY, now);
    toast(`Back? 10 minutes of ${k.text} to restart.`, () => A.focus({ d: t, id: k.id, mins: 10 }), 'Start');
  }
  function viewFocus() {
    const t = today(), x = peek(t), top = topOf(t), goal = goalLine();
    const target = focusTarget(t), allDone = top.length === 3 && top.every(k => k.done);
    const pickable = openOf(t).filter(k => !x.top3.includes(k.id)), need = 3 - top.length;
    const running = timer && !timer.done, brief = briefingCard(), h = new Date().getHours();
    // past your 3 (all done, or fewer picked and done): the Start button keeps going with the next open task.
    // With nothing picked yet it is a plain Start, as before.
    const keep = target && top.length > 0 && !top.some(k => k.id === target.id), startMins = target ? (target.mins ? Math.max(5, target.mins - (target.spent || 0)) : 25) : 0;
    // tasks carried over from yesterday, offered as today's 3 in one tap when nothing is picked yet
    const left = top.length ? [] : openOf(t).filter(k => k.from);
    // Once the 3 are picked the why steps back to one quiet line; the form only shows when it is empty or being changed.
    // The why is set large in italic with a hand-drawn red underline that draws once per session.
    const why = state.whyEdit || !goal
      ? `<form class="why-form" data-form="why"><label class="focus-label" for="why-in">Your why</label>
          <input id="why-in" name="why" value="${esc(db.settings.why)}" maxlength="120" placeholder="What are you working towards? e.g. Crack Google by July 2027" autocomplete="off">
          <button class="btn ghost">Save</button><p class="muted small why-hint">Shown on Focus and in your goal pings.</p></form>`
      : top.length === 3 ? `<div class="why-mini"><span class="why-ink"><span class="sr-only">Your why: </span><span class="why-s">${esc(goal)}</span>${whyLine()}</span>
          <button class="link" data-act="whyEdit">Change</button></div>`
      : `<div class="why"><span class="focus-label">Your why</span><span class="why-ink"><p class="why-text">${esc(goal)}</p>${whyLine()}</span>
          <button class="link" data-act="whyEdit">Change</button></div>`;
    // Today's 3 as a ruled ledger: red italic numerals (CSS counter), square checks, a mono line of meta.
    const row = k => `<li class="ftop${k.done ? ' done' : ''}${k.done && fx.tick === k.id ? ' just' : ''}">
      <button class="check big" data-act="toggle" data-d="${t}" data-id="${k.id}" aria-pressed="${!!k.done}" aria-label="${k.done ? 'Mark not done' : 'Mark done'}: ${esc(k.text)}"></button>
      <span class="ftop-t"><b>${esc(k.text)}</b><small>${[k.time ? fmtClock(k.time) : '', k.mins ? fmtDur(k.mins) : '', CATS[k.cat]].filter(Boolean).join(' · ')}</small></span>
      <button class="x" data-act="unpick" data-id="${k.id}" aria-label="Take ${esc(k.text)} off your 3" title="Take off your 3">×</button></li>`;
    const doneN = top.filter(k => k.done).length;
    // When all three are done, a note in his own hand appears in the margin beside the heading.
    const won = allDone ? `<p class="won${fx.won ? ' just' : ''}">That’s the day won.<svg viewBox="0 0 160 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M3 6 C 40 3, 90 8.5, 156 4"/></svg></p>` : '';
    // Blocks: masthead, why, the double rule, today's 3 and the one Start button (or the dial), then the margin column:
    // now/next, one Tara slot and Open Today. From 1100px the margin column sits to the right, like a page's margin.
    // While the morning briefing is up, its pick chips stand in for the ones here, so they never show twice.
    return `${signedOutCard()}${pushNag()}<section class="focus">
      <div class="focus-main">
      ${focusMast()}
      ${why}
      <div class="three">
        <div class="three-h"><h2>Today’s 3</h2>${won}<span class="three-n" aria-hidden="true">${doneN} of 3</span></div>
        ${top.length ? `<ul class="tops" aria-label="Today’s 3, ${doneN} of ${top.length} done">${top.map(row).join('')}</ul>` : emptyState('focus', 'What would make today count?', 'Pick up to three. Everything else can wait.')}
        ${left.length ? `<button class="pickb leftovers" data-act="leftovers">Use yesterday's leftovers (${Math.min(3, left.length)})</button>` : ''}
        ${need > 0 ? `${pickable.length && !brief ? `<div class="picks">${pickable.slice(0, 8).map(pickChip).join('')}</div>` : ''}
          <form class="pickform" data-form="pickNew"><input name="text" placeholder="${top.length ? 'Add another' : 'Type the first one'}…" maxlength="140" required autocomplete="off" aria-label="Add to today's 3"><button class="btn ghost">Add</button></form>` : ''}
      </div>
      ${running ? focusRun(top)
        : target ? `<button class="btn focus-go" data-act="focus" data-d="${t}" data-id="${target.id}"><span class="fg-t"><b>${keep ? 'Keep going · ' : 'Start '}${fmtDur(startMins)}</b><small>${esc(target.text)}</small></span><i class="fg-play" aria-hidden="true"></i></button>`
        : top.length && h < 18 ? '<a class="link center" href="#today">Add one more thing</a>' : ''}
      </div>
      <aside class="focus-side" aria-label="Alongside">
        ${nowNext()}
        ${taraSlot(!target && !running)}
        <a class="link center" href="#today">Open Today</a>
      </aside>
    </section>`;
  }
  const pickChip = k => `<button class="pickb" data-act="pick" data-id="${k.id}"><span class="pk" aria-hidden="true">+</span> ${esc(k.text)}</button>`;
  // While a timer runs, Start becomes a thin red dial with serif digits; paintTimer keeps --p (0 to 100) and the
  // digits ticking. Under it, three small squares fill as today's 3 get done: this session and this day at a glance.
  const timerFrac = () => (timer ? Math.min(1, Math.max(0, (timer.total - timeLeft()) / timer.total)) : 0);
  const focusRun = (top = []) => {
    const n = top.filter(k => k.done).length, tl = hms(timeLeft());
    return `<div class="card focus-run${timer.brk ? ' brk' : ''}" style="--p:${(timerFrac() * 100).toFixed(2)}">
    <div class="dial"><svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><circle class="dial-bg" cx="100" cy="100" r="96"/><circle class="dial-fg" cx="100" cy="100" r="96" pathLength="100" transform="rotate(-90 100 100)"/></svg>
      <div class="dial-in"><span class="kicker">${timer.paused ? 'Paused' : timer.brk ? 'Break' : 'Focusing on'}</span><b class="dial-task">${esc(timer.text)}</b>
        <span class="dial-time${tl.length > 5 ? ' long' : ''}" aria-live="off">${tl}</span><span class="sr-only">left</span></div></div>
    ${top.length ? `<p class="dial-3"><span aria-hidden="true">${[0, 1, 2].map(i => { const k = top[i]; return `<i class="${k?.done ? 'on' : ''}${k?.done && fx.tick === k.id ? ' just' : ''}"></i>`; }).join('')}</span><span class="sr-only">${n} of 3 done</span></p>` : ''}
    <div class="row">${timer.paused ? '<button class="btn ghost" data-act="tResume">Resume</button>' : '<button class="btn ghost" data-act="tPause">Pause</button>'}${timer.brk ? '<button class="btn" data-act="tStop">Back to work</button>' : '<button class="btn" data-act="tDone">Done</button>'}</div>
    <button class="linkbtn dial-stop" data-act="tStop">Stop the timer</button></div>`;
  };

  // ---------- timetable: the day hour by hour ----------
  // Everything with a clock time on day d: tasks with a time, basics (classes, commute…), extra time blocks,
  // meals and one-off reminders, in order. Timed tasks ping your phone when they start.
  function scheduleItems(d) {
    const x = peek(d), out = [];
    const push2 = (from, to, o) => out.push({ from, to: to ?? from, ...o });
    if (on('sleep') && x.sleep.wake) push2(toMin(x.sleep.wake), null, { name: 'Wake up', cls: 'tp-sleep', kind: 'Sleep' });
    db.basics.forEach((b, i) => { const t = atOf(x, b, d); if (t) push2(toMin(t.from), toMin(t.from) + span(t.from, t.to), { name: b.name, cls: 'tp-b' + (i % 6 + 1), kind: 'Routine' }); });
    x.blocks.forEach((k, j) => push2(toMin(k.from), toMin(k.from) + span(k.from, k.to), { name: k.name, cls: 'tp-b' + ((db.basics.length + j) % 6 + 1), kind: 'Block' }));
    if (on('diet')) for (const k of Object.keys(MEALS)) { const t = db.diet.times[k]; if (t && okClock(t.from)) push2(toMin(t.from), okClock(t.to) ? toMin(t.to) : toMin(t.from) + 30, { name: MEALS[k], cls: 'tp-b2', kind: 'Meal' }); }
    for (const t of x.tasks) if (t.time && !t.dropped && !t.moved) push2(toMin(t.time), toMin(t.time) + (t.mins || 30), { name: t.text, cls: 'tp-' + t.cat, kind: CATS[t.cat] || 'Task', task: t });
    for (const r of db.reminders) if (r.date === d) push2(toMin(r.time), null, { name: r.text, cls: 'tp-plan', kind: 'Reminder', rem: r });
    const nb = peek(add(d, 1)).sleep.bed; if (on('sleep') && nb) push2(toMin(nb) < 6 * 60 ? toMin(nb) + DAY_MIN : toMin(nb), null, { name: 'Bed', cls: 'tp-sleep', kind: 'Sleep' });
    return out.sort((a, b) => a.from - b.from || a.to - b.to);
  }
  const clockOf = m => fmtClock(toClock(m));
  function scheduleCard(d) {
    const items = scheduleItems(d), t = today(), isToday = d === t, now = new Date().getHours() * 60 + new Date().getMinutes();
    const loose = peek(d).tasks.filter(k => !k.time && !k.done && !k.dropped && !k.moved);
    const live = items.filter(i => !i.task?.done);   // finished tasks are never "now" or "next"
    const cur = isToday ? live.find(i => i.from <= now && now < Math.max(i.to, i.from + 1)) : null;
    const next = isToday ? live.find(i => i.from > now) : null;
    const state2 = i => (!isToday ? '' : i === cur ? ' now' : i.to <= now && i.from < now ? ' past' : i === next ? ' next' : '');
    // a timeline: time | a hairline rail with a square marker | what. The row on now is washed in accent-soft.
    const row = i => `<li class="sch${state2(i)}${i.task?.done ? ' done' : ''}${i.task?.done && fx.tick === i.task.id ? ' just' : ''}">
      <span class="sch-t"><b>${clockOf(i.from)}</b>${i.to > i.from ? `<small>${clockOf(i.to)}</small>` : ''}</span>
      <span class="sch-bar ${i.cls}" aria-hidden="true"></span>
      <span class="sch-what"><b>${esc(i.name)}</b><small>${i === cur ? '<span class="now-k">Now</span> ' : ''}${esc(i.kind)}${i.to > i.from ? ' · ' + fmtT(i.to - i.from) : ''}${i === next ? ` · in ${fmtT(i.from - now)}` : ''}</small></span>
      ${i.task && !viewing ? `<button class="check sch-check" data-act="toggle" data-d="${d}" data-id="${i.task.id}" aria-label="${i.task.done ? 'Mark not done' : 'Mark done'}: ${esc(i.name)}" aria-pressed="${!!i.task.done}"></button>` : ''}</li>`;
    return `<section class="card sched" id="timetable">
      <div class="card-head"><div><h2>Timetable</h2>${items.length ? `<span class="muted">${cur ? `Now: ${esc(cur.name)}` : next ? `Next: ${esc(next.name)} at ${clockOf(next.from)}` : isToday ? 'Nothing more scheduled today' : `${items.length} things scheduled`}</span>` : ''}</div></div>
      ${items.length ? `<ul class="schlist">${items.map(row).join('')}</ul>` : emptyState('time', 'Nothing on the clock yet.', 'Give tasks a time and they show up here, in order.')}
      ${loose.length && !viewing ? `<div class="loose"><h3 class="plog-h">Not scheduled yet</h3>${loose.map(k => `<label class="loose-i"><span>${esc(k.text)}</span>
        <input type="time" data-in="taskTime" data-d="${d}" data-k="${k.id}" aria-label="Time for ${esc(k.text)}"></label>`).join('')}</div>` : ''}
      ${viewing ? '' : `<form class="schform" data-form="addTimed" data-d="${d}"><input name="text" placeholder="Add to the timetable…" maxlength="140" required autocomplete="off" aria-label="What">
        <input type="time" name="time" required aria-label="Start time">${durInput()}<select name="cat" aria-label="Category">${catOptions('study')}</select><button class="btn">Add</button></form>
      <p class="muted small">${push.sub ? 'Your phone gets a ping when each task starts, even with Daylog closed.' : 'Turn on phone reminders in Settings to get a ping when each task starts, even with Daylog closed.'} Set times for classes, commute and other daily basics in Settings.</p>`}
    </section>`;
  }
  // A 24-hour strip, midnight to midnight, with sleep and every basic that has a time.
  function dayStrip(d, x) {
    const blocks = [], put = (from, to, cls, label) => { if (to > from) blocks.push({ from, to, cls, label }); };
    if (on('sleep') && x.sleep.wake) put(0, toMin(x.sleep.wake), 'tp-sleep', `Sleep until ${fmtClock(x.sleep.wake)}`);
    const nb = peek(add(d, 1)).sleep.bed; if (on('sleep') && nb && toMin(nb) >= 12 * 60) put(toMin(nb), DAY_MIN, 'tp-sleep', `Bed at ${fmtClock(nb)}`);
    const timed = [...db.basics.map((b, i) => ({ name: b.name, t: atOf(x, b, d), cls: 'tp-b' + (i % 6 + 1) })),
      ...x.blocks.map((k, j) => ({ name: k.name, t: k, cls: 'tp-b' + ((db.basics.length + j) % 6 + 1) }))];
    for (const { name, t, cls } of timed) { if (!t) continue; const a = toMin(t.from), z = toMin(t.to), lbl = `${name} ${fmtClock(t.from)}–${fmtClock(t.to)}`;
      if (z > a) put(a, z, cls, lbl); else { put(a, DAY_MIN, cls, lbl); put(0, z, cls, lbl); } }
    if (!blocks.some(k => k.cls !== 'tp-sleep')) return '';
    const now = d === today() ? (() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); })() : null;
    // 10px tall, hairline ticks every 3 hours under it, and now as a short ink line standing through it
    return `<div class="strip" role="img" aria-label="${esc(blocks.map(k => k.label).join(', '))}">
      <div class="strip-track"><div class="strip-bar">${blocks.map(k => `<i class="${k.cls}" style="left:${k.from / 14.4}%;width:${(k.to - k.from) / 14.4}%" title="${esc(k.label)}"></i>`).join('')}</div>
        ${[0, 3, 6, 9, 12, 15, 18, 21, 24].map(hr => `<s style="left:${hr / 24 * 100}%"></s>`).join('')}${now != null ? `<b class="strip-now" style="left:${now / 14.4}%" title="Now"></b>` : ''}</div>
      <div class="strip-ticks"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>12am</span></div></div>`;
  }
  // Slices in a fixed order: sleep, task time by category, tasks still planned, then the daily basics.
  // Anything past 24 hours is trimmed, so the chart can never show more than a day.
  function timeParts(d, x) {
    const parts = []; let left = DAY_MIN, raw = 0;
    const put = (key, label, mins, cls, extra) => { mins = Math.max(0, Math.round(mins)); raw += mins; const m = Math.min(mins, left); left -= m; parts.push({ key, label, m, cls, ...extra }); };
    put('sleep', 'Sleep', sleepMins(x), 'tp-sleep');
    const live = counted(x);
    for (const c of Object.keys(CATS)) put('c-' + c, CATS[c], live.filter(t => t.cat === c).reduce((n, t) => n + worked(t), 0), 'tp-' + c);
    put('plan', 'Tasks still to do', d >= today() ? live.filter(t => !t.done && !t.moved).reduce((n, t) => n + Math.max(0, (t.mins || 0) - (t.spent || 0)), 0) : 0, 'tp-plan');
    db.basics.forEach((b, i) => put('b-' + b.id, b.name, lifeOf(x, b, d), 'tp-b' + (i % 6 + 1), { basic: b.id }));
    x.blocks.forEach((k, j) => put('x-' + k.id, k.name, span(k.from, k.to), 'tp-b' + ((db.basics.length + j) % 6 + 1), { block: k.id, from: k.from, to: k.to }));
    return { parts, free: left, over: Math.max(0, raw - DAY_MIN), raw };
  }
  function donut(parts, big, small) {
    let cum = 0;
    const segs = parts.filter(p => p.m > 0).map(p => {
      const len = p.m / 14.4, show = Math.max(0.4, len - 0.55), off = ((25 - cum) % 100 + 100) % 100; cum += len;
      return `<circle class="seg ${p.cls}" cx="21" cy="21" r="15.915" stroke-dasharray="${show.toFixed(3)} ${(100 - show).toFixed(3)}" stroke-dashoffset="${off.toFixed(3)}"/>`;
    }).join('');
    const label = parts.filter(p => p.m > 0).map(p => `${p.label} ${fmtT(p.m)}`).join(', ');
    return `<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="${esc(label || 'Nothing logged')}; ${esc(big)} ${esc(small)}">
      <circle class="seg-bg" cx="21" cy="21" r="15.915"/>${segs}
      <text x="21" y="20.6" text-anchor="middle" class="d-big">${esc(big)}</text><text x="21" y="25.6" text-anchor="middle" class="d-small">${esc(small)}</text></svg>`;
  }
  const pctOfDay = m => (m && m < 14.4 ? '<1' : Math.round(m / 14.4)) + '%';
  function timeCard(d, x, edit) {
    const { parts, free, over } = timeParts(d, x), used = DAY_MIN - free;
    const row = p => {
      if (p.block) return `<li class="${p.cls} tl-one"><i class="sw"></i><span class="tl-name">${esc(p.label)}<span class="tl-when">${fmtClock(p.from)} – ${fmtClock(p.to)} · this day only</span></span>
        ${edit ? `<span class="tl-step"><button class="x" data-act="blockDel" data-d="${d}" data-id="${p.block}" aria-label="Remove ${esc(p.label)}" title="Remove">×</button></span>` : ''}
        <b>${fmtT(p.m)}</b><em>${pctOfDay(p.m)}</em></li>`;
      const b = p.basic && db.basics.find(k => k.id === p.basic), t = b && atOf(x, b, d);
      if (edit && b && state.tedit === d + ':' + b.id) {
        const v = t || { from: '09:00', to: toClock(540 + (lifeOf(x, b, d) || 60)) }, src = timeSrc(x, b, d) || 'day', wd = nice(d, { weekday: 'long' });
        return `<li class="${p.cls} tl-edit"><form class="tform" data-form="basicTime" data-d="${d}" data-id="${b.id}">
          <span class="tl-name"><i class="sw"></i>${esc(b.name)}</span>
          <label><span>From</span><input type="time" name="from" value="${v.from}" required></label>
          <label><span>To</span><input type="time" name="to" value="${v.to}" required></label>
          <fieldset class="trep"><legend>Use this time</legend>${[['day', `Only on ${nice(d, { weekday: 'short', day: 'numeric', month: 'short' })}`], ['week', `Every ${wd}`], ['all', 'Every day']].map(([k, l]) =>
            `<label><input type="radio" name="rep" value="${k}" ${k === src ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
          <span class="tf-btns">${t ? `<button type="button" class="btn ghost" data-act="timeClear" data-d="${d}" data-id="${b.id}">Clear time</button>` : ''}<button type="button" class="btn ghost" data-act="timeCancel">Cancel</button><button class="btn">Save</button></span>
        </form></li>`;
      }
      const srcTxt = { day: '', week: ` · every ${nice(d, { weekday: 'short' })}`, all: ' · every day' }[b ? timeSrc(x, b, d) : ''] || '';
      const when = b ? (t ? `<span class="tl-when">${fmtClock(t.from)} – ${fmtClock(t.to)}${edit ? srcTxt : ''}</span>` : edit ? '<span class="tl-when add">Add time</span>' : '') : '';
      const name = edit && b ? `<button class="tl-name tl-pick" data-act="timeEdit" data-d="${d}" data-id="${b.id}" title="Set from and to">${esc(p.label)}${when}</button>` : `<span class="tl-name">${esc(p.label)}${when}</span>`;
      return `<li class="${p.cls}${p.m ? '' : ' zero'}"><i class="sw"></i>${name}
      ${edit && p.basic ? `<span class="tl-step"><button class="icon" data-act="lifeAdj" data-d="${d}" data-id="${p.basic}" data-n="-1" aria-label="15 minutes less ${esc(p.label)}">−</button><button class="icon" data-act="lifeAdj" data-d="${d}" data-id="${p.basic}" data-n="1" aria-label="15 minutes more ${esc(p.label)}">+</button></span>` : ''}
      <b>${p.m ? fmtT(p.m) : '–'}</b><em>${p.m ? pctOfDay(p.m) : ''}</em></li>`;
    };
    const shown = parts.filter(p => p.m > 0 || (edit && (p.basic || p.block)));
    return `<section class="card timecard">
      <div class="card-head"><div><h2>Where the 24 hours go</h2><span class="muted">${fmtT(used)} accounted for · ${free ? fmtT(free) + ' free' : 'no free time left'}</span></div></div>
      <div class="timewrap">${donut(parts, free ? fmtT(free) : '0h', 'free')}
        <ul class="tlegend">${shown.map(row).join('')}<li class="tp-free"><i class="sw"></i><span class="tl-name">Free time</span><b>${free ? fmtT(free) : '–'}</b><em>${free ? pctOfDay(free) : ''}</em></li></ul></div>
      ${dayStrip(d, x)}
      ${edit && x.blocks.length < 12 ? `<form class="blockadd" data-form="addBlock" data-d="${d}">
        <span class="ba-h">Add something for this day only</span>
        <input name="name" maxlength="40" required autocomplete="off" placeholder="e.g. Gym, Lab, Movie" aria-label="What">
        <label><span>From</span><input type="time" name="from" required></label>
        <label><span>To</span><input type="time" name="to" required></label>
        <button class="btn">Add</button></form>` : ''}
      ${over ? `<p class="warnline">That adds up to ${fmtT(DAY_MIN + over)}. A day only has 24 hours, so the chart trims the last ${fmtT(over)}.</p>` : ''}
      ${edit ? `<p class="muted small">Sleep comes from your sleep log. Task time comes from each task's duration and the focus timer. Tap a basic to set when it happens: only today, every same weekday, or every day. Use − and + to change it for this day only; set your usual hours in <a class="link" href="#settings/track">Settings</a>.</p>` : ''}
    </section>`;
  }
  function avgTimeCard(days) {
    const got = days.filter(d => db.days[d] && hasContent(peek(d), d));
    if (!got.length) return '';
    const sum = new Map();
    for (const d of got) for (const p of timeParts(d, peek(d)).parts) { const a = sum.get(p.key) || { ...p, m: 0 }; a.m += p.m; a.label = p.label; sum.set(p.key, a); }
    const parts = [...sum.values()].map(p => ({ ...p, m: Math.round(p.m / got.length) })).filter(p => p.m > 0);
    const free = Math.max(0, DAY_MIN - parts.reduce((n, p) => n + p.m, 0));
    return `<section class="card timecard">
      <div class="card-head"><div><h2>An average day</h2><span class="muted">From the ${got.length} day${got.length === 1 ? '' : 's'} you logged in the last week</span></div></div>
      <div class="timewrap">${donut(parts, free ? fmtT(free) : '0h', 'free')}
        <ul class="tlegend">${parts.map(p => `<li class="${p.cls}"><i class="sw"></i><span class="tl-name">${esc(p.label)}</span><b>${fmtT(p.m)}</b><em>${pctOfDay(p.m)}</em></li>`).join('')}
          <li class="tp-free"><i class="sw"></i><span class="tl-name">Free time</span><b>${free ? fmtT(free) : '–'}</b><em>${free ? pctOfDay(free) : ''}</em></li></ul></div>
    </section>`;
  }
  function basicsCard() {
    const total = db.basics.reduce((n, b) => n + b.mins, 0);
    const opts = cur => [...new Set([...BASIC_OPTS, cur])].sort((a, b) => a - b).map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${fmtT(m)}</option>`).join('');
    return `<section class="card">
      <div class="card-head"><div><h2>Daily basics</h2><span class="muted">Things that take time every day. They fill the 24-hour chart, together with sleep and tasks.</span></div><b class="sleep-sum">${fmtT(total)}</b></div>
      ${db.basics.length ? `<ul class="basics">${db.basics.map((b, i) => `<li class="tp-b${i % 6 + 1}"><i class="sw"></i>
        <input data-in="basicName" data-k="${b.id}" value="${esc(b.name)}" maxlength="40" autocomplete="off" aria-label="Name">
        <select data-in="basicMins" data-k="${b.id}" aria-label="Time a day">${opts(b.mins)}</select>
        <button class="x" data-act="basicDel" data-id="${b.id}" aria-label="Remove ${esc(b.name)}" title="Remove">×</button></li>`).join('')}</ul>` : ''}
      ${db.basics.length < MAX_BASICS ? `<form class="basicadd" data-form="addBasic">
        <input name="name" placeholder="Add one: gym, prayer, nap, phone…" maxlength="40" required autocomplete="off" aria-label="New daily basic">
        <select name="mins" aria-label="Time a day">${opts(60)}</select><button class="btn">Add</button></form>` : ''}
    </section>`;
  }

  // ---------- notice board: the Board view of Today's tasks (and what family sees) ----------
  // It has no add form of its own: tasks are added with the one form under it on Today.
  function boardHtml(d, big) {
    const x = peek(d), list = x.tasks.filter(t => !t.dropped), done = list.filter(t => t.done).length, ro = !!viewing;
    const meta = t => [t.time ? fmtClock(t.time) : '', CATS[t.cat] || t.cat, t.mins ? fmtDur(t.mins) : '', t.due ? 'due ' + nice(t.due, { day: 'numeric', month: 'short' }) : '', t.moved ? 'moved to tomorrow' : ''].filter(Boolean).join(' · ');
    return `<section class="board${big ? ' big' : ''}" aria-label="Notice board">
      <header class="board-h"><div><h2>${d === today() ? 'Today’s board' : esc(nice(d, LONG))}</h2>
        <span>${list.length ? `${done} of ${list.length} done${done === list.length ? '. Board cleared.' : ''}` : 'Nothing pinned yet'}</span></div></header>
      ${list.length ? `<ul class="notes">${list.map((t, i) => `<li class="note n-${t.cat} r${i % 4} ${t.done ? 'done' : ''}">
        <button class="note-b" data-act="pinToggle" data-d="${d}" data-id="${t.id}" aria-pressed="${!!t.done}" ${ro ? 'disabled' : `title="${t.done ? 'Tap to put it back' : 'Tap when it is done'}"`}>
          <i class="pin"></i><span class="note-t"><span>${esc(t.text)}</span></span><span class="note-m">${esc(meta(t))}</span><span class="stamp">Done</span></button></li>`).join('')}</ul>`
        : `<div class="board-empty">${illus('tasks')}<p>${ro ? 'No tasks on the board today.' : 'Add the first task for the day below.'}</p></div>`}
      <div class="tray" aria-hidden="true"><i class="tp-b1"></i><i class="tp-study"></i><i class="tp-health"></i><span></span></div>
    </section>`;
  }
  // ---------- deadline board: every due date in one place, soonest first ----------
  function deadlineItems() {
    const t = today();
    return [
      ...deadlines().map(({ d, t: k }) => ({ date: k.due, title: k.text, kind: CATS[k.cat] || k.cat, cls: 'n-' + k.cat, task: { d, id: k.id } })),
      ...db.events.filter(e => (e.type === 'deadline' || e.type === 'eval') && (e.end || e.date) >= t).map(e => ({ date: e.date, title: e.title, kind: EVT[e.type], cls: 'n-ev-' + e.type, href: '#plan/calendar' })),
      ...jobSteps().filter(a => a.nextDate >= add(t, -7)).map(a => ({ date: a.nextDate, title: stepName(a), kind: 'Placement', cls: 'n-placement', href: '#plan/placements' })),
    ].sort((a, b) => a.date.localeCompare(b.date));
  }
  function deadlineBoard() {
    const items = deadlineItems(), t = today(), ro = !!viewing;
    const left = n => (n < 0 ? `${-n} day${n === -1 ? '' : 's'} late` : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days left`);
    const week = items.filter(i => diff(i.date, t) <= 7).length;
    const note = (i, k) => {
      const n = diff(i.date, t), u = n < 0 ? 'late' : n <= 3 ? 'soon' : n <= 7 ? 'week' : 'later';
      const body = `<i class="pin"></i><span class="dl-count">${left(n)}</span><span class="note-t"><span>${esc(i.title)}</span></span><span class="note-m">${esc(i.kind)} · ${nice(i.date)}</span>${i.task ? '<span class="stamp">Done</span>' : ''}`;
      return `<li class="note dl ${i.cls} r${k % 4} u-${u}"><a class="note-b" href="${ro ? '#family' : i.href || '#today/' + i.task.d}" title="Open">${body}</a>${i.task && !ro
        ? `<button class="dl-done" data-act="dlDone" data-d="${i.task.d}" data-id="${i.task.id}" aria-label="Mark ${esc(i.title)} done" title="Mark done">${TICK_ICO}<span>Done</span></button>` : ''}</li>`;
    };
    // Deadlines ticked off whose date is at most two weeks old, so a wrong tap can always be put back.
    const gone = ro ? [] : Object.keys(db.days).flatMap(d => peek(d).tasks.filter(k => k.due && k.done && !k.moved && k.due >= add(t, -14)).map(k => ({ d, k })))
      .sort((a, b) => b.k.due.localeCompare(a.k.due)).slice(0, 8);
    return `<section class="board deadlines" aria-label="Upcoming deadlines" id="deadlines">
      <header class="board-h"><div><h2>Upcoming deadlines</h2>
        <span>${items.length ? `${items.length} ahead${week ? ` · ${week} within a week` : ' · nothing due this week'}` : 'Nothing ahead'}</span></div></header>
      ${items.length ? `<ul class="notes">${items.map(note).join('')}</ul>` : `<div class="board-empty">${illus('month')}<p>Nothing due. Breathe.</p>${ro ? '' : '<small>Pin one below, or give any task a due date.</small>'}</div>`}
      ${gone.length ? `<details class="dl-gone"><summary>Done lately <span class="cnt">${gone.length}</span></summary><ul>${gone.map(({ d, k }) => `<li><span><s>${esc(k.text)}</s><small>due ${nice(k.due)}</small></span>
        <button class="mini ghost" data-act="dlBack" data-d="${d}" data-id="${k.id}">Put back</button></li>`).join('')}</ul></details>` : ''}
      ${ro ? '' : `<form class="pinform due" data-form="pinDue"><input name="text" placeholder="Pin a deadline: assignment, form, exam…" maxlength="140" required autocomplete="off" aria-label="Deadline">
        <input type="date" name="due" min="${t}" required aria-label="Due date"><select name="cat" aria-label="Category">${catOptions('college')}</select><button class="btn">Pin it</button></form>`}
      <div class="tray" aria-hidden="true"><i class="tp-b5"></i><i class="tp-b2"></i><span></span></div>
    </section>`;
  }

  // ---------- mood ----------
  function moodCard(days) {
    const ms = days.map(d => [d, peek(d).mood]), got = ms.filter(([, m]) => m);
    const ym = today().slice(0, 7), month = Object.entries(db.days).filter(([d]) => d.startsWith(ym)).map(([, x]) => num(x.mood, 0, 5, 0)).filter(Boolean);
    const avg = month.length ? month.reduce((a, b) => a + b, 0) / month.length : 0;
    return `<section class="card"><div class="card-head"><div><h2>Mood</h2><span class="muted">${month.length ? `Mostly <b>${MOOD[Math.round(avg)].toLowerCase()}</b> this month · ${month.length} day${month.length === 1 ? '' : 's'} logged` : 'Pick a mood in the diary each day to see it here'}</span></div></div>
      ${got.length ? `<div class="moodstrip">${ms.map(([d, m]) => `<a href="${dayHref(d)}" class="ms ${m ? 'm-' + m : 'none'}" title="${nice(d)}: ${m ? MOOD[m] : 'no mood'}"><i></i><span>${parse(d).getDate()}</span></a>`).join('')}</div>` : ''}</section>`;
  }

  // ---------- sleep ----------
  const toMin = v => { const [h, m] = v.split(':').map(Number); return h * 60 + m; };
  const sleepMins = x => { if (!x.sleep?.bed || !x.sleep?.wake) return 0; let n = toMin(x.sleep.wake) - toMin(x.sleep.bed); if (n <= 0) n += 1440; return n; };
  const fmtHM = m => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
  const fmtClock = v => { const [h, m] = v.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`; };
  const sleepText = x => (sleepMins(x) ? fmtHM(sleepMins(x)) : '');
  function sleepCard(days) {
    const vals = days.map(d => ({ d, m: sleepMins(peek(d)) })), got = vals.filter(v => v.m);
    if (!got.length) return '';
    const wk = vals.slice(-7).filter(v => v.m), avg = wk.length ? Math.round(wk.reduce((a, v) => a + v.m, 0) / wk.length) : 0;
    const bars = vals.map(({ d, m }) => `<a class="col" href="#today/${d}" title="${nice(d)}: ${m ? fmtHM(m) : 'not logged'}">
      <div class="col-track"><i class="${!m ? 'none' : m >= 420 ? 'hi' : m >= 360 ? 'mid' : 'lo'}" style="height:${m ? Math.max(6, Math.min(100, m / 600 * 100)) : 3}%"></i></div>
      <span class="${d === today() ? 'now' : ''}">${parse(d).getDate()}</span></a>`).join('');
    return `<section class="card">
      <div class="card-head"><div><h2>Sleep</h2><span class="muted">${avg ? `Average ${fmtHM(avg)} a night over the last 7 days` : 'Last 14 days'} · green is 7h or more</span></div></div>
      <div class="chart sleep-chart"><span class="guide" style="bottom:calc(${420 / 600 * 100}% * (150 - 17) / 150 + 17px)"></span>${bars}</div>
    </section>`;
  }

  // ---------- carry over ----------
  const carryable = d => (db.days[d] ? peek(d).tasks.filter(t => !t.done && !t.dropped && !t.moved) : []);
  // Move one unfinished task to the next day. A repeating task that already has its copy there is not doubled.
  function carryTask(d, t) {
    t.moved = true;
    const y = day(add(d, 1));
    if (t.rid && y.tasks.some(k => k.rid === t.rid && !k.done)) return false;
    y.tasks.push({ id: uid(), text: t.text, cat: t.cat, done: false, from: d, src: t.id, ...(t.topic ? { topic: t.topic } : {}), ...(t.due ? { due: t.due } : {}), ...(t.mins ? { mins: t.mins } : {}), ...(t.rid ? { rid: t.rid } : {}),
      // pid keeps a "Revise:" copy tied to its problem (no second Revise task tomorrow, and ticking it counts); time keeps its ping
      ...(t.pid ? { pid: t.pid } : {}), ...(t.time ? { time: t.time } : {}) });
    if (t.rid && !y.applied.includes(t.rid)) y.applied.push(t.rid);
    return true;
  }
  // Take back the copies a task was carried into: Mon to Tue to Wed is a chain (each copy's src is the one before),
  // so walk it forward. keepDone stops at a copy you already ticked, which stays with everything after it.
  // The cap guards against a src loop in bad data. Two devices carrying the same task can leave two copies on a day,
  // so every copy of the ids being followed is taken back, not just the first.
  function takeBackCarries(d, id, keepDone) {
    let front = [id], dd = d;
    for (let i = 0; i < 60 && front.length; i++) {
      const nd = add(dd, 1); if (!db.days[nd]) break;
      const y = day(nd), hit = y.tasks.filter(x => front.includes(x.src) && !(keepDone && x.done));
      if (!hit.length) break;
      // a ticked "Revise:" copy moved the problem's next revision; taking it back undoes that, like un-ticking it
      for (const k of hit) if (k.done && k.pid) revised(k.pid, true);
      front = hit.filter(k => k.moved).map(k => k.id);
      y.tasks = dropWhere(y.tasks, x => !hit.includes(x));
      dd = nd;
    }
  }
  // The one way a task becomes done or not done: from its checkbox, the focus timer or Tara.
  function setDone(d, t, done) {
    t.done = done;
    if (t.pid) revised(t.pid, !done);
    if (done) {
      delete t.dropped;
      // done after all: take back the copies carried to later days, unless one is already ticked off
      if (t.moved) { takeBackCarries(d, t.id, true); delete t.moved; }
    }
  }

  // ---------- focus timer (per device) ----------
  const TIMER_KEY = 'daylog.timer';
  let timer = (() => { try { const v = JSON.parse(localStorage.getItem(TIMER_KEY)); return v && okDate(v.d) && v.total > 0 ? v : null; } catch { return null; } })();
  const saveTimer = () => { try { timer ? localStorage.setItem(TIMER_KEY, JSON.stringify(timer)) : localStorage.removeItem(TIMER_KEY); } catch { /* still runs for this visit */ } serverTimer(); };
  // While a timer runs, the server knows when it ends, so "Time's up" reaches the phone even with Daylog in the
  // background (supabase/functions/daylog-push, action "timers"). Paused, stopped or finished: the row is removed.
  // Buttons on a "Time's up" notification. Tapping one opens Daylog at #timer/<what>, which runs it (see the end of this file).
  const timerButtons = brk => (brk ? [{ action: 'timer-stop', title: 'Back to work' }] : [{ action: 'timer-more', title: '+15 min' }, { action: 'timer-done', title: 'Done' }]);
  function serverTimer() {
    try {
      if (!sync.client || !sync.user) return;
      const q = sync.client.from('daylog_timers');
      const req = timer && !timer.done && !timer.paused && timer.end > Date.now()
        ? q.upsert({ user_id: sync.user.id, end_at: new Date(timer.end).toISOString(), title: timer.brk ? 'Break over' : "Time's up",
            body: timer.brk ? 'Back to work.' : timer.text.slice(0, 300), updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
        : q.delete().eq('user_id', sync.user.id);
      req.then(({ error }) => { if (error) console.warn('timer alert not saved:', error.message); });
    } catch { /* not signed in yet, or sync not ready */ }
  }
  const timeLeft = () => (!timer ? 0 : timer.paused || timer.done ? timer.left : Math.max(0, Math.round((timer.end - Date.now()) / 1000)));
  const hms = n => { const h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, sec = n % 60; return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`; };
  // Time actually focused is added to the task, in whole minutes, whenever the timer stops or finishes.
  function creditTimer() {
    if (!timer) return;
    const used = timer.total - timeLeft(), add = Math.floor((used - (timer.used || 0)) / 60);
    if (add <= 0) return;
    timer.used = (timer.used || 0) + add * 60;
    const x = db.days[timer.d] && day(timer.d), t = x && x.tasks.find(k => k.id === timer.id);
    if (t) t.spent = Math.min(1440, (t.spent || 0) + add);
    // The session log behind "deep minutes": one entry per timer (breaks don't count), on the day it started.
    // Timers saved before this had no start; their end minus their length is the same moment.
    if (!timer.brk) {
      const start = timer.start || Math.round(timer.end - timer.total * 1000), sd = day(iso(new Date(start))), id = safeId(timer.id, '');
      const s = sd.sessions.find(k => k.start === start && k.taskId === id);
      if (s) { s.mins = Math.min(DAY_MIN, s.mins + add); s.early = timeLeft() > 0; }
      else sd.sessions = cleanSessions([...sd.sessions, { start, mins: add, taskId: id, early: timeLeft() > 0 }]);
      timer.start = start;
    }
    save();
  }
  function chime() {
    try {
      const C = new (window.AudioContext || window.webkitAudioContext)();
      [0, .22, .44].forEach((at, i) => {
        const o = C.createOscillator(), g = C.createGain();
        o.frequency.value = [660, 880, 990][i]; o.connect(g); g.connect(C.destination);
        g.gain.setValueAtTime(.0001, C.currentTime + at); g.gain.exponentialRampToValueAtTime(.25, C.currentTime + at + .02); g.gain.exponentialRampToValueAtTime(.0001, C.currentTime + at + .3);
        o.start(C.currentTime + at); o.stop(C.currentTime + at + .32);
      });
      setTimeout(() => C.close(), 1200);
    } catch { /* no sound available */ }
    navigator.vibrate?.([200, 100, 200]);
  }
  const bar = document.createElement('div'); bar.id = 'timer'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Focus timer');
  document.body.append(bar);
  let tick = 0;
  function paintTimer() {
    clearInterval(tick);
    document.body.classList.toggle('has-timer', !!timer);
    if (!timer) { bar.innerHTML = ''; document.title = 'Daylog'; return; }
    const left = timeLeft();
    if (!timer.done && !timer.paused && left <= 0) {
      timer.done = true; timer.left = 0; creditTimer(); saveTimer(); chime();
      if (document.hidden && canNotify() && Notification.permission === 'granted') notify(timer.brk ? 'Break over' : "Time's up", timer.brk ? 'Back to work.' : timer.text, '#today', 'daylog-timer', timerButtons(timer.brk));
      toast(`Time's up: ${timer.text}`); render();
    }
    const fr = Math.min(1, (timer.total - timeLeft()) / timer.total);
    bar.className = timer.done ? 'is-done' : timer.paused ? 'is-paused' : '';
    bar.innerHTML = `<span class="tprog"><i style="width:${fr * 100}%"></i></span>
      <div class="tmain"><span class="tlabel">${timer.done ? (timer.brk ? 'Break over' : "Time's up") : timer.paused ? 'Paused' : timer.brk ? 'Break' : 'Focus'}</span><b class="ttask">${esc(timer.text)}</b></div>
      <span class="ttime" aria-live="off">${hms(timeLeft())}</span>
      <div class="tbtns">${timer.done
        ? (timer.brk ? '<button class="mini" data-act="tStop">Back to work</button>' : '<button class="mini ghost" data-act="tBreak">5 min break</button><button class="mini ghost" data-act="tMore">+15 min</button><button class="mini" data-act="tDone">Mark done</button>')
        : `<button class="x" data-act="${timer.paused ? 'tResume' : 'tPause'}" aria-label="${timer.paused ? 'Resume' : 'Pause'}" title="${timer.paused ? 'Resume' : 'Pause'}">${timer.paused ? PLAY_ICO : '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'}</button>
           ${timer.brk ? '' : '<button class="mini" data-act="tDone">Done</button>'}`}
        <button class="x" data-act="tStop" aria-label="Stop timer" title="Stop">×</button></div>`;
    document.title = timer.done ? "Time's up · Daylog" : `${hms(timeLeft())} · ${timer.text}`;
    if (!timer.done && !timer.paused) tick = setInterval(() => {
      const n = timeLeft();
      if (n <= 0) return paintTimer();
      bar.querySelector('.ttime').textContent = hms(n);
      // the Focus dial: digits and the red ring (--p, 0 to 100)
      const fl = document.querySelector('#app .dial-time'); if (fl) { fl.textContent = hms(n); fl.classList.toggle('long', hms(n).length > 5); }
      const fr = document.querySelector('#app .focus-run'); if (fr) fr.style.setProperty('--p', (timerFrac() * 100).toFixed(2));
      bar.querySelector('.tprog i').style.width = Math.min(100, (timer.total - n) / timer.total * 100) + '%';
      document.title = `${hms(n)} · ${timer.text}`;
    }, 1000);
  }

  // ---------- streak: days in a row with anything logged ----------
  const didSomething = x => x.tasks.some(t => t.done) || x.review.done || x.note || x.mood || x.water || sleepMins(x) || x.cardio.status;
  const logStreak = () => {
    let n = 0, d = didSomething(peek(today())) ? today() : add(today(), -1);
    while (db.days[d] && didSomething(peek(d))) { n++; d = add(d, -1); }
    return n;
  };
  const allDone = d => { const c = counted(peek(d)); return c.length > 0 && c.every(t => t.done); };
  function celebrate() {
    toast(`${her()}: Every task done! ${loving() ? 'So proud of you, jaan 💕' : 'Great work today.'}`);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const tones = ['tp-placement', 'tp-study', 'tp-college', 'tp-health', 'tp-personal', 'tp-b2'];
    box.innerHTML = Array.from({ length: 36 }, (_, i) => `<i class="${tones[i % tones.length]}" style="left:${(4 + Math.random() * 92).toFixed(1)}%;--dx:${(Math.random() * 120 - 60).toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg;animation-delay:${(Math.random() * .35).toFixed(2)}s;width:${6 + Math.round(Math.random() * 5)}px"></i>`).join('');
    document.body.append(box); setTimeout(() => box.remove(), 2600);
  }

  // One line to note money the moment it is spent. The category follows what the item was filed under last time.
  const knownItems = () => [...new Map([...db.spend].sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.item.toLowerCase(), e.item])).values()].slice(-300);
  const quickSpend = d => (on('spend') ? `<section class="card qs">
      <form class="qsform" data-form="quickSpend" data-d="${d}">
        <input name="item" list="qs-items" maxlength="60" required autocomplete="off" placeholder="Spent on… e.g. Chai" aria-label="What you bought">
        <input type="number" name="amt" min="0.01" max="10000000" step="0.01" inputmode="decimal" required placeholder="₹" aria-label="Amount in rupees">
        <button class="btn">Add</button>
      </form>
      <datalist id="qs-items">${knownItems().map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>
      <p class="muted small">${rs(sumAmt(db.spend.filter(e => e.date === d)))} spent ${d === today() ? 'today' : 'on ' + nice(d)}${(() => { const bg = budgetOf(d.slice(0, 7)); return bg.b ? ` · <span class="bl-${budgetLvl(bg.p)}">${bg.left >= 0 ? `${rs(bg.left)} of ${rs(bg.b)} left this month` : `${rs(-bg.left)} over budget`}</span>` : ''; })()} · <a class="link" href="#insights/money">All expenses</a></p>
    </section>` : '');

  // Signed out: always say so at the top of Focus. A device with entries is the risky case: what you add here stays here until
  // you sign in again (then it is uploaded and merged, nothing is lost).
  const signedOutCard = () => {
    if (!sync.on || !sync.client || sync.user) return '';
    const has = postDates().length > 0;
    return `<section class="card signin-card${has ? ' warn' : ''}">
      <div class="card-head"><div>${has ? '<span class="kicker">Not syncing</span>' : ''}<h2>${has ? 'This device is not syncing' : 'Keep your days on every device'}</h2><span class="muted">${has
        ? 'This device is signed out, so what you add here is not reaching your other devices. Sign in with the same email and it will all upload.'
        : 'Sign in, or create an account, and what you log here follows you to your phone and laptop.'}</span></div>${has ? illus('signedOut') : ''}</div>
      ${authForm()}</section>`;
  };

  // ---------- day: read a post ----------
  function viewDay() {
    const d = viewing ? state.fday : state.date, x = peek(d), s = db.settings, c = counted(x), ev = eventsOn(d);
    const posts = postDates(), fl = flairs(x);
    const older = posts.find(k => k < d), newer = [...posts].reverse().find(k => k > d);
    const others = posts.filter(k => k !== d).sort((a, b) => Math.abs(diff(a, d)) - Math.abs(diff(b, d))).slice(0, 8);
    const meals = Object.entries(MEALS).filter(([k]) => x.meals[k] || mealPhotos(d, k).length);
    const mark = t => (t.done ? '✓' : t.dropped ? '×' : t.moved ? '→' : '○');
    const empty = !hasContent(x, d);
    return `
    <div class="watch">
      <article class="watch-main">
        ${thumb(d, x, 'hero')}
        <h1 class="watch-title">${esc(titleOf(d, x))}</h1>
        <div class="watch-bar">
          <div class="watch-owner">
            <span class="avatar" aria-hidden="true">${initial()}</span>
            <div class="watch-by"><b>${s.name ? esc(s.name) : viewing ? 'Family' : 'You'}</b><span class="muted">${posts.length} day${posts.length === 1 ? '' : 's'} logged</span></div>
            ${followBtn()}
          </div>
          <div class="watch-actions">
            ${older || newer ? `<span class="pill-pair">${older ? `<a class="pill" href="${dayHref(older)}" aria-label="Older day" title="Older day">‹</a>` : ''}${newer ? `<a class="pill" href="${dayHref(newer)}" aria-label="Newer day" title="Newer day">›</a>` : ''}</span>` : ''}
            ${viewing ? `${viewing.heartsOk ? `<button class="pill heart${viewing.hearts.has(d) ? ' on' : ''}" data-act="heart" data-d="${d}" aria-pressed="${viewing.hearts.has(d)}">${HEART_ICO}<span>${viewing.hearts.has(d) ? 'Love sent' : 'Send love'}</span></button>` : ''}<a class="pill" href="#family">All days</a>` : `<a class="pill" href="#today/${d}/reflect">Review</a><a class="pill" href="#today/${d}">Edit</a>`}</div>
        </div>
        ${viewing ? '' : heartLine(d)}
        ${(() => { const tp = x.top3.map(id => x.tasks.find(k => k.id === id)).filter(Boolean); return tp.length ? `<section class="block top3-read"><h2>Top 3 ${viewing ? 'for the day' : 'you picked'} <span class="muted">${tp.filter(k => k.done).length} of ${tp.length} done</span></h2>
          <ul class="rtasks">${tp.map(k => `<li class="${k.done ? 'ok' : ''}"><span class="rmark">${k.done ? '✓' : '○'}</span><span class="rtext">${esc(k.text)}</span></li>`).join('')}</ul></section>` : ''; })()}

        <section class="descbox">
          <p class="desc-meta">${nice(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${rel(d)}</p>
          ${fl || ev.length ? `<p class="flairs">${fl}${ev.map(e => `<span class="flair"><span class="dot e-${e.type}"></span>${esc(e.title)}</span>`).join('')}</p>` : ''}
          <p class="desc ${x.desc ? '' : 'none'}">${x.desc ? esc(x.desc) : empty ? 'Nothing logged for this day.' : viewing ? 'No summary for this day.' : 'No summary yet. Add one under Today → Reflect.'}</p>
        </section>

        ${x.note || x.mood ? `<section class="block diary-read"><h2>Diary${x.mood ? ` <span class="muted">· felt ${MOOD[x.mood].toLowerCase()}</span>` : ''}</h2>
          ${x.note ? `<p class="prose diary-text">${esc(x.note)}</p>` : ''}</section>` : ''}
        ${(() => { const ph = diaryPhotos(d); return ph.length ? `<section class="block"><h2>Photos <span class="muted">${ph.length}</span></h2>
          <div class="photos">${ph.map(p => `<button class="ph" data-act="photoOpen" aria-label="Open photo"><img src="${esc(p.img)}" alt="" loading="lazy"></button>`).join('')}</div></section>` : viewing && !viewing.photoDays.has(d) ? '<p class="muted small">Loading photos…</p>' : ''; })()}

        ${x.tasks.length ? `<section class="block"><h2>Tasks <span class="muted">${c.filter(t => t.done).length} of ${c.length} done</span></h2>
          <ul class="rtasks">${(x.tasks).map(t => `<li class="${t.done ? 'ok' : ''}"><span class="rmark">${mark(t)}</span><span class="rtext">${esc(t.text)}</span><span class="t-meta">${durTag(t)}<span class="chip c-${t.cat}">${CATS[t.cat] || esc(t.cat)}</span>${dueTag(t)}</span></li>`).join('')}</ul></section>` : ''}

        ${(on('water') && x.water) || (on('cardio') && x.cardio.status) || (on('diet') && x.dietOk) || (on('sleep') && sleepMins(x)) ? `<section class="statrow">
          ${on('sleep') && sleepMins(x) ? `<div><b>${fmtHM(sleepMins(x))}</b><span>sleep · ${fmtClock(x.sleep.bed)} to ${fmtClock(x.sleep.wake)}</span></div>` : ''}
          ${on('water') && x.water ? `<div><b>${x.water}<small>/${s.waterGoal}</small></b><span>glasses of water</span></div>` : ''}
          ${on('cardio') && x.cardio.status ? `<div><b>${x.cardio.status === 'done' ? x.cardio.mins + '<small> min</small>' : CARDIO[x.cardio.status]}</b><span>cardio${x.cardio.makeup ? ' · make-up session' : ''}</span></div>` : ''}
          ${on('diet') && x.dietOk ? `<div><b>${DIET[x.dietOk]}</b><span>diet</span></div>` : ''}</section>` : ''}

        ${empty || !on('time') ? '' : timeCard(d, x, false)}

        ${meals.length && on('diet') ? `<section class="block"><h2>What I ate</h2><dl class="meals-read">${meals.map(([k, v]) => { const mp = mealPhotos(d, k); return `<div><dt>${v}</dt>${x.meals[k] ? `<dd>${esc(x.meals[k])}</dd>` : ''}
          ${mp.length ? `<dd class="mread">${mp.map(p => `<button class="ph" data-act="photoOpen" aria-label="Open ${v} photo"><img src="${esc(p.img)}" alt="" loading="lazy"></button>`).join('')}</dd>` : ''}</div>`; }).join('')}</dl></section>` : ''}
        ${x.review.well || x.review.fix ? `<section class="block"><h2>Reflection</h2>
          ${x.review.well ? `<p class="quote"><span>Went well</span>${esc(x.review.well)}</p>` : ''}
          ${x.review.fix ? `<p class="quote"><span>To fix</span>${esc(x.review.fix)}</p>` : ''}</section>` : ''}
        ${!viewing && db.priv[d] ? `<section class="block private-read"><h2>${LOCK_ICO} Private note <span class="muted">only you see this</span></h2><p class="prose">${esc(db.priv[d])}</p></section>` : ''}
      </article>
      ${others.length ? `<aside class="upnext"><h2>More days</h2>${others.map(k => { const y = peek(k); return `<a class="ncard" href="${dayHref(k)}">${thumb(k, y, 'sm')}
        <div><h3>${esc(titleOf(k, y))}</h3><p class="vmeta">${rel(k)}${y.mood ? ` · ${MOOD[y.mood]}` : ''}${y.review.rating ? ` · ★ ${y.review.rating}` : ''}</p></div></a>`; }).join('')}</aside>` : ''}
    </div>`;
  }

  // ---------- today: write the post ----------
  // The big numbers in the Steps and Weight heads, kept current while you type (see I.steps and I.weight).
  const weightVal = x => (x.weight ? `${x.weight}<small>kg</small>` : '–');
  const paintSteps = d => {
    const n = stepsOf(d), o = document.getElementById('steps-sum'), b = document.querySelector('#app .steps-bar i');
    if (o) o.textContent = n.toLocaleString('en-IN'); if (b) b.style.width = Math.min(100, n / db.settings.stepGoal * 100) + '%';
  };
  function viewToday() {
    const d = state.date, x = peek(d), s = db.settings, p = pct(x), c = counted(x);
    const up = agenda().slice(0, 4), todays = eventsOn(d), owed = cardioStats().owed;
    const litres = n => (n * s.glassMl / 1000).toFixed(1).replace(/\.0$/, '');
    // each glass is an outline whose water rises from the bottom; only the glasses just filled animate (fx.water)
    const fw = fx.water, drops = Array.from({ length: Math.max(s.waterGoal, x.water) }, (_, i) =>
      `<button class="drop ${i < x.water ? 'full' : ''}${fw && i >= fw[0] && i < fw[1] ? ' just' : ''}" data-act="water" data-d="${d}" data-n="${i + 1}" aria-label="${i + 1} glasses" aria-pressed="${i < x.water}"></button>`).join('');

    // The page is split into four tabs so only one kind of thing is on screen at a time.
    const health = [['sleep', sleepMins(x)], ['water', x.water], ['cardio', x.cardio.status], ['diet', x.dietOk || Object.values(x.meals).some(Boolean)]].filter(([k]) => on(k));
    // Time is always there: it holds the timetable, and the 24-hour chart only when that is switched on.
    const tabs = Object.entries(TTABS).filter(([k]) => (k === 'health' ? health.length : true));
    const tab = tabs.some(([k]) => k === state.ttab) ? state.ttab : 'tasks', hid = (k, tr) => (k === tab && (!tr || on(tr)) ? '' : ' hidden');
    const logged = health.filter(([, v]) => v).length;
    const tt = timeParts(d, x), ph = diaryPhotos(d).length;
    const sub = { tasks: c.length ? `${c.filter(t => t.done).length} of ${c.length} done` : 'none yet', health: `${logged} of ${health.length} logged`,
      reflect: x.review.done ? 'reviewed' : x.mood && on('mood') ? MOOD[x.mood] + (ph ? ` · ${ph} photo${ph > 1 ? 's' : ''}` : '') : x.note ? 'diary written' : 'not yet',
      time: (() => { const nm = new Date().getHours() * 60 + new Date().getMinutes(), nx = d === today() && scheduleItems(d).find(i => i.from > nm && !i.task?.done); return nx ? 'next ' + clockOf(nx.from) : !on('time') ? `${scheduleItems(d).length} scheduled` : tt.free ? fmtT(tt.free) + ' free' : 'day is full'; })() };
    const tv = state.taskView === 'board' ? 'board' : 'list';
    return `
    ${datebar(nice(d, LONG), `${rel(d)}${x.review.done ? ' · reviewed' : ''}`, 'shift', true)}
    ${d !== today() ? `<a class="link center" href="#today">Jump to today</a>` : ''}
    ${todays.length ? `<div class="banner">${todays.map(e => `<span><span class="dot e-${e.type}"></span>${esc(e.title)} <span class="muted">${EVT[e.type]}</span></span>`).join('')}</div>` : ''}

    <div class="ttabs" role="group" aria-label="Parts of the day">${tabs.map(([k, label]) =>
      `<button type="button" class="${k === tab ? 'on' : ''}" aria-pressed="${k === tab}" data-act="ttab" data-v="${k}"><b>${label}</b><span>${sub[k]}</span></button>`).join('')}</div>

    ${tab === 'tasks' ? `<div class="seg tview" role="group" aria-label="Show tasks as">${[['list', 'List'], ['board', 'Board']].map(([k, l]) =>
      `<button type="button" class="${k === tv ? 'on' : ''}" data-act="taskView" data-v="${k}" aria-pressed="${k === tv}">${l}</button>`).join('')}</div>` : ''}
    ${tab === 'tasks' && tv === 'board' ? boardHtml(d, true) : ''}
    <section class="card"${hid('tasks')}>
      ${tv === 'board' ? '' : `<div class="card-head"><div><h2>Tasks</h2>${c.length ? `<span class="muted meta-k">${c.filter(t => t.done).length} of ${c.length} done${sumMins(c) ? ` · ${fmtT(sumMins(c.filter(t => t.done)))} of ${fmtT(sumMins(c))}` : ''}</span>` : ''}</div>${c.length ? ring(p) : ''}</div>
      ${x.tasks.length ? `<ul class="tasks">${(x.tasks).map(t => taskItem(d, t)).join('')}</ul>` : emptyState('tasks', 'A clean page.', 'Add the first thing you’ll do. Give it a time and Daylog pings you when it’s due.')}`}
      ${(() => {
        const prev = add(d, -1), left = carryable(prev);
        return left.length ? `<button class="pullbar" data-act="pullPrev" data-d="${d}">${REP_ICO}<span>Bring over <b>${left.length} unfinished task${left.length === 1 ? '' : 's'}</b> from ${diff(prev, today()) === -1 ? 'yesterday' : nice(prev)}</span></button>` : '';
      })()}
      ${addTaskForm(d, 'Add a task…')}
    </section>
    ${tab === 'tasks' ? quickSpend(d) : ''}

    ${tab === 'health' && !logged && !x.steps && !x.weight ? emptyState('health', 'Nothing logged yet.', 'Sleep, water and steps, as the day goes.').replace('class="empty"', `class="empty h-empty" data-d="${d}"`) : ''}
    <section class="card hcard"${hid('health', 'sleep')}>
      <div class="card-head"><div><h2>Sleep</h2><span class="muted">The night before ${diff(d, today()) === 0 ? 'today' : nice(d)}</span></div><b class="sleep-sum" id="sleep-sum">${sleepText(x)}</b></div>
      <div class="two">
        <label class="field"><span>Went to bed</span><input type="time" data-in="bed" data-d="${d}" value="${x.sleep.bed}"></label>
        <label class="field"><span>Woke up</span><input type="time" data-in="wake" data-d="${d}" value="${x.sleep.wake}"></label>
      </div>
    </section>

    ${tab === 'time' ? scheduleCard(d) + (on('time') ? timeCard(d, x, true) : '') : ''}

    <section class="card hcard"${hid('health', 'steps')}>
      ${(() => { const n = stepsOf(d), g = db.settings.stepGoal, ph = Number(stepsLog[d]) || 0; return `<div class="card-head"><div><h2>Steps</h2><span class="muted">of ${g.toLocaleString('en-IN')}${ph ? ` · ${ph.toLocaleString('en-IN')} from your phone` : ''}</span></div><b class="hval" id="steps-sum">${n.toLocaleString('en-IN')}</b></div>
        <div class="hfoot"><div class="bbar steps-bar"><i style="width:${Math.min(100, n / g * 100)}%"></i></div>
        <label class="mins"><input type="number" min="0" max="200000" step="100" value="${x.steps || ''}" placeholder="${ph || 0}" data-in="steps" data-d="${d}" aria-label="Steps"></label></div>`; })()}
    </section>
    <section class="card hcard"${hid('health', 'weight')}>
      <div class="card-head"><div><h2>Weight</h2><span class="muted">${(() => { const prev = Object.keys(db.days).filter(k => k < d && peek(k).weight).sort().pop(); return prev ? `Last: ${peek(prev).weight} kg on ${nice(prev)}` : 'Log it in the morning for a fair trend'; })()}</span></div><b class="hval" id="weight-sum">${weightVal(x)}</b></div>
      <div class="hfoot"><span class="kicker">Today</span><label class="mins"><input type="number" min="20" max="300" step="0.1" value="${x.weight || ''}" data-in="weight" data-d="${d}" aria-label="Weight in kg"> kg</label></div>
    </section>
    <section class="card hcard"${hid('health', 'water')}>
      <div class="card-head"><div><h2>Water</h2><span class="muted">${x.water} of ${s.waterGoal} glasses · ${litres(x.water)} L of ${litres(s.waterGoal)} L</span></div><b class="hval">${x.water}<small>/${s.waterGoal}</small></b></div>
      <div class="hfoot water"><div class="drops">${drops}</div>
        <div class="stepper"><button class="icon" data-act="waterAdd" data-d="${d}" data-n="-1" aria-label="One less glass">−</button><button class="icon solid" data-act="waterAdd" data-d="${d}" data-n="1" aria-label="One more glass">+</button></div></div>
    </section>

    <section class="card"${hid('health', 'cardio')}>
      <div class="card-head"><div><h2>Cardio</h2><span class="muted">${[owed ? `Trainer owes you ${owed} session${owed > 1 ? 's' : ''}` : '', holidayLine(d.slice(0, 7)) + ' this month'].filter(Boolean).join(' · ')}</span></div>
        <label class="mins"><input type="number" min="0" max="300" value="${x.cardio.mins}" data-in="mins" data-d="${d}" aria-label="Minutes"> min</label></div>
      ${seg('cardio', d, CARDIO, x.cardio.status)}
      ${x.cardio.status === 'done' && (owed || x.cardio.makeup) ? `<label class="checkline"><input type="checkbox" data-act="makeup" data-d="${d}" ${x.cardio.makeup ? 'checked' : ''}> This was a make-up for a session the trainer missed</label>` : ''}
    </section>

    <section class="card"${hid('health', 'diet')}>
      <div class="card-head"><div><h2>Diet</h2><span class="muted">What you actually ate</span></div></div>
      <div class="meals">${Object.entries(MEALS).map(([k, v]) => { const mp = mealPhotos(d, k); return `<div class="meal">
        <label><span>${v}</span>
        <textarea rows="1" data-in="meal" data-d="${d}" data-k="${k}" placeholder="${esc(planFor(d, k) ? 'Plan: ' + planFor(d, k) : k === 'n' ? 'Night mess, maggi, milk…' : 'What did you eat?')}">${esc(x.meals[k])}</textarea></label>
        <div class="mphotos">${mp.map(p => `<span class="ph"><button class="ph-open" data-act="photoOpen" aria-label="Open ${v} photo"><img src="${esc(p.img)}" alt=""></button><button class="ph-x" data-act="photoDel" data-k="${p.k}" aria-label="Remove ${v} photo">×</button></span>`).join('')}
          ${mp.length < MAX_MEAL_PHOTOS ? `<label class="ph add" title="Add a photo of your ${v.toLowerCase()}"><input type="file" accept="image/*" multiple data-mphoto data-d="${d}" data-k="${k}" hidden>${CAM_ICO}<span>${mp.length ? 'More' : 'Photo'}</span></label>` : ''}</div>
      </div>`; }).join('')}</div>
      ${seg('dietOk', d, DIET, x.dietOk)}
      ${checkRule() ? `<div class="sugar-row"><span>${esc(checkRule())} today?</span>${seg('sugar', d, SUGAR, x.nosugar)}</div>` : ''}
    </section>

    <section class="card diary"${hid('reflect')}>
      <div class="card-head"><div><span class="kicker">${nice(d, { weekday: 'short', day: 'numeric', month: 'short' })}</span><h2>Dear diary</h2><span class="muted">How the day went, in your own words</span></div>${x.note ? '' : illus('diary')}</div>
      <div class="moods" role="group" aria-label="How did you feel today?"${on('mood') ? '' : ' hidden'}>${Object.entries(MOOD).map(([k, v]) =>
        `<button type="button" class="mood-b m-${k} ${x.mood === +k ? 'on' : ''}" data-act="mood" data-d="${d}" data-v="${k}" aria-pressed="${x.mood === +k}"><i></i>${v}</button>`).join('')}</div>
      <textarea class="diary-in" rows="6" data-in="note" data-d="${d}" placeholder="What happened, who you met, how you felt, what you decided…">${esc(x.note)}</textarea>
      ${!on('photos') ? '' : (() => { const ph = diaryPhotos(d); return `<div class="photos edit">${ph.map(p => `<span class="ph"><button class="ph-open" data-act="photoOpen" aria-label="Open photo"><img src="${esc(p.img)}" alt=""></button><button class="ph-x" data-act="photoDel" data-k="${p.k}" aria-label="Remove photo">×</button></span>`).join('')}
        ${ph.length < MAX_PHOTOS ? `<label class="ph add"><input type="file" accept="image/*" multiple data-photo data-d="${d}" hidden><span class="plus">+</span><span>Add photo${ph.length ? '' : 's'}</span></label>` : ''}</div>
        <p class="muted small">${ph.length} of ${MAX_PHOTOS} photos</p>`; })()}
    </section>

    <section class="card private"${hid('reflect')}>
      <div class="card-head"><div><span class="kicker kick-lock">${LOCK_ICO} Only you</span><h2>Private note</h2><span class="muted">Family never sees this.</span></div></div>
      <textarea rows="2" data-in="priv" data-d="${d}" placeholder="Anything just for you…">${esc(db.priv[d] || '')}</textarea>
    </section>

    <details class="card cover-edit" data-keep="cover"${state.coverOpen ? ' open' : ''}${hid('reflect')}>
      <summary><span><b>Cover photo and headline</b><span class="muted">What family sees first</span></span></summary>
      <div class="post-edit">
        <div class="pe-thumb">
          <span class="pe-lbl">Cover photo</span>
          <label class="thumb-pick">${thumb(d, x)}<span class="pick-cta">${thumbs[d] ? 'Change photo' : 'Add photo'}</span>
            <input type="file" accept="image/*" data-thumb data-d="${d}" hidden></label>
          ${thumbs[d] ? `<button class="link" data-act="thumbDel" data-d="${d}">Remove cover photo</button>` : ''}
        </div>
        <div class="pe-fields">
          <label class="field"><span>Headline</span><input data-in="title" data-d="${d}" value="${esc(x.title)}" maxlength="100" placeholder="${esc(nice(d, LONG))}" autocomplete="off"></label>
          <label class="field"><span>One-line summary</span><textarea rows="2" data-in="desc" data-d="${d}" placeholder="The day in a sentence…">${esc(x.desc)}</textarea></label>
        </div>
      </div>
    </details>

    ${tab === 'reflect' ? reviewSteps(d) : ''}

    ${tab === 'tasks' ? remindersCard(d) : ''}
    ${tab === 'tasks' ? (() => { const dl = deadlineItems(), n0 = dl[0]; return n0 ? `<a class="card weeklink" href="#plan/calendar"><span class="wl-ico" aria-hidden="true">${ico('calendar')}</span>
      <span><b>${dl.length} deadline${dl.length > 1 ? 's' : ''} ahead</b><span class="muted">Next: ${esc(n0.title)} · ${rel(n0.date).toLowerCase()}</span></span><span class="wl-go" aria-hidden="true">›</span></a>` : ''; })() : ''}

    <div class="row end"><a class="btn ghost big" href="#day/${d}">See how the day looks</a>${tab === 'reflect' ? ''
      : `<button class="btn accent big" data-act="ttab" data-v="reflect" data-top="1">${x.review.done ? 'Edit night review' : 'Close the day'} →</button>`}</div>`;
  }

  // The night review, as the second half of Today → Reflect (#review lands here).
  function reviewSteps(d) {
    const x = peek(d), tm = add(d, 1), y = peek(tm), s = db.settings;
    const c = counted(x), done = c.filter(t => t.done), pending = x.tasks.filter(t => !t.done);
    const undecided = pending.filter(t => !t.moved && !t.dropped).length;
    return `
    <h2 class="rv-h">Night review</h2>

    <section class="card">
      <div class="card-head"><div><h2><span class="rv-n" aria-hidden="true">1</span><span class="sr-only">Step 1: </span>How today went</h2><span class="muted">${c.length ? `${done.length} of ${c.length} tasks done${sumMins(c) ? ` · ${fmtDur(sumMins(done))} of ${fmtDur(sumMins(c))} planned` : ''}` : 'No tasks were planned today.'}</span></div>${ring(pct(x))}</div>
      <div class="facts">
        ${on('sleep') ? `<span><b>${sleepMins(x) ? fmtHM(sleepMins(x)) : 'Not logged'}</b> sleep</span>` : ''}
        ${on('water') ? `<span><b>${x.water}/${s.waterGoal}</b> water</span>` : ''}
        ${on('cardio') ? `<span><b>${x.cardio.status ? CARDIO[x.cardio.status] : 'Not logged'}</b> cardio</span>` : ''}
        ${on('diet') ? `<span><b>${x.dietOk ? DIET[x.dietOk] : 'Not logged'}</b> diet</span>` : ''}
      </div>
      ${done.length ? `<ul class="tasks">${(done).map(t => taskItem(d, t, true)).join('')}</ul>` : ''}
    </section>

    <section class="card">
      <div class="card-head"><div><h2><span class="rv-n" aria-hidden="true">2</span><span class="sr-only">Step 2: </span>What's left</h2><span class="muted">${pending.length ? (undecided ? `${undecided} to decide — move or drop` : 'All decided') : 'Nothing pending'}</span></div></div>
      ${pending.length ? `<ul class="tasks">${(pending).map(t => taskItem(d, t, true)).join('')}</ul>` : c.length ? '<p class="empty">Clean slate. Everything you planned got done.</p>' : ''}
    </section>

    <section class="card">
      <div class="card-head"><div><h2><span class="rv-n" aria-hidden="true">3</span><span class="sr-only">Step 3: </span>Plan tomorrow</h2><span class="muted">${nice(tm)} · ${y.tasks.length} task${y.tasks.length === 1 ? '' : 's'}${sumMins(y.tasks) ? ` · ${fmtDur(sumMins(y.tasks))} planned` : ''}</span></div></div>
      ${eventsOn(tm).length ? `<div class="banner inset">${eventsOn(tm).map(e => `<span><span class="dot e-${e.type}"></span>${esc(e.title)}</span>`).join('')}</div>` : ''}
      ${y.tasks.length ? `<p class="muted small star-hint">Star the 3 that matter most. They'll be waiting on Focus.</p><ul class="tasks">${(y.tasks).map(t => taskItem(tm, t, false, true)).join('')}</ul>` : ''}
      ${addTaskForm(tm, 'Task for tomorrow…')}
    </section>

    <section class="card">
      <div class="card-head"><div><h2><span class="rv-n" aria-hidden="true">4</span><span class="sr-only">Step 4: </span>Reflect</h2></div></div>
      <label class="field"><span>What went well</span><textarea rows="2" data-in="well" data-d="${d}">${esc(x.review.well)}</textarea></label>
      <label class="field"><span>What to fix tomorrow</span><textarea rows="2" data-in="fix" data-d="${d}">${esc(x.review.fix)}</textarea></label>
      <label class="field"><span>One thing I'm grateful for</span><input type="text" data-in="grateful" data-d="${d}" value="${esc(x.review.grateful)}" maxlength="500" placeholder="A good talk with mom"></label>
      <div class="field"><span>Rate the day</span><div class="stars">${[1, 2, 3, 4, 5].map(n =>
        `<button class="${n <= x.review.rating ? 'on' : ''}" data-act="rate" data-d="${d}" data-n="${n}" aria-label="${n} of 5">★</button>`).join('')}</div></div>
    </section>

    <button class="btn accent big" data-act="finish" data-d="${d}">${x.review.done ? 'Update night review' : 'Finish night review'}</button>
    ${x.review.done ? `<div class="closed">${FLEURON}<p>The day is closed.</p></div>` : ''}
    ${famShared() ? '<p class="muted small rv-note">Your family can see this day as you log it. Private notes stay private.</p>' : ''}`;
  }
  // Someone has accepted an invite and can read your days.
  const famShared = () => !!fam.mine?.some(r => r.viewer_id);

  // What sits inside a calendar day: big markers on a phone, labelled pills on a wider screen. Two at most, then "+N".
  const calMarks = list => !list.length ? '<span class="marks"></span>' : `<span class="marks">${list.slice(0, 2).map(m =>
    `<span class="mk"><i class="dot ${m.cls}"></i><em>${esc(m.label)}</em></span>`).join('')}${list.length > 2 ? `<span class="mk more">+${list.length - 2}</span>` : ''}</span>`;

  function viewCalendar() {
    const [yy, mm] = state.month.split('-').map(Number);
    const first = new Date(yy, mm - 1, 1), offset = (first.getDay() + 6) % 7, n = new Date(yy, mm, 0).getDate();
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<span class="cell blank"></span>');
    for (let i = 1; i <= n; i++) {
      const d = `${yy}-${pad(mm)}-${pad(i)}`, x = peek(d), ev = eventsOn(d), p = pct(x);
      const off = ev.some(e => e.type === 'holiday' || e.type === 'home'), due = dueHere(d), jb = jobsOn(d);
      cells.push(`<button class="cell ${d === today() ? 'is-today' : ''} ${d === state.sel ? 'is-sel' : ''} ${off ? 'is-off' : ''}" data-act="calSel" data-d="${d}" aria-label="${nice(d)}${ev.length || due.length || jb.length ? ', ' + esc([...ev.map(e => e.title), ...due.map(x => 'due: ' + x.t.text), ...jb.map(stepName)].join(', ')) : ''}">
        <span class="num">${i}${x.mood ? `<i class="mdot m-${x.mood}" title="Mood: ${MOOD[x.mood]}"></i>` : ''}</span>
        ${calMarks([
          ...ev.map(e => ({ cls: 'e-' + e.type, label: e.title })),
          ...jb.map(a => ({ cls: 'e-job', label: stepName(a) })),
          ...(due.length ? [{ cls: 'e-task', label: due.length === 1 ? due[0].t.text : `${due.length} tasks due` }] : []),
          ...(x.cardio.status === 'trainer' && on('cardio') ? [{ cls: 'e-trainer', label: 'Trainer missed' }] : []),
        ])}
        ${p != null ? `<span class="bar"><i class="${p >= .8 ? 'hi' : p >= .5 ? 'mid' : 'lo'}" style="width:${Math.max(8, p * 100)}%"></i></span>` : ''}</button>`);
    }
    // close the last week with blank paper, so the ruled grid ends square
    while (cells.length % 7) cells.push('<span class="cell blank"></span>');
    const d = state.sel, x = peek(d), ev = eventsOn(d), c = counted(x), up = agenda(true), dueSel = dueHere(d), jobSel = jobsOn(d);
    const ym = state.month, here = ym === today().slice(0, 7);
    return `
    ${datebar(first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }), `Plan · ${here ? 'This month' : ym < today().slice(0, 7) ? 'Looking back' : 'Looking ahead'}`, 'calMove', true)}
    ${TABS}
    <section class="card pad-s cal">
      <div class="grid head">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(w => `<span>${w}</span>`).join('')}</div>
      <div class="grid">${cells.join('')}</div>
      <div class="legend">${Object.entries(EVT).map(([k, v]) => `<span><span class="dot e-${k}"></span>${v}</span>`).join('')}<span><span class="dot e-job"></span>Placement</span><span><span class="dot e-task"></span>Task due</span>${on('cardio') ? '<span><span class="dot e-trainer"></span>Trainer missed</span>' : ''}${on('mood') ? `<span class="mood-scale">Mood ${Object.entries(MOOD).map(([k, v]) => `<i class="mdot m-${k}" title="${v}"></i>`).join('')} rough → great</span>` : ''}</div>
    </section>

    <section class="card">
      <div class="card-head"><div><h2>${nice(d, LONG)}</h2>
        <span class="muted">${rel(d)}${c.length ? ` · ${c.filter(t => t.done).length}/${c.length} tasks` : ''}${x.cardio.status ? ` · cardio: ${CARDIO[x.cardio.status].toLowerCase()}` : ''}</span></div>
        <span class="row"><a class="link" href="#day/${d}">Open</a><a class="link" href="#today/${d}">Edit</a></span></div>
      ${ev.length || dueSel.length || jobSel.length ? `<ul class="events">${ev.map(e => eventRow(e, true)).join('')}${jobSel.map(jobRow).join('')}${dueSel.map(dueRow).join('')}</ul>` : ''}
      <form class="evform" data-form="addEvent" data-d="${d}">
        <input name="title" placeholder="Add a date — eval, deadline, holiday…" maxlength="80" required autocomplete="off" aria-label="Event title">
        <select name="type" aria-label="Type">${Object.entries(EVT).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <label class="until">until <input type="date" name="end" min="${d}" aria-label="End date (optional)"></label>
        <button class="btn">Add</button>
      </form>
    </section>

    <section class="card">
      <div class="card-head"><div><h2>Coming up</h2><span class="muted">${up.length ? `${up.length} date${up.length > 1 ? 's' : ''} and deadline${up.length > 1 ? 's' : ''} ahead` : 'Nothing ahead yet'}</span></div></div>
      ${up.length ? `<ul class="events">${up.map(r => r.html).join('')}</ul>` : '<p class="muted">Add evals, placement deadlines and holidays above, or give a task a due date. Holidays tint the calendar so you can see when to go home or clear backlog.</p>'}
    </section>`;
  }

  // ---------- cardio by month ----------
  const ymShift = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };
  const ymLabel = (ym, opt) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', opt || { month: 'long', year: 'numeric' }); };
  function cardioMonth(ym) {
    const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate(), out = { done: 0, trainer: 0, skipped: 0, rest: 0, days: [] };
    for (let i = 1; i <= n; i++) {
      const d = `${ym}-${pad(i)}`, st = db.days[d] ? peek(d).cardio.status : '';
      if (st) out[st]++;
      out.days.push({ d, st });
    }
    return out;
  }
  const holidayLine = ym => {
    const allow = db.settings.restAllowance, used = cardioMonth(ym).rest;
    return allow ? `${used} of ${allow} holidays used` : `${used} holiday${used === 1 ? '' : 's'}`;
  };

  function cardioCard() {
    const ym = state.cmonth, now = today().slice(0, 7), cm = cardioMonth(ym), allow = db.settings.restAllowance, cs = cardioStats();
    const [y, m] = ym.split('-').map(Number), offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const over = Math.max(0, cm.rest - allow), left = Math.max(0, allow - cm.rest);
    const boxes = Array.from({ length: Math.max(allow, cm.rest) }, (_, i) =>
      `<span class="hbox ${i < cm.rest ? (i < allow ? 'used' : 'over') : ''}"></span>`).join('');
    const cells = '<span class="mday blank"></span>'.repeat(offset) + cm.days.map(({ d, st }) => {
      const what = `${nice(d)}: ${st ? CARDIO[st] : 'not logged'}`;
      return `<a class="mday ${st ? 's-' + st : ''} ${d === today() ? 'is-today' : ''} ${d > today() ? 'future' : ''}" href="#today/${d}" title="${what}" aria-label="${what}">${+d.slice(8)}</a>`;
    }).join('');
    return `<section class="card cardio-month">
      <div class="card-head"><div><h2>Cardio by month</h2><span class="muted">${cs.owed ? `Trainer owes you ${cs.owed} session${cs.owed > 1 ? 's' : ''} overall` : 'Trainer has nothing pending with you'}</span></div>
        <div class="mnav"><button class="icon" data-act="cMove" data-n="-1" aria-label="Previous month">‹</button><button class="icon" data-act="cMove" data-n="1" aria-label="Next month" ${ym >= now ? 'disabled' : ''}>›</button></div></div>
      <h3 class="mtitle">${ymLabel(ym)}</h3>
      <div class="ctiles">
        <div class="ctile k-trainer"><b>${cm.trainer}</b><span>trainer missed</span></div>
        <div class="ctile k-rest ${over ? 'is-over' : ''}"><b>${cm.rest}${allow ? `<small>/${allow}</small>` : ''}</b><span>holidays taken</span></div>
        <div class="ctile k-done"><b>${cm.done}</b><span>sessions done</span></div>
        <div class="ctile k-skipped"><b>${cm.skipped}</b><span>I skipped</span></div>
      </div>
      ${allow || cm.rest ? `<div class="hmeter"><span class="hboxes" aria-hidden="true">${boxes}</span>
        <span class="muted">${over ? `<b class="bad">${over} over</b> your ${allow} holidays` : allow ? `${left} of ${allow} holidays left${ym === now ? ' this month' : ''}` : ''}</span></div>` : ''}
      <div class="mgrid head" aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(w => `<span>${w}</span>`).join('')}</div>
      <div class="mgrid">${cells}</div>
      <div class="legend"><span><i class="sq s-done"></i>Done</span><span><i class="sq s-trainer"></i>Trainer missed</span><span><i class="sq s-rest"></i>Holiday</span><span><i class="sq s-skipped"></i>I skipped</span><span><i class="sq"></i>Not logged</span></div>
    </section>`;
  }
  function cardioHistory() {
    const now = today().slice(0, 7), allow = db.settings.restAllowance;
    const data = Array.from({ length: 6 }, (_, i) => ymShift(now, -i)).map(ym => ({ ym, ...cardioMonth(ym) }));
    if (!data.some(x => x.trainer || x.rest || x.done)) return '';
    const max = Math.max(allow, ...data.map(x => Math.max(x.trainer, x.rest)), 1);
    const bar = (n, cls, mark) => `<span class="hcell"><span class="hbar">${mark ? `<em style="left:${allow / max * 100}%"></em>` : ''}<i class="${cls}" style="width:${n / max * 100}%"></i></span><b>${n}</b></span>`;
    return `<section class="card">
      <div class="card-head"><div><h2>Last 6 months</h2><span class="muted">Tap a month to open it above${allow ? ` · the tick marks your ${allow}-holiday limit` : ''}</span></div></div>
      <div class="hist">
        <div class="hrow hhead" aria-hidden="true"><span></span><span>Trainer missed</span><span>Holidays</span></div>
        ${data.map(x => `<button class="hrow ${x.ym === state.cmonth ? 'on' : ''}" data-act="cPick" data-v="${x.ym}" aria-label="${ymLabel(x.ym)}: trainer missed ${x.trainer}, holidays ${x.rest}">
          <span class="hmon">${ymLabel(x.ym, x.ym.slice(0, 4) === now.slice(0, 4) ? { month: 'short' } : { month: 'short', year: '2-digit' })}</span>
          ${bar(x.trainer, 's-trainer')}${bar(x.rest, x.rest > allow ? 's-over' : 's-rest', allow)}</button>`).join('')}
      </div></section>`;
  }

  // ---------- Stats: streak on top, one period for everything, four habit tiles, one trend chart, one insight ----------
  const STAT_PERIOD = { week: ['Week', 7], month: ['Month', 30] };
  const TREND = { tasks: 'Tasks', steps: 'Steps', sleep: 'Sleep', mood: 'Mood', water: 'Water', weight: 'Weight' };
  const lastN = (n, endAt = today()) => Array.from({ length: n }, (_, i) => add(endAt, i - n + 1));
  const avgOf = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

  // One number per habit over a list of days (null = nothing logged), and how to show it and its change.
  const HABITS = {
    tasks: { label: 'Tasks done', ok: () => true, val: ds => { const v = avgOf(ds.map(d => pct(peek(d))).filter(p => p != null)); return v == null ? null : Math.round(v * 100); },
      show: v => v + '%', delta: d => `${Math.abs(d)}%` },
    sleep: { label: 'Sleep', ok: () => on('sleep'), val: ds => { const v = avgOf(ds.map(d => sleepMins(peek(d))).filter(Boolean)); return v == null ? null : Math.round(v); },
      show: v => fmtHM(v), delta: d => (Math.abs(d) < 60 ? `${Math.round(Math.abs(d))}m` : fmtHM(Math.round(Math.abs(d)))) },
    sugar: { label: 'No sugar', ok: () => !!checkRule(), val: ds => { const n = ds.filter(d => peek(d).nosugar === 'yes').length; return ds.some(d => peek(d).nosugar) ? n : null; },
      show: (v, n) => `${v} of ${n}`, delta: d => `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'}` },
    cardio: { label: 'Cardio', ok: () => on('cardio'), val: ds => { const n = ds.filter(d => peek(d).cardio.status === 'done').length; return ds.some(d => peek(d).cardio.status) ? n : null; },
      show: v => `${v} session${v === 1 ? '' : 's'}`, delta: d => `${Math.abs(d)}` },
    steps: { label: 'Steps', ok: () => on('steps'), val: ds => { const v = avgOf(ds.map(stepsOf).filter(Boolean)); return v == null ? null : Math.round(v); },
      show: v => fmtSteps(v) + ' a day', delta: d => fmtSteps(Math.round(Math.abs(d))) },
    focus: { label: 'Focus time', ok: () => true, val: ds => { const m = ds.reduce((a, d) => a + peek(d).tasks.reduce((b, t) => b + (t.spent || 0), 0), 0); return m || null; },
      show: v => fmtHM(v), delta: d => (Math.abs(d) < 60 ? `${Math.round(Math.abs(d))}m` : fmtHM(Math.round(Math.abs(d)))) },
    water: { label: 'Water', ok: () => on('water'), val: ds => { const v = avgOf(ds.map(d => peek(d).water).filter(Boolean)); return v == null ? null : Math.round(v * 10) / 10; },
      show: v => `${v} glasses`, delta: d => `${Math.round(Math.abs(d) * 10) / 10}` },
    mood: { label: 'Mood', ok: () => on('mood'), val: ds => { const v = avgOf(ds.map(d => peek(d).mood).filter(Boolean)); return v == null ? null : Math.round(v * 10) / 10; },
      show: v => MOOD[Math.round(v)] || '–', delta: d => `${Math.round(Math.abs(d) * 10) / 10}` },
  };

  function habitTiles(n) {
    const now = lastN(n), before = lastN(n, add(today(), -n));
    const picks = ['tasks', 'steps', 'sleep', 'sugar', 'cardio', 'focus', 'water', 'mood'].filter(k => HABITS[k].ok()).slice(0, 6);
    return `<div class="stiles n${picks.length}">${picks.map(k => {
      const h = HABITS[k], v = h.val(now), p = h.val(before), d = v != null && p != null ? Math.round((v - p) * 10) / 10 : null;
      const ch = d == null ? '<span class="sd">no data before</span>' : d === 0 ? '<span class="sd">same</span>'
        : `<span class="${d > 0 ? 'up' : 'dn'}"><span aria-hidden="true">${d > 0 ? '▲' : '▼'}</span><span class="sr-only">${d > 0 ? 'up' : 'down'}</span> ${h.delta(d)}</span>`;
      return `<div class="stile"><span class="sl">${h.label}</span><b>${v == null ? '–' : h.show(v, n)}</b>${v == null ? '<span class="sd">nothing logged</span>' : ch}</div>`;
    }).join('')}</div>`;
  }

  function trendCard(n) {
    const keys = Object.keys(TREND).filter(k => k === 'tasks' || on(k));
    const m = keys.includes(state.tm) ? state.tm : 'tasks', days = lastN(n === 7 ? 14 : 30);
    const val = d => { const x = peek(d); return m === 'tasks' ? (pct(x) == null ? null : pct(x) * 100) : m === 'sleep' ? (sleepMins(x) || null) : m === 'mood' ? (x.mood || null)
      : m === 'steps' ? (stepsOf(d) || null) : m === 'weight' ? (x.weight || null) : (x.water || null); };
    const wts = days.map(d => peek(d).weight).filter(Boolean), wMin = wts.length ? Math.min(...wts) - 1 : 0;
    const top = m === 'tasks' ? 100 : m === 'sleep' ? 600 : m === 'mood' ? 5 : m === 'steps' ? Math.max(db.settings.stepGoal, ...days.map(stepsOf))
      : m === 'weight' ? Math.max(...wts, 1) - wMin : Math.max(db.settings.waterGoal, ...days.map(d => peek(d).water || 0));
    const label = (d, v) => v == null ? 'nothing logged' : m === 'tasks' ? Math.round(v) + '% done' : m === 'sleep' ? fmtHM(v) + ' sleep' : m === 'mood' ? MOOD[v]
      : m === 'steps' ? v.toLocaleString('en-IN') + ' steps' : m === 'weight' ? v + ' kg' : v + ' glasses';
    const vs = days.map(val), got = vs.filter(v => v != null);
    const avg = avgOf(got), avgText = avg == null ? 'nothing logged yet' : m === 'weight' ? `${got[0]} → ${got[got.length - 1]} kg` : 'average ' + (m === 'tasks' ? Math.round(avg) + '%' : m === 'sleep' ? fmtHM(Math.round(avg)) : m === 'mood' ? (MOOD[Math.round(avg)] || '')
      : m === 'steps' ? Math.round(avg).toLocaleString('en-IN') + ' steps' : Math.round(avg * 10) / 10 + ' glasses');
    return `<section class="card trend">
      <div class="card-head"><div><h2>Trend</h2><span class="muted">Last ${days.length} days · ${avgText}</span></div></div>
      <div class="tchips" role="group" aria-label="What to show">${keys.map(k => `<button type="button" class="${k === m ? 'on' : ''}" data-act="trendPick" data-v="${k}" aria-pressed="${k === m}">${TREND[k]}</button>`).join('')}</div>
      <div class="tbars${days.length > 14 ? ' many' : ''}">${days.map((d, i) => { const v = vs[i];
        return `<a href="#day/${d}" title="${nice(d)}: ${label(d, v)}" aria-label="${nice(d)}: ${label(d, v)}"><i class="${v == null ? 'none' : d === today() ? 'now' : ''}" style="height:${v == null ? 3 : Math.max(6, Math.min(100, (m === 'weight' ? v - wMin : v) / top * 100))}%"></i><span class="${d === today() ? 'now' : ''}">${days.length > 14 && i % 5 !== 4 && d !== today() ? '' : parse(d).getDate()}</span></a>`; }).join('')}</div>
    </section>`;
  }

  // One plain sentence from your own data (no AI): the strongest pattern found, or nothing until there is enough.
  function insight() {
    const ds = lastN(60).filter(d => db.days[d]).map(d => ({ d, x: peek(d), wd: wdOf(d) })), out = [];
    const split = (yes, f) => { const a = ds.filter(o => yes(o)).map(f).filter(v => v != null && v !== 0), b = ds.filter(o => !yes(o)).map(f).filter(v => v != null && v !== 0); return a.length >= 3 && b.length >= 3 ? [avgOf(a), avgOf(b)] : null; };
    if (on('sleep') && on('cardio')) { const r = split(o => o.x.cardio.status === 'done', o => sleepMins(o.x)); if (r && Math.abs(r[0] - r[1]) >= 20) out.push([Math.abs(r[0] - r[1]) / 60, `You sleep ${fmtHM(Math.round(Math.abs(r[0] - r[1])))} ${r[0] > r[1] ? 'more' : 'less'} on days you do cardio.`]); }
    if (on('steps') && on('sleep')) { const r = split(o => stepsOf(o.d) >= db.settings.stepGoal, o => sleepMins(o.x)); if (r && Math.abs(r[0] - r[1]) >= 20) out.push([Math.abs(r[0] - r[1]) / 60, `You sleep ${fmtHM(Math.round(Math.abs(r[0] - r[1])))} ${r[0] > r[1] ? 'more' : 'less'} on days you hit your step goal.`]); }
    if (on('mood') && on('sleep')) { const r = split(o => sleepMins(o.x) >= 420, o => o.x.mood); if (r && Math.abs(r[0] - r[1]) >= 0.5) out.push([Math.abs(r[0] - r[1]), `Your mood is ${r[0] > r[1] ? 'better' : 'lower'} on days you sleep 7 hours or more.`]); }
    if (checkRule()) { const r = split(o => o.wd === 0 || o.wd === 6, o => (o.x.nosugar ? (o.x.nosugar === 'yes' ? 1 : -1) : null)); if (r && Math.abs(r[0] - r[1]) >= 0.4) out.push([Math.abs(r[0] - r[1]), `You stay off sugar ${r[0] > r[1] ? 'more' : 'less'} on weekends than on weekdays.`]); }
    const byWd = Array.from({ length: 7 }, (_, w) => ds.filter(o => o.wd === w).map(o => pct(o.x)).filter(p => p != null));
    const ranked = byWd.map((a, w) => [w, a.length >= 2 ? avgOf(a) : null]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
    if (ranked.length >= 4 && ranked[0][1] - ranked[ranked.length - 1][1] >= 0.25) out.push([ranked[0][1] - ranked[ranked.length - 1][1], `${WEEKDAY[ranked[0][0]]} is your best day for tasks; ${WEEKDAY[ranked[ranked.length - 1][0]]} is the hardest.`]);
    out.sort((a, b) => b[0] - a[0]);
    const text = out[0]?.[1] || 'Keep logging. A pattern from your own days shows up here after a couple of weeks.';
    return `<section class="card insight"><span class="ins-ico" aria-hidden="true"></span><p><span class="ins-t">${esc(text)}</span>${sync.on ? ` <a class="link" href="#ask">Ask ${esc(her())}</a>` : ''}</p></section>`;
  }

  function viewStats() {
    const per = STAT_PERIOD[state.sp] ? state.sp : 'week', n = STAT_PERIOD[per][1];
    const more = [on('time') ? avgTimeCard(lastN(7)) : '', on('mood') ? moodCard(lastN(14)) : '', on('sleep') ? sleepCard(lastN(14)) : '', on('cardio') ? cardioCard() + cardioHistory() : ''].join('');
    const fresh = Object.keys(db.days).filter(d => didSomething(peek(d))).length < 3;
    return `
    ${mast(`Insights · ${issueLine(today())}`, 'Stats', '', `<div class="seg pseg" role="group" aria-label="Period">${Object.entries(STAT_PERIOD).map(([k, [l]]) => `<button type="button" class="${k === per ? 'on' : ''}" data-act="statPeriod" data-v="${k}" aria-pressed="${k === per}">${l}</button>`).join('')}</div>`, 'stats-top')}
    ${TABS}
    ${fresh ? emptyState('insights', 'Give it a few days.', 'Log a few days and your streak, trends and patterns grow in here.') : ''}
    ${heatmapCard()}
    <p class="stats-cap">Last ${n} days, compared with the ${n} before</p>
    ${habitTiles(n)}
    ${trendCard(n)}
    ${insight()}
    <details class="stats-more"${state.smore ? ' open' : ''}><summary>More: time chart, mood, sleep, cardio${on('cardio') ? ' history' : ''}</summary>
      ${more || '<p class="empty">Nothing more to show yet.</p>'}
    </details>`;
  }

  function viewSettings() {
    const s = db.settings;
    // Someone who only reads gets just what matters to them.
    if (viewerMode()) return `
    ${mast('Your daybook', 'Settings', 'Saved on this device')}
    <section class="card">
      <div class="card-head"><div><h2>Appearance</h2><span class="muted">Saved on this device</span></div></div>
      ${seg('theme', '', { system: 'Match device', light: 'Light', dark: 'Dark' }, getTheme())}
    </section>
    ${syncCard()}
    <div class="row end"><a class="btn big" href="#family">Back to the days</a></div>`;
    const theme = `<section class="card">
      <div class="card-head"><div><h2>Appearance</h2><span class="muted">Saved on this device</span></div></div>
      ${seg('theme', '', { system: 'Match device', light: 'Light', dark: 'Dark' }, getTheme())}
    </section>`;
    // Small numbers that only matter while their switch is on sit right under that switch.
    const more = {
      water: `<div class="two">
        <label class="field"><span>Water goal (glasses)</span><input type="number" min="1" max="20" data-in="set" data-k="waterGoal" value="${s.waterGoal}"></label>
        <label class="field"><span>Glass size (ml)</span><input type="number" min="50" max="1000" step="50" data-in="set" data-k="glassMl" value="${s.glassMl}"></label></div>`,
      cardio: `<label class="field"><span>Cardio holidays allowed per month</span><input type="number" min="0" max="31" inputmode="numeric" data-in="set" data-k="restAllowance" value="${s.restAllowance}"></label>`,
      steps: `<label class="field"><span>Daily step goal</span><input type="number" min="1000" max="50000" step="500" data-in="set" data-k="stepGoal" value="${s.stepGoal}"></label>`,
    };
    const pushed = pushBlock();
    // Five groups, Profile open the first time. Which are open is remembered on this device.
    return `
    ${mast('Your daybook', 'Settings', sync.user ? 'Saved on this device and in your account' : 'Saved on this device')}
    <div class="sgroups">
    ${sgroup('profile', 'Your name and how Daylog looks', `<section class="card">
      <label class="field"><span>Your name</span><input data-in="set" data-k="name" value="${esc(s.name)}" maxlength="40" autocomplete="off"></label>
    </section>
    ${theme}`)}
    ${sgroup('reminders', 'Goal pings, phone reminders and nudges', `${focusCard()}
    ${appCard()}
    ${pushed ? `<section class="card">${pushed}</section>` : ''}
    <section class="card"><div class="card-head"><div><h2>Nudges</h2><span class="muted">Gentle reminders when they help: low steps by 6 pm, a deadline in 2 days, one line at 9 pm to save your streak or write in your diary, and a 10 pm reminder to log your steps. At most 8 a day, and none at night.</span></div>
      <button class="tog${s.nudges ? ' on' : ''}" role="switch" aria-checked="${s.nudges}" aria-label="Nudges" data-act="nudgeToggle"><i></i></button></div>
      ${s.nudges ? `<ul class="sws">${Object.entries(NUDGE).map(([k, [name, hint]]) => `<li><span><b>${name}</b><small>${hint}</small></span>
        <button class="tog${on(k) ? ' on' : ''}" role="switch" aria-checked="${on(k)}" aria-label="${name} nudge" data-act="nudgeKey" data-v="${k}"><i></i></button></li>`).join('')}</ul>` : ''}</section>
    ${inboxCard()}`)}
    ${sgroup('track', 'Switch parts of the day on or off', `<section class="card" id="track">
      <p class="muted">Switch off anything you don't log. It leaves Today and Insights; what you already logged is kept and comes back if you switch it on again.</p>
      <ul class="sws">${Object.entries(TRACK).map(([k, [name, hint]]) => `<li><span><b>${name}</b><small>${hint}</small></span>
        <button class="tog${on(k) ? ' on' : ''}" role="switch" aria-checked="${on(k)}" aria-label="${name}" data-act="track" data-v="${k}"><i></i></button>
        ${more[k] && on(k) ? `<div class="sw-more">${more[k]}</div>` : ''}</li>`).join('')}</ul>
    </section>
    ${routinesCard()}
    ${on('time') ? basicsCard() : ''}
    ${dietSettings()}`)}
    ${sgroup('account', 'Sign-in, sync and who follows your days', `${syncCard()}
    ${familyCard()}
    <section class="card">
      <div class="card-head"><div><h2>Follow link</h2><span class="muted">Family sees a Follow button on your days. It opens this link in a new tab.</span></div></div>
      <label class="field"><span>Your profile link</span><input type="url" inputmode="url" data-in="set" data-k="followUrl" value="${esc(s.followUrl)}" placeholder="Link for family to follow you" maxlength="300" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    </section>`)}
    ${sgroup('data', 'Backup, import and erase', `<section class="card">
      <div class="card-head"><div><h2>Your data</h2><span class="muted">${sync.user ? 'Saved in this browser and in your account.' : 'Stored only in this browser.'} A backup file is still worth exporting now and then.</span></div></div>
      <div class="row"><button class="btn" data-act="export">Export backup</button>
        <label class="btn ghost">Import backup<input type="file" accept="application/json,.json" data-file hidden></label></div>
      <div class="row erase"><button class="btn danger" data-act="reset">Erase everything</button></div>
    </section>`)}
    </div>`;
  }

  function routinesCard() {
    const list = db.routines;
    return `<section class="card" id="routines">
      <div class="card-head"><div><h2>Repeating tasks</h2><span class="muted">Added to your day automatically. Removing one here keeps the tasks already made.</span></div></div>
      ${list.length ? `<ul class="events">${list.map(r => `<li class="event"><span class="rep big">${REP_ICO}</span>
        <div class="e-main"><b>${esc(r.text)}</b><span class="muted">${CATS[r.cat]} · ${daysLabel(r.days)}${r.mins ? ' · ' + fmtDur(r.mins) : ''}</span></div>
        <button class="x" data-act="delRoutine" data-id="${r.id}" aria-label="Stop repeating ${esc(r.text)}" title="Stop repeating">×</button></li>`).join('')}</ul>` : ''}
      <form class="addrow" data-form="addRoutine">
        <input name="text" placeholder="e.g. DSA practice, Gym, Revise notes" maxlength="140" required autocomplete="off" aria-label="Repeating task">
        <select name="cat" aria-label="Category">${catOptions()}</select>${durInput(0)}
        <label class="duepick reppick">${REP_ICO}<select name="rep" aria-label="Repeat">${Object.entries(REPEAT).filter(([k]) => k).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <button class="btn">Add</button></form>
    </section>`;
  }

  // ---------- placements ----------
  const JFILTER = { active: ['Active', openApp], all: ['All', () => true], offer: ['Offers', a => a.status === 'offer'], rejected: ['Rejected', a => a.status === 'rejected'] };
  const LINK_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/></svg>';
  const jobOptions = cur => Object.entries(JOB).map(([k, v]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${v}</option>`).join('');
  function jobForm(a) {
    a = a || { status: 'todo' };
    return `<form class="jobform" data-form="saveJob" data-id="${a.id || ''}">
      <div class="jf-two">
        <label class="field"><span>Company</span><input name="company" value="${esc(a.company || '')}" maxlength="80" required autocomplete="off" placeholder="e.g. Infosys"></label>
        <label class="field"><span>Role</span><input name="role" value="${esc(a.role || '')}" maxlength="80" autocomplete="off" placeholder="e.g. SDE intern"></label>
      </div>
      <div class="jf-two">
        <label class="field"><span>Status</span><select name="status">${jobOptions(a.status)}</select></label>
        <label class="field"><span>Applied on</span><input type="date" name="applied" value="${a.applied || ''}"></label>
      </div>
      <div class="jf-two">
        <label class="field"><span>Next step</span><input name="next" value="${esc(a.next || '')}" maxlength="60" autocomplete="off" placeholder="e.g. OA, HR round, apply by"></label>
        <label class="field"><span>Next step date</span><input type="date" name="nextDate" value="${a.nextDate || ''}"></label>
      </div>
      <label class="field"><span>Job post link</span><input type="text" inputmode="url" name="link" value="${esc(a.link || '')}" maxlength="300" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="careers.company.com/…"></label>
      <label class="field"><span>Notes</span><textarea name="notes" rows="2" placeholder="Package, eligibility, contacts, what they asked…">${esc(a.notes || '')}</textarea></label>
      <div class="row end-btns">${a.id ? '<button type="button" class="btn ghost" data-act="jobCancel">Cancel</button>' : ''}<button class="btn">${a.id ? 'Save' : 'Add company'}</button></div>
    </form>`;
  }
  function jobCard(a) {
    if (state.jedit === a.id) return `<article class="job editing">${jobForm(a)}</article>`;
    const n = a.nextDate ? diff(a.nextDate, today()) : null, open = openApp(a);
    const when = n == null ? '' : n < 0 ? `${-n} day${n === -1 ? '' : 's'} ago` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
    let host = ''; try { host = a.link ? new URL(a.link).hostname.replace(/^www\./, '') : ''; } catch { /* cleaned already */ }
    return `<article class="job j-${a.status}">
      <div class="job-top">
        <div class="job-name"><h3>${esc(a.company)}</h3>${a.role ? `<span class="muted">${esc(a.role)}</span>` : ''}</div>
        <label class="jstatus j-${a.status}"><span class="sr">Status</span><select data-jstatus data-id="${a.id}" aria-label="Status for ${esc(a.company)}">${jobOptions(a.status)}</select></label>
      </div>
      ${a.nextDate || a.next ? `<p class="job-next ${open && n != null && n < 0 ? 'late' : open && n != null && n <= 2 ? 'soon' : ''}">${CAL_ICO}<span><b>${esc(a.next || 'Next step')}</b>${a.nextDate ? ` · ${nice(a.nextDate)} · ${when}` : ''}</span></p>` : ''}
      ${a.notes ? `<p class="job-notes">${esc(a.notes)}</p>` : ''}
      <div class="job-foot">
        <span class="muted">${a.applied ? `Applied ${short(a.applied)}` : 'Not applied yet'}</span>
        ${host ? `<a class="link" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">${LINK_ICO} ${esc(host)}</a>` : ''}
        <span class="t-act"><button class="x" data-act="jobEdit" data-id="${a.id}" aria-label="Edit ${esc(a.company)}" title="Edit">${PEN_ICO}</button><button class="x" data-act="jobDel" data-id="${a.id}" aria-label="Remove ${esc(a.company)}" title="Remove">×</button></span>
      </div>
    </article>`;
  }
  function viewJobs() {
    const apps = db.apps, f = JFILTER[state.jfilter] || JFILTER.active;
    const count = k => apps.filter(a => a.status === k).length;
    const list = apps.filter(f[1]).sort((a, b) => (a.nextDate && openApp(a) ? a.nextDate : '~').localeCompare(b.nextDate && openApp(b) ? b.nextDate : '~') || (b.updated || '').localeCompare(a.updated || ''));
    const total = apps.length || 1;
    return `
    ${mast(`Plan · ${apps.length ? `${apps.filter(openApp).length} active · ${count('offer')} offer${count('offer') === 1 ? '' : 's'}` : 'Placements'}`, 'Placements', apps.length ? `${apps.length} ${apps.length === 1 ? 'company' : 'companies'}, from applying to the offer` : 'Track every company from applying to the offer')}
    ${TABS}
    ${placeTabs('jobs')}
    ${apps.length ? `<section class="card pipeline">
      <div class="pbar" aria-hidden="true">${Object.keys(JOB).map(k => count(k) ? `<i class="j-${k}" style="flex:${count(k) / total}"></i>` : '').join('')}</div>
      <div class="ptiles">${Object.entries(JOB).map(([k, v]) => `<div class="ptile j-${k}"><b>${count(k)}</b><span>${v}</span></div>`).join('')}</div>
    </section>` : ''}
    <details class="card addjob" ${apps.length && !state.jopen ? '' : 'open'}><summary><span class="plus" aria-hidden="true">+</span> Add a company</summary>${state.jedit ? '' : jobForm()}</details>
    ${apps.length ? `<div class="chips" role="group" aria-label="Filter applications">${Object.entries(JFILTER).map(([k, [v, fn]]) => `<button class="${state.jfilter === k ? 'on' : ''}" type="button" data-act="jfilter" data-v="${k}" aria-pressed="${state.jfilter === k}">${v} <span class="cnt">${apps.filter(fn).length}</span></button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="jobs">${list.map(jobCard).join('')}</div>` : apps.length ? '<p class="empty wide">Nothing in this list.</p>'
      : emptyState('placements', 'No applications yet.', 'Add the first company above. Each one moves from to-apply to the offer.')}`;
  }

  const placeTabs = on => `<nav class="tabs" aria-label="Placements sections"><a href="#plan/placements" class="${on === 'jobs' ? 'on' : ''}" ${on === 'jobs' ? 'aria-current="page"' : ''}>Companies</a><a href="#plan/placements/dsa" class="${on === 'dsa' ? 'on' : ''}" ${on === 'dsa' ? 'aria-current="page"' : ''}>DSA topics</a></nav>`;

  // ---------- DSA topic tracker ----------
  function topicStats() {
    const m = {}, t = today(), from14 = add(t, -13), from7 = add(t, -6);
    db.topics.forEach(tp => (m[tp.id] = { mins: 0, solved: 0, tasks: 0, last: '', recent: 0, week: 0 }));
    for (const d of Object.keys(db.days)) {
      if (d > t) continue;
      for (const k of peek(d).tasks) {
        const st = k.topic && m[k.topic]; if (!st) continue;
        const w = worked(k);
        st.tasks++; st.mins += w; st.solved += k.solved || 0;
        if ((w || k.done || k.solved) && d > st.last) st.last = d;
        if (d >= from14) st.recent += w;
        if (d >= from7) st.week += w;
      }
    }
    return m;
  }
  const hrs = m => (!m ? '0' : m < 60 ? `${m}m` : fmtHM(m));
  // Upcoming one-off reminders and timed tasks, with a small form to add one.
  function remindersCard(d) {
    const t = today(), nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const up = db.reminders.filter(r => r.date > t || (r.date === t && toMin(r.time) >= nowMin - 30)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const when = r => `${r.date === t ? 'Today' : r.date === add(t, 1) ? 'Tomorrow' : nice(r.date)} · ${fmtClock(r.time)}`;
    return `<section class="card rems">
      <div class="card-head"><div><h2>Reminders</h2><span class="muted">${up.length ? 'Your phone pings you at these times, with the app closed too, once phone reminders are on.' : 'Nothing set. Tasks with a time ping you too.'}</span></div></div>
      ${up.length ? `<ul class="plist">${up.map(r => `<li class="prow"><span class="pdiff rem-ico" aria-hidden="true">${BELL_ICO}</span><span class="pname"><b>${esc(r.text)}</b><small>${esc(when(r))}</small></span>
        <span class="t-act"><button class="x" data-act="remDel" data-id="${r.id}" aria-label="Delete reminder ${esc(r.text)}" title="Delete">×</button></span></li>`).join('')}</ul>` : ''}
      <form class="remform" data-form="addReminder"><input name="text" placeholder="Remind me to…" maxlength="140" required autocomplete="off" aria-label="Reminder">
        <input type="date" name="date" value="${d >= t ? d : t}" min="${t}" required aria-label="Day"><input type="time" name="time" required aria-label="Time"><button class="btn">Add</button></form>
    </section>`;
  }
  // A topic named by Tara ("Graphs", "dp") matched to one of yours.
  const topicId = v => { const k = str(v).trim().toLowerCase(); if (!k) return ''; const t = db.topics.find(x => x.id === k || x.name.toLowerCase() === k) || db.topics.find(x => x.name.toLowerCase().includes(k) || k.includes(x.name.toLowerCase())); return t ? t.id : ''; };
  function problemLog() {
    const t = today(), ps = db.problems, topicName = id => db.topics.find(x => x.id === id)?.name || '';
    const due = ps.filter(p => p.next && p.next <= t).sort((a, b) => a.next.localeCompare(b.next));
    const mastered = ps.filter(p => p.reps >= REVISE.length).length;
    const when = p => (p.reps >= REVISE.length ? 'Mastered' : !p.next ? '' : p.next <= t ? (p.next < t ? `Revision ${-diff(p.next, t)}d late` : 'Revise today') : `Revise ${rel(p.next).toLowerCase()}`);
    const row = p => `<li class="prow${p.next && p.next <= t ? ' due' : ''}${p.reps >= REVISE.length ? ' done' : ''}">
      <span class="pdiff d-${p.diff}" title="${DIFF[p.diff]}">${DIFF[p.diff][0]}</span>
      <span class="pname">${p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a>` : `<b>${esc(p.name)}</b>`}
        <small>${[topicName(p.topic), `${p.reps}/${REVISE.length} revisions`, when(p)].filter(Boolean).map(esc).join(' · ')}</small></span>
      <span class="t-act">${p.next && p.next <= t ? `<button class="mini" data-act="probRevised" data-id="${p.id}">Revised</button>` : ''}<button class="x" data-act="probDel" data-id="${p.id}" aria-label="Remove ${esc(p.name)}" title="Remove">×</button></span></li>`;
    const list = [...ps].sort((a, b) => (b.added || '').localeCompare(a.added || '')), shown = state.pall ? list : list.slice(0, 12);
    return `<section class="card plog">
      <div class="card-head"><div><h2>Problem log</h2><span class="muted">${ps.length ? `${ps.length} logged · ${due.length} due for revision · ${mastered} mastered` : 'Log each problem you solve. It comes back on your board for revision after 3, 7, 21 and 60 days.'}</span></div></div>
      <form class="probform" data-form="addProblem">
        <input name="name" placeholder="Problem name, e.g. Two Sum" maxlength="100" required autocomplete="off" aria-label="Problem name">
        <input name="link" type="text" inputmode="url" placeholder="Link (optional)" maxlength="300" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Link">
        <select name="diff" aria-label="Difficulty">${Object.entries(DIFF).map(([k, v]) => `<option value="${k}"${k === 'medium' ? ' selected' : ''}>${v}</option>`).join('')}</select>
        <select name="topic" aria-label="Topic"><option value="">No topic</option>${db.topics.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
        <button class="btn">Log it</button>
      </form>
      ${due.length ? `<h3 class="plog-h">Due for revision</h3><ul class="plist">${due.map(row).join('')}</ul>` : ''}
      ${list.length ? `<h3 class="plog-h">All problems</h3><ul class="plist">${shown.map(row).join('')}</ul>
        ${list.length > 12 ? `<button class="link" data-act="probAll">${state.pall ? 'Show fewer' : `Show all ${list.length}`}</button>` : ''}` : ''}
    </section>`;
  }
  function viewDsa() {
    const st = topicStats(), list = db.topics.map(tp => ({ ...tp, ...st[tp.id] }));
    const total = list.reduce((a, x) => a + x.mins, 0), solved = list.reduce((a, x) => a + x.solved, 0), active7 = list.filter(x => x.week > 0).length;
    const max = Math.max(60, ...list.map(x => x.mins));
    const since = x => (!x.last ? 'never practised' : diff(x.last, today()) === 0 ? 'practised today' : diff(x.last, today()) === -1 ? 'yesterday' : `${-diff(x.last, today())} days ago`);
    const weak = list.filter(x => !x.last || diff(x.last, today()) <= -7).sort((a, b) => (!a.last) - (!b.last) || (a.last || '').localeCompare(b.last || '') || a.name.localeCompare(b.name)).slice(0, 4);
    const rows = [...list].sort((a, b) => b.mins - a.mins || a.name.localeCompare(b.name)).map(x => `<li class="trow ${!x.last || diff(x.last, today()) <= -7 ? 'stale' : ''}">
        <div class="tname"><b>${esc(x.name)}</b><span class="muted">${since(x)}${x.solved ? ` · ${x.solved} solved` : ''}</span></div>
        <span class="tbar"><i style="width:${x.mins / max * 100}%"></i>${x.recent ? `<em style="width:${x.recent / max * 100}%"></em>` : ''}</span>
        <b class="thrs">${hrs(x.mins)}</b>
        <span class="t-act"><button class="x" data-act="topicTask" data-id="${x.id}" aria-label="Add a ${esc(x.name)} task to today" title="Add to today">+</button><button class="x" data-act="delTopic" data-id="${x.id}" aria-label="Remove topic ${esc(x.name)}" title="Remove topic">×</button></span></li>`).join('');
    return `
    ${mast(`Plan · ${list.length} topic${list.length === 1 ? '' : 's'}`, 'Placements', 'Time and problems per DSA topic')}
    ${TABS}
    ${placeTabs('dsa')}
    <div class="tiles three">
      <div class="tile"><b>${hrs(total)}</b><span>practised in total</span></div>
      <div class="tile"><b>${solved}</b><span>problems solved</span></div>
      <div class="tile"><b>${active7}<small>/${list.length}</small></b><span>topics touched this week</span></div>
    </div>
    ${weak.length && list.length ? `<section class="card weak">
      <div class="card-head"><div><h2>Needs practice</h2><span class="muted">Not touched for a week or more. Tap one to put it on today's list.</span></div></div>
      <div class="nudge">${weak.map(x => `<button class="nb late" data-act="topicTask" data-id="${x.id}"><span class="pk" aria-hidden="true">+</span>${esc(x.name)} <span class="nb-s">· ${since(x)}</span></button>`).join('')}</div>
    </section>` : ''}
    ${problemLog()}
    <section class="card">
      <div class="card-head"><div><h2>All topics</h2><span class="muted">Faint bar: all time · solid bar: last 14 days. Tag a placement or study task with a topic and the timer fills this in.</span></div></div>
      ${list.length ? `<ul class="topics">${rows}</ul>` : '<p class="empty">No topics yet. Add one below.</p>'}
      <form class="addrow" data-form="addTopic"><input name="name" placeholder="Add a topic, e.g. Tries or SQL" maxlength="40" required autocomplete="off" aria-label="New topic"><button class="btn">Add</button></form>
    </section>`;
  }

  // ---------- expenses ----------
  const rs = n => '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const spendIn = m => db.spend.filter(e => e.date.startsWith(m + '-'));
  const sumAmt = list => Math.round(list.reduce((n, e) => n + e.amt, 0) * 100) / 100;
  const moveMonth = (m, n) => { const [y, k] = m.split('-').map(Number); return iso(new Date(y, k - 1 + n, 1)).slice(0, 7); };
  const monthName = (m, opt) => parse(m + '-01').toLocaleDateString('en-IN', opt || { month: 'long' });
  // Monthly budget: 0 means no budget. Warns at 80% and when it is gone.
  const budgetOf = m => { const b = db.settings.budget, used = sumAmt(spendIn(m)); return { b, used, left: Math.round((b - used) * 100) / 100, p: b ? used / b : 0 }; };
  const budgetLvl = p => (p >= 1 ? 'over' : p >= 0.8 ? 'near' : 'ok');
  function budgetNote(m, before) {
    const { b, used, left, p } = budgetOf(m); if (!b) return '';
    if (before < b && used >= b) return ` · Budget gone: ${rs(-left)} over ${rs(b)}`;
    if (before < b * 0.8 && p >= 0.8) return ` · ${Math.round(p * 100)}% of budget used, ${rs(left)} left`;
    return '';
  }
  function budgetCard(m) {
    const { b, used, left, p } = budgetOf(m), cur = m === today().slice(0, 7), lvl = budgetLvl(p);
    if (!b) return `<section class="card budget"><div class="card-head"><div><h2>Monthly budget</h2><span class="muted">No budget set. Add one to get a warning before you overspend.</span></div>
      <label class="bset"><span>₹</span><input type="number" min="0" max="10000000" step="100" inputmode="numeric" data-in="set" data-k="budget" value="" placeholder="6000" aria-label="Monthly budget in rupees"></label></div></section>`;
    const [y, mo] = m.split('-').map(Number), daysLeft = cur ? new Date(y, mo, 0).getDate() - parse(today()).getDate() + 1 : 0;
    const msg = lvl === 'over' ? `Over budget by ${rs(-left)}.${cur ? ' Try to spend only on what you need till the month ends.' : ''}`
      : lvl === 'near' ? `${Math.round(p * 100)}% used. Only ${rs(left)} left${cur ? ` for ${daysLeft} day${daysLeft === 1 ? '' : 's'}` : ''}.`
      : cur ? `${rs(left)} left · about ${rs(Math.floor(left / daysLeft))} a day for the ${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : `${rs(left)} under budget`;
    return `<section class="card budget b-${lvl}">
      <div class="card-head"><div><h2>Monthly budget</h2><span class="muted">${rs(used)} of ${rs(b)} spent in ${monthName(m)}</span></div>
        <label class="bset"><span>₹</span><input type="number" min="0" max="10000000" step="100" inputmode="numeric" data-in="set" data-k="budget" value="${b}" aria-label="Monthly budget in rupees"></label></div>
      <div class="bbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(p * 100))}" aria-label="Budget used"><i style="width:${Math.min(100, p * 100)}%"></i><span class="bmark" style="left:80%" title="80%"></span></div>
      <p class="bmsg">${lvl !== 'ok' ? '<b>⚠</b> ' : ''}${msg}</p>
    </section>`;
  }
  const catLabel = c => (Object.hasOwn(SPEND, c) ? SPEND[c] : c);
  const OWN_COLS = Object.values(SPEND_COL).filter(v => v !== '--muted');
  const spendCol = c => `style="--sc:var(${Object.hasOwn(SPEND_COL, c) ? SPEND_COL[c] : OWN_COLS[[...c].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 997, 7) % OWN_COLS.length]})"`;
  // Built-in categories plus every one you have typed yourself. A category of your own lasts as long as an expense uses it.
  const ownCats = () => [...new Set(db.spend.map(e => e.cat).filter(c => !Object.hasOwn(SPEND, c)))].sort((x, y) => x.localeCompare(y));
  const allCats = () => [...Object.keys(SPEND).filter(k => k !== 'other'), ...ownCats(), 'other'];
  // What you typed, matched to a category that already exists so "food" and "Food" stay one.
  const normCat = t => { t = t.trim().slice(0, 30); const k = t.toLowerCase(); return allCats().find(c => c.toLowerCase() === k || catLabel(c).toLowerCase() === k) || t; };
  const worthBtn = e => `<button class="sp-w ${e.worth ? 'w-' + e.worth : ''}" data-act="spWorth" data-id="${e.id}" title="Was it worth the money? Tap to change" aria-label="${esc(e.item)}: ${e.worth ? WORTH[e.worth] : 'not rated'}. Tap to change">${e.worth ? WORTH[e.worth] : 'Rate'}</button>`;
  function spendForm(e) {
    const edit = !!e, cur = today().slice(0, 7);
    e = e || { item: '', amt: '', cat: 'food', date: state.sdate.startsWith(state.smonth) ? state.sdate : state.smonth === cur ? today() : state.smonth + '-01' };
    const subs = [...new Set(db.spend.map(x => x.sub).filter(Boolean))].slice(-200);
    return `<form class="spform" data-form="${edit ? 'editSpend' : 'addSpend'}" data-id="${e.id || ''}">
      <label class="field sp-item"><span>Item</span><input name="item" list="sp-items" value="${esc(e.item)}" maxlength="60" required autocomplete="off" placeholder="e.g. Paneer sandwich, Auto, Recharge"></label>
      <label class="field sp-amt"><span>Amount (₹)</span><input type="number" name="amt" value="${e.amt}" min="0.01" max="10000000" step="0.01" inputmode="decimal" required placeholder="0"></label>
      <label class="field sp-cat"><span>Category</span><select name="cat">${allCats().map(k => `<option value="${esc(k)}"${k === e.cat ? ' selected' : ''}>${esc(catLabel(k))}</option>`).join('')}<option value="__new">+ Write my own…</option></select></label>
      <label class="field sp-sub"><span>Sub-category</span><input name="sub" list="sp-subs${edit ? '-e' : ''}" value="${esc(e.sub || '')}" maxlength="30" autocomplete="off" placeholder="Optional, e.g. Snacks"></label>
      <label class="field sp-date"><span>Date</span><input type="date" name="date" value="${e.date}" required></label>
      <label class="field sp-new"><span>New category name</span><input name="newcat" maxlength="30" autocomplete="off" placeholder="e.g. Hostel, Gifts, Gym"></label>
      <label class="field sp-worth"><span>Was it worth it?</span><select name="worth"><option value="">Rate later</option>${Object.entries(WORTH).map(([k, v]) => `<option value="${k}"${k === e.worth ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="sp-btns">${edit ? '<button type="button" class="btn ghost" data-act="spCancel">Cancel</button>' : ''}<button class="btn">${edit ? 'Save' : 'Add'}</button></div>
      <datalist id="sp-subs${edit ? '-e' : ''}">${subs.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>
    </form>`;
  }
  // Expenses grouped by item name: how often, how much, and the latest rating.
  function groupItems(list) {
    const m = new Map();
    for (const e of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
      const k = e.item.toLowerCase(), it = m.get(k) || { n: 0, sum: 0 };
      m.set(k, { name: e.item, cat: e.cat, worth: e.worth || it.worth, n: it.n + 1, sum: it.sum + e.amt });
    }
    return [...m.values()].sort((a, b) => b.sum - a.sum || a.name.localeCompare(b.name));
  }
  // A pie of where the money went, for one day or the whole month, with the total in the middle.
  function spendPie(list, label) {
    const total = sumAmt(list);
    const parts = [...new Set(list.map(e => e.cat))].map(c => ({ c, sum: sumAmt(list.filter(e => e.cat === c)), n: list.filter(e => e.cat === c).length })).sort((a, b) => b.sum - a.sum);
    const pc = v => (!total ? '0%' : v / total < 0.005 ? '<1%' : Math.round(v / total * 100) + '%');
    let cum = 0;
    const segs = parts.map(p => {
      const len = p.sum / total * 100, show = parts.length > 1 ? Math.max(0.4, len - 0.6) : 100, off = ((25 - cum) % 100 + 100) % 100; cum += len;
      return `<circle class="pseg" ${spendCol(p.c)} cx="21" cy="21" r="15.915" stroke-dasharray="${show.toFixed(3)} ${(100 - show).toFixed(3)}" stroke-dashoffset="${off.toFixed(3)}"><title>${esc(catLabel(p.c))}: ${rs(p.sum)} (${pc(p.sum)})</title></circle>`;
    }).join('');
    const big = rs(total), fs = big.length > 9 ? 3.6 : big.length > 7 ? 4.4 : 5.4;
    const aria = parts.length ? parts.map(p => `${catLabel(p.c)} ${rs(p.sum)}, ${pc(p.sum)}`).join('; ') : 'Nothing spent';
    return `<div class="pie-wrap">
      <svg class="donut pie" viewBox="0 0 42 42" role="img" aria-label="${esc(`${label}: ${big} in total. ${aria}`)}">
        <circle class="seg-bg" cx="21" cy="21" r="15.915"/>${segs}
        <text x="21" y="21.4" text-anchor="middle" class="d-big" style="font-size:${fs}px">${esc(big)}</text><text x="21" y="26" text-anchor="middle" class="d-small">${parts.length ? 'total' : 'nothing spent'}</text></svg>
      ${parts.length ? `<ul class="plegend">${parts.map(p => `<li ${spendCol(p.c)}><i></i><span>${esc(catLabel(p.c))}<small>${p.n} item${p.n === 1 ? '' : 's'}</small></span><b>${rs(p.sum)}</b><em>${pc(p.sum)}</em></li>`).join('')}
        <li class="ptotal"><i></i><span>Total</span><b>${big}</b><em>100%</em></li></ul>` : `<p class="empty">Nothing logged ${label.startsWith('on ') ? label : 'for ' + label}.</p>`}
    </div>`;
  }
  function pieCard(m, list) {
    const cur = today().slice(0, 7), first = m + '-01', [y, mo] = m.split('-').map(Number), lastDay = `${m}-${pad(new Date(y, mo, 0).getDate())}`;
    const end = m === cur ? today() : lastDay;
    // the day shown: the one you picked, else today in this month, else the latest day with an expense
    let d = state.pday && state.pday.startsWith(m + '-') && state.pday <= end ? state.pday : m === cur ? today() : list.map(e => e.date).sort().pop() || end;
    const month = state.pscope === 'month';
    const dayLabel = d === today() ? 'Today' : d === add(today(), -1) ? 'Yesterday' : nice(d);
    return `<section class="card pie-card">
      <div class="card-head"><div><h2>Where it went</h2><span class="muted">${month ? `All of ${monthName(m)}` : `${dayLabel} · ${nice(d, { weekday: 'long', day: 'numeric', month: 'long' })}`}</span></div>
        ${seg('pscope', '', { day: 'Day', month: 'Month' }, month ? 'month' : 'day')}</div>
      ${month ? '' : `<div class="pie-nav"><button class="icon" data-act="pday" data-d="${d}" data-n="-1" aria-label="Previous day" ${d <= first ? 'disabled' : ''}>‹</button>
        <input type="date" data-pday value="${d}" min="${first}" max="${end}" aria-label="Pick a day">
        <button class="icon" data-act="pday" data-d="${d}" data-n="1" aria-label="Next day" ${d >= end ? 'disabled' : ''}>›</button></div>`}
      ${spendPie(month ? list : list.filter(e => e.date === d), month ? monthName(m) : 'on ' + nice(d))}
    </section>`;
  }
  function viewMoney() {
    const m = state.smonth, cur = today().slice(0, 7), list = spendIn(m), total = sumAmt(list);
    const [y, mo] = m.split('-').map(Number), span = m === cur ? parse(today()).getDate() : new Date(y, mo, 0).getDate();
    const last = moveMonth(m, -1), prev = sumAmt(spendIn(last)), now = sumAmt(list.filter(e => e.date === today()));
    const pctOf = v => (total ? Math.round(v / total * 100) : 0);
    const plural = n => `${n} expense${n === 1 ? '' : 's'}`;

    const cats = [...new Set(list.map(e => e.cat))].map(k => {
      const l = list.filter(e => e.cat === k), subs = new Map();
      for (const e of l) if (e.sub) { const sk = e.sub.toLowerCase(), x = subs.get(sk) || { name: e.sub, n: 0, sum: 0 }; x.n++; x.sum += e.amt; subs.set(sk, x); }
      return { k, n: l.length, sum: sumAmt(l), subs: [...subs.values()].sort((a, b) => b.sum - a.sum) };
    }).sort((a, b) => b.sum - a.sum);
    const catMax = Math.max(1, ...cats.map(c => c.sum));
    const items = groupItems(list), itemMax = Math.max(1, ...items.map(i => i.sum));
    const shown = state.sall ? items : items.slice(0, 10);
    const dates = [...new Set(list.map(e => e.date))].sort().reverse();
    const known = [...new Map([...db.spend].sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.item.toLowerCase(), e.item])).values()].slice(-300);

    // was the money well spent
    const rated = list.filter(e => e.worth), wsum = k => sumAmt(list.filter(e => (e.worth || '') === k)), ratedSum = sumAmt(rated);
    const wlist = (k, empty) => { const g = groupItems(list.filter(e => e.worth === k)).slice(0, 6); return g.length
      ? `<ul class="sp-wl">${g.map(i => `<li><span>${esc(i.name)}${i.n > 1 ? ` <span class="muted">× ${i.n}</span>` : ''}</span><b>${rs(i.sum)}</b></li>`).join('')}</ul>` : `<p class="empty">${empty}</p>`; };

    const entry = e => (state.sedit === e.id ? `<li class="sp-e editing">${spendForm(e)}</li>` : `<li class="sp-e" ${spendCol(e.cat)}>
        <span class="sp-name">${esc(e.item)}</span><span class="chip sp-chip">${esc(catLabel(e.cat))}${e.sub ? ` · ${esc(e.sub)}` : ''}</span>${worthBtn(e)}<b class="sp-val">${rs(e.amt)}</b>
        <span class="t-act"><button class="x" data-act="spEdit" data-id="${e.id}" aria-label="Edit ${esc(e.item)}" title="Edit">${PEN_ICO}</button><button class="x" data-act="spDel" data-id="${e.id}" aria-label="Remove ${esc(e.item)}" title="Remove">×</button></span></li>`);
    return `
    ${datebar(monthName(m, { month: 'long', year: 'numeric' }), `Money · ${list.length ? `${plural(list.length)}${m === cur ? ` · ${rs(now)} today` : ''}` : 'Expenses'}`, 'spMove', true)}
    ${TABS}
    <section class="card">
      <div class="card-head"><div><h2>Add an expense</h2><span class="muted">Use the same item name each time and it adds up below.</span></div></div>
      ${state.sedit ? '' : spendForm()}
      <datalist id="sp-items">${known.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>
    </section>
    <div class="tiles three">
      <div class="tile big"><b>${rs(total)}</b><span>spent in ${monthName(m)}</span></div>
      <div class="tile"><b>${rs(Math.round(total / span))}</b><span>a day on average</span></div>
      <div class="tile"><b>${rs(prev)}</b><span>spent in ${monthName(last)}</span></div>
    </div>
    ${budgetCard(m)}
    ${pieCard(m, list)}
    ${list.length ? `<section class="card">
      <div class="card-head"><div><h2>Was it worth it?</h2><span class="muted">${rated.length ? `${rated.length} of ${plural(list.length)} rated` : 'Rate an expense in the list below to see which money was well spent.'}</span></div></div>
      ${rated.length ? `<div class="sp-wbar" aria-hidden="true">${Object.keys(WORTH).map(k => (wsum(k) ? `<i class="w-${k}" style="flex:${wsum(k) / ratedSum}"></i>` : '')).join('')}</div>
      <div class="sp-wtiles">${Object.entries(WORTH).map(([k, v]) => `<div class="w-${k}"><b>${rs(wsum(k))}</b><span>${v}</span></div>`).join('')}</div>
      <div class="sp-wcols">
        <div><h3>Money well spent</h3>${wlist('yes', 'Nothing rated worth it yet.')}</div>
        <div><h3>Spend less on</h3>${wlist('no', 'Nothing rated not worth it. Good.')}</div>
      </div>` : ''}
    </section>
    <section class="card">
      <div class="card-head"><div><h2>By category</h2><span class="muted">${monthName(m)}, with sub-categories</span></div></div>
      <ul class="topics">${cats.map(c => `<li class="trow sp-row" ${spendCol(c.k)}>
        <div class="tname"><b>${esc(catLabel(c.k))}</b><span class="muted">${plural(c.n)} · ${pctOf(c.sum)}%</span></div>
        <span class="tbar"><i style="width:${c.sum / catMax * 100}%"></i></span><b class="thrs">${rs(c.sum)}</b></li>${c.subs.map(x => `<li class="trow sp-row sp-subrow" ${spendCol(c.k)}>
        <div class="tname"><span>${esc(x.name)}</span><span class="muted">${plural(x.n)}</span></div>
        <span class="tbar"><i style="width:${x.sum / catMax * 100}%"></i></span><span class="thrs">${rs(x.sum)}</span></li>`).join('')}`).join('')}</ul>
    </section>
    <section class="card">
      <div class="card-head"><div><h2>Item by item</h2><span class="muted">What you bought in ${monthName(m)}, biggest first</span></div></div>
      <ul class="topics">${shown.map(i => `<li class="trow sp-row" ${spendCol(i.cat)}>
        <div class="tname"><b>${esc(i.name)}${i.worth ? ` <span class="sp-w w-${i.worth} flat">${WORTH[i.worth]}</span>` : ''}</b><span class="muted">${esc(catLabel(i.cat))} · ${i.n === 1 ? 'once' : `${i.n} times · ${rs(i.sum / i.n)} each`} · ${pctOf(i.sum)}%</span></div>
        <span class="tbar"><i style="width:${i.sum / itemMax * 100}%"></i></span><b class="thrs">${rs(i.sum)}</b></li>`).join('')}</ul>
      ${items.length > 10 ? `<button class="link" data-act="spAll">${state.sall ? 'Show the top 10' : `Show all ${items.length} items`}</button>` : ''}
    </section>
    <section class="card">
      <div class="card-head"><div><h2>Day by day</h2><span class="muted">Every expense, newest first. Tap Rate to say if it was worth the money.</span></div></div>
      ${dates.map(d => `<div class="sp-day"><h3>${nice(d)}${d === today() ? ' <span class="tag">Today</span>' : ''}</h3><b>${rs(sumAmt(list.filter(e => e.date === d)))}</b></div>
      <ul class="sp-list">${list.filter(e => e.date === d).map(entry).join('')}</ul>`).join('')}
    </section>` : `<p class="empty wide">Nothing logged for ${monthName(m)} yet.</p>`}`;
  }

  // ---------- weekly review ----------
  function mondayOf(d) { return add(d, -((parse(d).getDay() + 6) % 7)); }
  function weekData(start) {
    const days = Array.from({ length: 7 }, (_, i) => add(start, i)), past = days.filter(d => d <= today());
    const out = { days, done: 0, total: 0, mins: 0, byCat: {}, byTopic: {}, sleep: [], water: [], reviews: 0, cardio: { done: 0, trainer: 0, rest: 0, skipped: 0 } };
    for (const d of days) {
      const x = peek(d), c = counted(x);
      out.done += c.filter(t => t.done).length; out.total += c.length;
      for (const t of x.tasks) { const w = worked(t); if (!w) continue; out.mins += w; out.byCat[t.cat] = (out.byCat[t.cat] || 0) + w; if (t.topic) out.byTopic[t.topic] = (out.byTopic[t.topic] || 0) + w; }
      if (sleepMins(x)) out.sleep.push(sleepMins(x));
      if (x.water) out.water.push(x.water);
      if (x.review.done) out.reviews++;
      if (x.cardio.status) out.cardio[x.cardio.status]++;
    }
    out.pastDays = past.length;
    return out;
  }
  const weekLine = start => { const w = weekData(start); return w.total ? `${w.done} of ${w.total} tasks · ${hrs(w.mins)} worked so far` : 'Nothing logged this week yet'; };
  // Week tab: that week's letter from Tara (letters are kept by the Monday they start), with older ones folded below.
  // Letters are private, so none of this shows while family is reading.
  function weekLetter(start) {
    if (viewing) return '';
    const now = mondayOf(today()), lw = letterWeek();
    // This week's page shows the newest letter: on Monday that is still last week's, written Sunday evening or after.
    const shown = db.letters[start] ? start : start === now && db.letters[lw] ? lw : null;
    const cta = start === now || start === lw ? letterCard() : '';
    const others = Object.entries(db.letters).filter(([wk]) => wk !== shown).sort((a, b) => b[0].localeCompare(a[0]));
    const old = others.length ? `<details class="letters-old"><summary>Other weeks' letters (${others.length})</summary>${others.map(([wk, o]) => `<details class="letter"><summary>Week of ${nice(wk, { day: 'numeric', month: 'short', year: 'numeric' })}</summary><div class="letter-body">${md(o.text)}</div></details>`).join('')}</details>` : '';
    const body = shown ? `<div class="letter-body">${md(db.letters[shown].text)}</div>`
      : cta ? ''
      : start === lw && sync.user && ai.ok !== false ? `<p class="empty">No letter for this week yet.</p><div class="row end"><button class="btn ghost" data-act="writeLetter" data-w="${start}" ${coach.busy ? 'disabled' : ''}>${coach.busy ? 'Writing…' : 'Write one now'}</button></div>`
      : `<p class="empty">${!sync.user ? `Sign in under Settings → Account and ${esc(her())} writes you a letter every week.` : start === now ? `${esc(her())} writes this week's letter on Sunday evening.` : 'No letter for this week.'}</p>`;
    if (cta && !old) return cta;
    return `${cta}<section class="card"><div class="card-head"><div><h2>${shown && shown !== start ? 'Last week’s letter' : 'Letter'} from ${esc(her())}</h2><span class="muted">What went well, what slipped, one experiment for next week</span></div></div>
      ${body}
      ${coach.err && !cta ? `<p class="cap-err" role="alert">${esc(coach.err)}</p>` : ''}
      ${old}
    </section>`;
  }
  function futureCard() {
    if (viewing) return '';
    const t = today(), fut = [...db.future].sort((a, b) => a.openOn.localeCompare(b.openOn));
    return `<section class="card"><div class="card-head"><div><h2>Letters to future you</h2><span class="muted">Write to yourself now. It stays sealed until the day you pick.</span></div></div>
      ${fut.length ? `<ul class="future">${fut.map(f => f.openOn <= t ? `<li class="open"><details><summary>Written ${f.written ? nice(f.written) : ''} · opened ${nice(f.openOn)}</summary><p class="prose">${esc(f.text)}</p></details></li>`
        : `<li class="sealed"><span class="kick-lock">${LOCK_ICO}</span> Sealed until ${nice(f.openOn, { day: 'numeric', month: 'long', year: 'numeric' })}<span class="muted"> · ${diff(f.openOn, t)} days to go</span></li>`).join('')}</ul>` : ''}
      <form class="goal-form" data-form="addFuture"><label class="field"><span>Dear future me…</span><textarea name="text" rows="3" maxlength="6000" required placeholder="By the time you read this, I hope you've…"></textarea></label>
        <div class="two"><label class="field"><span>Open on</span><input type="date" name="openOn" value="${add(t, 90)}" min="${add(t, 1)}" required></label><div class="row end"><button class="btn">Seal it</button></div></div></form>
    </section>`;
  }
  function viewWeek() {
    const start = mondayOf(state.date), end = add(start, 6), w = weekData(start), isNow = start === mondayOf(today()), note = db.weeks[start] || { well: '', change: '' };
    const avg = a => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
    const cols = w.days.map(d => { const p = pct(peek(d)); return `<a class="col" href="#day/${d}" title="${nice(d)}: ${p == null ? 'no tasks' : Math.round(p * 100) + '%'}">
      <div class="col-track"><i class="${p == null ? 'none' : p >= .8 ? 'hi' : p >= .5 ? 'mid' : 'lo'}" style="height:${p == null ? 3 : Math.max(6, p * 100)}%"></i></div>
      <span class="${d === today() ? 'now' : ''}">${nice(d, { weekday: 'short' }).slice(0, 2)}</span></a>`; }).join('');
    const bars = (obj, name) => { const e = Object.entries(obj).sort((a, b) => b[1] - a[1]); const mx = Math.max(1, ...e.map(x => x[1]));
      return e.length ? `<ul class="wbars">${e.slice(0, 6).map(([k, v]) => `<li><span>${esc(name(k))}</span><span class="tbar"><i style="width:${v / mx * 100}%"></i></span><b>${hrs(v)}</b></li>`).join('')}</ul>` : '<p class="empty">Nothing logged yet. Ticked tasks with a duration and focus timer sessions count here.</p>'; };
    const appliedWk = db.apps.filter(a => a.applied >= start && a.applied <= end), stepsWk = db.apps.filter(a => a.nextDate >= start && a.nextDate <= end);
    const nextWk = jobSteps().filter(a => a.nextDate > end && a.nextDate <= add(end, 7));
    return `
    ${datebar('Week of ' + short(start), `Insights · ${isNow ? 'This week' : `${short(start)} – ${short(end)}`}`, 'wkMove', true)}
    ${TABS}
    <div class="tiles">
      <div class="tile"><b>${w.total ? Math.round(w.done / w.total * 100) + '%' : '–'}</b><span>${w.done} of ${w.total} tasks done</span></div>
      <div class="tile"><b>${hrs(w.mins)}</b><span>worked</span></div>
      ${on('sleep') ? `<div class="tile"><b>${avg(w.sleep) ? fmtHM(avg(w.sleep)) : '–'}</b><span>average sleep</span></div>` : ''}
      <div class="tile"><b>${w.reviews}<small>/${isNow ? w.pastDays : 7}</small></b><span>nights reviewed</span></div>
    </div>
    <section class="card"><div class="card-head"><div><h2>Day by day</h2><span class="muted">Share of tasks done each day</span></div></div><div class="chart">${cols}</div></section>
    <div class="wgrid">
      <section class="card"><div class="card-head"><div><h2>Time by category</h2></div></div>${bars(w.byCat, k => CATS[k] || k)}</section>
      <section class="card"><div class="card-head"><div><h2>Time by DSA topic</h2></div><a class="link" href="#plan/placements/dsa">Topics</a></div>${bars(w.byTopic, k => topicName(k) || 'Removed topic')}</section>
    </div>
    <section class="card">
      <div class="card-head"><div><h2>Body</h2></div></div>
      ${on('cardio') || on('water') ? `<div class="facts">
        ${on('cardio') ? `<span><b>${w.cardio.done}</b> cardio done</span><span><b>${w.cardio.trainer}</b> trainer missed</span><span><b>${w.cardio.rest}</b> holidays</span><span><b>${w.cardio.skipped}</b> skipped</span>` : ''}
        ${on('water') ? `<span><b>${avg(w.water) || '–'}</b> glasses of water a day</span>` : ''}
      </div>` : ''}
    </section>
    <section class="card">
      <div class="card-head"><div><h2>Placements</h2></div><a class="link" href="#plan/placements">Companies</a></div>
      <div class="facts"><span><b>${appliedWk.length}</b> applied this week</span><span><b>${stepsWk.length}</b> steps this week</span><span><b>${nextWk.length}</b> coming next week</span></div>
      ${nextWk.length ? `<ul class="events">${nextWk.map(jobRow).join('')}</ul>` : ''}
    </section>
    <section class="card">
      <div class="card-head"><div><h2>Reflect</h2><span class="muted">Saved as you type</span></div></div>
      <label class="field"><span>What went well this week</span><textarea rows="2" data-in="wkwell" data-d="${start}">${esc(note.well)}</textarea></label>
      <label class="field"><span>What to change next week</span><textarea rows="2" data-in="wkchange" data-d="${start}">${esc(note.change)}</textarea></label>
    </section>
    ${weekLetter(start)}
    ${futureCard()}`;
  }

  // ---------- install + reminders (per device) ----------
  let installEvt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (state.view === 'settings') render(); });
  window.addEventListener('appinstalled', () => { installEvt = null; toast('Daylog is installed'); if (state.view === 'settings') render(); });
  const REMIND_KEY = 'daylog.remind', FIRED_KEY = 'daylog.fired';
  let remind = (() => { try { return { on: false, morning: '08:00', night: '22:00', ...JSON.parse(localStorage.getItem(REMIND_KEY) || '{}') }; } catch { return { on: false, morning: '08:00', night: '22:00' }; } })();
  const saveRemind = () => { try { localStorage.setItem(REMIND_KEY, JSON.stringify(remind)); } catch { /* per visit */ } };
  // The times used to be kept on each device; they now live in settings (synced). Carry over a custom time once.
  if (!remind.moved) {
    let moved = false;
    if (okClock(remind.morning) && remind.morning !== '08:00' && db.settings.morningAt === '08:00') { db.settings.morningAt = remind.morning; moved = true; }
    if (okClock(remind.night) && remind.night !== '22:00' && db.settings.nightAt === '22:00') { db.settings.nightAt = remind.night; moved = true; }
    remind.moved = true; saveRemind(); if (moved) setTimeout(save, 0);
  }
  const canNotify = () => 'Notification' in window;
  // sticky: a list of buttons (focus timer alerts) — those buzz longer and stay until dismissed.
  // actions: buttons on an ordinary reminder (a goal ping's Start 25 min / Not now), handled by sw.js.
  async function notify(title, body, url, tag, sticky, actions) {
    const more = sticky ? { vibrate: [400, 150, 400, 150, 800], requireInteraction: true, renotify: true, actions: Array.isArray(sticky) ? sticky : [] } : actions ? { actions } : {};
    try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) return await reg.showNotification(title, { body, tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url }, ...more }); } catch { /* fall through */ }
    try { const n = new Notification(title, { body, tag, icon: 'icon-192.png' }); n.onclick = () => { window.focus(); location.hash = url; }; } catch { /* not allowed here */ }
  }
  function morningBody() {
    const t = today(), x = peek(t), open = counted(x).filter(k => !k.done).length, dl = deadlines();
    const late = dl.filter(k => k.t.due < t).length, due = dl.filter(k => k.t.due === t).length;
    const steps = jobSteps().filter(a => a.nextDate === t || a.nextDate === add(t, 1));
    return [open ? `${open} task${open === 1 ? '' : 's'} planned` : 'No tasks planned yet', due ? `${due} due today` : '', late ? `${late} overdue` : '', ...steps.map(a => `${stepName(a)} ${a.nextDate === t ? 'today' : 'tomorrow'}`)].filter(Boolean).join(' · ');
  }
  // Whether a timed task will actually ping: phone reminders from the server, or this device's own reminders.
  const canPing = () => !!push.sub || (remind.on && canNotify() && Notification.permission === 'granted');
  // Quiet hours, as on the reminder server: from half an hour after the night review time until the morning time
  // (11:30 pm and 7 am when either is switched off).
  const PING_BUDGET = 8;
  function quietAt(mins) {
    const { nightAt, morningAt } = db.settings;
    const from = ((okClock(nightAt) ? toMin(nightAt) : 23 * 60) + 30) % 1440, to = okClock(morningAt) ? toMin(morningAt) : 7 * 60;
    return from <= to ? mins >= from && mins < to : mins >= from || mins < to;
  }
  // Fires each reminder once a day, within three hours of its time, while Daylog is open or in the background.
  function checkReminders() {
    if (canPush() && !push.checked) return;
    if (!remind.on || !canNotify() || Notification.permission !== 'granted') return;
    const t = today(), d = new Date(), now = d.getHours() * 60 + d.getMinutes();
    let fired; try { fired = JSON.parse(localStorage.getItem(FIRED_KEY) || '{}'); } catch { fired = {}; }
    if (fired.date !== t) fired = { date: t, keys: [] };
    const due = (key, at) => okClock(at) && !fired.keys.includes(key) && now >= toMin(at) && now < toMin(at) + 180;
    const mark = key => { fired.keys.push(key); try { localStorage.setItem(FIRED_KEY, JSON.stringify(fired)); } catch { /* may repeat */ } };
    // With phone reminders on, the server sends the morning and night ones (with the app closed too).
    if (!push.sub && due('morning', db.settings.morningAt)) { mark('morning'); notify('Plan your day', morningBody(), '#today', 'daylog-morning'); }
    // Meal reminders from this device only when the reminder server isn't sending them here (same tag, so never twice).
    if (!push.sub && on('diet')) for (const k of Object.keys(MEALS)) {
      const tm = db.diet.times[k], food = planFor(t, k);
      if (tm && food && !fired.keys.includes('meal-' + k) && now >= toMin(tm.from) && now < toMin(tm.from) + 45) {
        mark('meal-' + k); notify(`${MEALS[k]} · ${mealTime(k)}`, food + (db.diet.rule.trim() ? ' · ' + db.diet.rule.trim() : ''), '#today/health', `daylog-meal-${k}-${t}`);
      }
    }
    // The same calm rules as the reminder server: goal pings and nudges stay quiet at night and at most
    // PING_BUDGET of them go out a day. Your own reminders, timed tasks, meals and the morning and night notes always do.
    const quiet = quietAt(now), budget = () => fired.keys.filter(k => /^(goal-|nudge-)/.test(k)).length < PING_BUDGET;
    if (!push.sub && db.settings.nudges && !quiet) {
      if (on('steps') && budget() && due('nudge-steps', '18:00') && stepsOf(t) < db.settings.stepGoal / 2) { mark('nudge-steps'); notify(`${stepsOf(t).toLocaleString('en-IN')} steps so far`, 'A 20-minute walk adds about 2,000. Go for it.', '#today', `daylog-nudge-steps-${t}`); }
      // the time check first: scanning every day's deadlines every 30 s is wasted work outside 20:00-23:00
      const soon = on('deadline') && budget() && due('nudge-deadline', '20:00') ? deadlineItems().filter(i => diff(i.date, t) >= 1 && diff(i.date, t) <= 2) : [];
      if (soon.length) { mark('nudge-deadline'); notify(`${soon[0].title} ${rel(soon[0].date).toLowerCase()}`, soon.length > 1 ? `And ${soon.length - 1} more coming up. An hour tonight helps.` : 'An hour tonight makes it easier.', '#plan/calendar', `daylog-nudge-deadline-${t}`); }
      // 9 pm: one nudge about logging, never two. The streak saver first; the diary line only with no streak to save.
      if (budget() && due('nudge-log', '21:00')) {
        const st = logStreak(), x = peek(t);
        if (on('streak') && st >= 2 && !didSomething(x)) { mark('nudge-log'); notify(`${her()}: your ${st}-day streak ends tonight`, 'Log anything to keep it alive: a task, water, your mood or one diary line.', '#today', `daylog-nudge-log-${t}`); }
        else if (on('diary') && [0, 1, 2].every(n => !peek(add(t, -n)).note.trim())) { mark('nudge-log'); notify(`${her()}: one line about today?`, 'Aaj ek line likh do? One sentence is enough.', `#today/${t}`, `daylog-nudge-log-${t}`); }
      }
      if (on('steps') && budget() && due('nudge-logsteps', '22:00') && !stepsOf(t)) { mark('nudge-logsteps'); notify("Log today's steps", 'Check your pedometer and add the number. Takes 10 seconds.', `#today/${t}/steps`, `daylog-nudge-logsteps-${t}`); }
    }
    if (!push.sub) {
      // no goal pings once the night review is done or its time has passed: the day is closed by then
      const closed = peek(t).review.done || (okClock(db.settings.nightAt) && now >= toMin(db.settings.nightAt));
      for (const at of db.settings.pings) if (!quiet && !closed && budget() && due('goal-' + at, at)) {
        const k = focusTarget(t), top = topOf(t);
        // the day is already won: no nagging, and nothing marked, so a skipped ping never uses up the day's budget
        if (top.length === 3 && top.every(x => x.done)) continue;
        mark('goal-' + at);
        notify(`${her()}: ${goalLine() || 'your goals'}`, k ? `25 minutes of "${k.text}" now?` : top.length ? 'Pick one more for today. Takes 30 seconds.' : 'Pick your 3 for today. Takes 30 seconds.', '#focus', 'daylog-goal-' + at,
          false, k ? [{ action: 'focus-start', title: 'Start 25 min' }, { action: 'focus-later', title: 'Not now' }] : undefined);
      }
      for (const r of db.reminders) if (r.date === t && due('rem-' + r.id, r.time)) { mark('rem-' + r.id); notify(`${her()}: ${r.text}`, `It's ${fmtClock(r.time)}`, '#today', 'daylog-rem-' + r.id); }
      for (const k of counted(peek(t))) if (k.time && !k.done && !k.moved && due('task-' + k.id, k.time)) { mark('task-' + k.id); notify(`${her()}: ${k.text}`, `Now${k.mins ? ' · ' + fmtDur(k.mins) : ''}`, '#today', 'daylog-task-' + k.id); }
    }
    if (!push.sub && due('night', db.settings.nightAt)) { mark('night'); if (!peek(t).review.done) notify('Night review', `${counted(peek(t)).filter(k => k.done).length} of ${counted(peek(t)).length} tasks done. Two minutes to close the day.`, '#today/reflect', 'daylog-night'); }
  }
  function appCard() {
    const perm = canNotify() ? Notification.permission : 'unsupported';
    const install = standalone() ? '<p class="okline">Installed on this device.</p>'
      : installEvt ? '<button class="btn" data-act="install">Install Daylog</button>'
      : isIOS() ? '<p class="muted">On iPhone or iPad: tap Share, then <b>Add to Home Screen</b>.</p>'
      : '<p class="muted">Use your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</p>';
    return `<section class="card">
      <div class="card-head"><div><h2>App and reminders</h2><span class="muted">Daylog opens without internet once it has loaded here once. Turning reminders on is per device; the times sync.</span></div></div>
      <div class="field"><span>Install</span>${install}</div>
      <div class="field"><span>Reminders</span>
        ${perm === 'unsupported' ? '<p class="muted">This browser cannot show notifications.' + (isIOS() && !standalone() ? ' Add Daylog to your Home Screen first, then open it from there.' : '') + '</p>'
          : perm === 'denied' ? '<p class="muted">Notifications are blocked for this site. Allow them in your browser settings, then come back.</p>'
          : remind.on && perm === 'granted' ? '<div class="row"><span class="okline">Reminders are on.</span><button class="btn ghost" data-act="remindTest">Send a test</button><button class="btn ghost" data-act="remindOff">Turn off</button></div>'
          : '<div class="row"><button class="btn" data-act="remindOn">Turn on reminders</button></div>'}
      </div>
      ${perm !== 'unsupported' ? `<div class="two">
        <label class="field"><span>Plan your day at</span><input type="time" data-in="set" data-k="morningAt" value="${db.settings.morningAt}"></label>
        <label class="field"><span>Night review at</span><input type="time" data-in="set" data-k="nightAt" value="${db.settings.nightAt}"></label>
      </div>
      <p class="muted small">Morning note lists today's tasks, deadlines and placement steps. The night one only comes if you haven't reviewed yet. Clear a time to turn that one off. The times sync to all your devices. With phone reminders on (just below), they arrive even when Daylog is closed.</p>` : ''}
    </section>`;
  }

  // ---------- render ----------
  // ---------- steps: typed in, or sent by a phone automation to your private inbox (daylog_steps) ----------
  const STEPS_KEY = 'daylog.stepslog';
  let stepsLog = (() => { try { const v = JSON.parse(localStorage.getItem(STEPS_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })();
  const stepsOf = d => Math.max(peek(d).steps || 0, Number(stepsLog[d]) || 0);
  const fmtSteps = n => n >= 1000 ? (Math.round(n / 100) / 10).toString().replace(/\.0$/, '') + 'k' : String(n);
  async function pullSteps() {
    if (!sync.client || !sync.user) return;
    try {
      const { data, error } = await sync.client.from('daylog_steps').select('day,steps').gte('day', add(today(), -400));
      if (error) return;
      let changed = false;
      for (const r of data || []) if (okDate(r.day) && Number(stepsLog[r.day]) !== r.steps) { stepsLog[r.day] = r.steps; changed = true; }
      if (changed) { try { localStorage.setItem(STEPS_KEY, JSON.stringify(stepsLog)); } catch { /* this visit only */ } render(); }
    } catch { /* table not set up yet */ }
  }

  // ---------- habits that goals and challenges can track: did the day hit it? ----------
  const spentOn = d => db.spend.filter(e => e.date === d).reduce((a, e) => a + e.amt, 0);
  const HABIT = {
    steps: { label: () => `Walk ${fmtSteps(db.settings.stepGoal)} steps`, ok: () => on('steps'), hit: d => stepsOf(d) >= db.settings.stepGoal },
    nosugar: { label: () => 'No sugar', ok: () => true, hit: d => peek(d).nosugar === 'yes' },
    cardio: { label: () => 'Cardio done', ok: () => on('cardio'), hit: d => peek(d).cardio.status === 'done' },
    dsa: { label: () => 'DSA practice', ok: () => true, hit: d => peek(d).tasks.some(t => t.done && (t.topic || t.cat === 'placement')) },
    tasks: { label: () => '80% of tasks', ok: () => true, hit: d => (pct(peek(d)) ?? 0) >= 0.8 },
    sleep: { label: () => 'Sleep 7 hours', ok: () => on('sleep'), hit: d => sleepMins(peek(d)) >= 420 },
    water: { label: () => `${db.settings.waterGoal} glasses of water`, ok: () => on('water'), hit: d => peek(d).water >= db.settings.waterGoal },
    budget: { label: () => 'Spend within budget', ok: () => on('spend'), hit: d => spentOn(d) <= db.settings.budget / 30 },
    diary: { label: () => 'Write the diary', ok: () => true, hit: d => !!peek(d).note.trim() },
    review: { label: () => 'Night review', ok: () => true, hit: d => peek(d).review.done },
    weight: { label: () => 'Log weight', ok: () => on('weight'), hit: d => peek(d).weight > 0 },
  };
  const habitName = k => (HABIT[k] ? HABIT[k].label() : k);
  const hitOn = (k, d) => !!HABIT[k]?.hit(d);
  const activeGoals = () => db.goals.filter(g => !g.done);

  // ---------- morning briefing: one screen to start the day ----------
  // Tara's morning card at the bottom of Focus. It asks you to pick your 3 (picking fills Today's 3 above),
  // with yesterday and what is due soon for context. It goes away at noon or when you tap the button.
  function briefingCard() {
    const t = today(), x = peek(t), h = new Date().getHours();
    if (viewing || x.briefed || h >= 12 || h < 4) return '';
    const y = add(t, -1), yx = peek(y), yDone = yx.tasks.filter(k => k.done), need = 3 - topOf(t).length;
    const soon = deadlineItems().filter(i => diff(i.date, t) >= 0 && diff(i.date, t) <= 3);
    const pickable = openOf(t).filter(k => !x.top3.includes(k.id));
    return `<section class="card brief">
      <div class="card-head"><div><h2>Good morning from ${esc(her())} ✨</h2><span class="muted">${need > 0 ? 'Pick your 3: the three things that would make today a win.' : 'Your 3 are picked. One at a time.'}</span></div></div>
      ${need > 0 ? (pickable.length ? `<div class="picks" role="group" aria-label="Pick your 3">${pickable.slice(0, 8).map(pickChip).join('')}</div>` : '<p class="muted small">Nothing on today’s list yet. Type them in the box above.</p>') : ''}
      <div class="brief-grid">
        <div><h3>Yesterday</h3><p>${yDone.length ? `${yDone.length} task${yDone.length === 1 ? '' : 's'} done${yDone.length ? ': ' + esc(yDone.slice(0, 2).map(k => k.text).join(', ')) + (yDone.length > 2 ? '…' : '') : ''}` : 'No tasks ticked.'}${yx.review.rating ? ` · ★ ${yx.review.rating}` : ''}${on('steps') && stepsOf(y) ? ` · ${fmtSteps(stepsOf(y))} steps` : ''}</p></div>
        <div><h3>Due in the next 3 days</h3>${soon.length ? `<ul class="bdue">${soon.slice(0, 4).map(i => `<li>${esc(i.title)} <span class="muted">· ${rel(i.date).toLowerCase()}</span></li>`).join('')}</ul>` : '<p>Nothing due. Good time to get ahead.</p>'}</div>
      </div>
      <div class="row end"><button class="btn ghost" data-act="briefed">${need > 0 ? 'Later' : 'Got it'}</button></div>
    </section>`;
  }

  // ---------- weekly coach letter (Ask Daylog writes it from your week; saved in db.letters by week start) ----------
  const letterWeek = () => { const t = today(); return wdOf(t) === 0 ? mondayOf(t) : add(mondayOf(t), -7); };   // Sunday: this week; otherwise last week
  const coach = { busy: false, err: '' };
  // ghost: on Focus the letter waits quietly under the Start button instead of competing with it.
  function letterCard(ghost) {
    if (viewing || !sync.on || !sync.user || ai.ok === false) return '';
    const wk = letterWeek(), t = today(), wd = wdOf(t), h = new Date().getHours();
    if (db.letters[wk] || !((wd === 0 && h >= 17) || wd === 1 || wd === 2)) return '';
    return `<section class="card letter-cta"><div class="card-head"><div><h2>${esc(her())} has a letter for you</h2><span class="muted">About your week (${nice(wk, { day: 'numeric', month: 'short' })} – ${nice(add(wk, 6), { day: 'numeric', month: 'short' })}): what went well, what slipped, one experiment for next week.</span></div></div>
      ${coach.err ? `<p class="cap-err" role="alert">${esc(coach.err)}</p>` : ''}
      <div class="row end"><button class="btn${ghost ? ' ghost' : ''}" data-act="writeLetter" data-w="${wk}" ${coach.busy ? 'disabled' : ''}>${coach.busy ? `<span class="spin" aria-hidden="true"></span> ${esc(her())} is writing…` : 'Read my letter'}</button></div></section>`;
  }
  async function writeLetter(wk) {
    if (coach.busy || !okDate(wk)) return;
    const token = (await sync.client?.auth.getSession())?.data?.session?.access_token;
    if (!token) { coach.err = 'Sign in again to write your letter.'; return render(); }
    coach.busy = true; coach.err = ''; render();
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ mode: 'coach', buddy: her(), tone: loving() ? 'loving' : 'friendly', week: wk, messages: [{ role: 'user', content: `Write my weekly letter for ${wk} to ${add(wk, 6)}.` }], data: chatData(), today: today(), weekday: WEEKDAY[wdOf(today())] }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.reply) throw new Error(out.error || 'Could not write the letter. Try again.');
      db.letters[wk] = { text: out.reply, at: new Date().toISOString() }; commit(); go('insights/week', wk);
      toast('Your weekly letter is ready');
    } catch (err) { coach.err = navigator.onLine === false ? 'You are offline.' : err.message; }
    coach.busy = false; render();
  }

  // ---------- Goals: goals linked to habits, challenges, reading list, letters ----------
  const goalDots = g => lastN(7).map(d => { const n = g.habits.filter(k => hitOn(k, d)).length; return `<i class="${n ? (n === g.habits.length ? 'full' : 'part') : ''}" title="${nice(d)}: ${n} of ${g.habits.length}"></i>`; }).join('');
  function challengeDays(c) { return Array.from({ length: c.len }, (_, i) => add(c.start, i)); }
  const chHit = (c, d) => (c.habit === 'custom' ? c.ticks.includes(d) : hitOn(c.habit, d));

  function viewGoals() {
    const t = today(), gs = activeGoals(), doneGs = db.goals.filter(g => g.done);
    const habitOpts = Object.entries(HABIT).filter(([, h]) => h.ok());
    const goalCard = g => {
      const moved = lastN(7).filter(d => g.habits.some(k => hitOn(k, d))).length, left = g.by ? diff(g.by, t) : null;
      return `<li class="goal"><div class="goal-h"><b>${esc(g.title)}</b><span class="muted">${g.by ? (left >= 0 ? `${left} day${left === 1 ? '' : 's'} left` : `${-left} days past`) : 'No deadline'}</span></div>
        <div class="gt-chips">${g.habits.map(k => `<span class="${hitOn(k, t) ? 'on' : ''}">${hitOn(k, t) ? '✓ ' : ''}${esc(habitName(k))}</span>`).join('') || '<span>No habits linked</span>'}</div>
        <div class="goal-f"><span class="gdots" aria-label="Last 7 days">${goalDots(g)}</span><span class="muted">Moved forward ${moved} of the last 7 days</span></div>
        <div class="row end"><button class="mini ghost" data-act="goalDel" data-id="${g.id}">Delete</button><button class="mini ghost" data-act="goalDone" data-id="${g.id}">Achieved</button></div></li>`;
    };
    const chCard = c => {
      const days = challengeDays(c), hits = days.filter(d => d <= t && chHit(c, d)).length, over = add(c.start, c.len - 1) < t, won = hits >= c.len;
      return `<li class="chal"><div class="goal-h"><b>${esc(c.title)}</b><span class="muted">${won ? 'Completed' : over ? `Ended · ${hits} of ${c.len}` : `${hits} of ${c.len} · day ${Math.min(c.len, diff(t, c.start) + 1)}`}</span></div>
        <div class="chal-grid">${days.map(d => { const fut = d > t, hit = !fut && chHit(c, d);
          return c.habit === 'custom' && !fut ? `<button type="button" class="cc ${hit ? 'hit' : 'miss'}${d === t ? ' now' : ''}" data-act="chTick" data-id="${c.id}" data-d="${d}" title="${nice(d)}" aria-pressed="${hit}" aria-label="${nice(d)}: ${hit ? 'done' : 'not done'}"></button>`
            : `<i class="cc ${fut ? 'fut' : hit ? 'hit' : 'miss'}${d === t ? ' now' : ''}" title="${nice(d)}${fut ? '' : hit ? ': done' : ': missed'}"></i>`; }).join('')}</div>
        <div class="row end"><span class="muted small">${c.habit === 'custom' ? 'Tap a day to tick it' : 'Fills in by itself from what you log'}</span><button class="mini ghost" data-act="chDel" data-id="${c.id}">Remove</button></div></li>`;
    };
    return `${mast(`Plan · ${gs.length} of 3 goals${doneGs.length ? ` · ${doneGs.length} achieved` : ''}`, 'Goals', 'What you’re working towards, and the habits that get you there')}
    ${TABS}
    <section class="card"><div class="card-head"><div><h2>Goals</h2><span class="muted">Up to 3 at a time. Link each to the daily habits that move it forward.</span></div></div>
      ${gs.length ? `<ul class="goal-list">${gs.map(goalCard).join('')}</ul>` : emptyState('goals', 'Where are you headed?', 'Try “Crack the placement OA” with DSA practice, or “Lose 4 kg” with steps and no sugar.')}
      ${gs.length < 3 ? `<form class="goal-form" data-form="addGoal">
        <div class="two"><label class="field"><span>Goal</span><input name="title" required maxlength="80" placeholder="Crack the placement OA"></label>
        <label class="field"><span>By</span><input type="date" name="by" min="${t}"></label></div>
        <fieldset class="habit-pick"><legend>Habits that move it forward</legend>${habitOpts.map(([k, h]) => `<label class="hp"><input type="checkbox" name="habits" value="${k}"><span>${esc(h.label())}</span></label>`).join('')}</fieldset>
        <div class="row end"><button class="btn">Add goal</button></div></form>` : ''}
      ${doneGs.length ? `<details class="done-goals"><summary>${doneGs.length} achieved</summary><ul>${doneGs.map(g => `<li><s>${esc(g.title)}</s> <span class="muted">· ${nice(g.done)}</span></li>`).join('')}</ul></details>` : ''}
    </section>
    <section class="card"><div class="card-head"><div><h2>Challenges</h2><span class="muted">30 days of one habit. Fill the calendar, earn the badge.</span></div></div>
      ${db.challenges.length ? `<ul class="goal-list">${[...db.challenges].reverse().map(chCard).join('')}</ul>` : ''}
      <form class="goal-form" data-form="addChallenge"><div class="two">
        <label class="field"><span>Challenge</span><select name="habit">${habitOpts.map(([k, h]) => `<option value="${k}">${esc(h.label())}</option>`).join('')}<option value="custom">Something else…</option></select></label>
        <label class="field"><span>Name (for "something else")</span><input name="title" maxlength="80" placeholder="2 DSA problems a day"></label></div>
        <div class="row end"><button class="btn">Start 30 days</button></div></form>
    </section>
    <section class="card"><div class="card-head"><div><h2>Reading list</h2><span class="muted">Tap a book to move it along: want → reading → finished.</span></div></div>
      ${db.books.length ? `<ul class="books">${db.books.map(b => `<li><button type="button" class="book b-${b.status}" data-act="bookNext" data-id="${b.id}"><b class="bk-t">${esc(b.title)}</b><span>${BOOK[b.status]}</span></button><button class="x" data-act="bookDel" data-id="${b.id}" aria-label="Remove ${esc(b.title)}">×</button></li>`).join('')}</ul>` : ''}
      <form class="inline-add" data-form="addBook"><input name="title" maxlength="120" placeholder="Atomic Habits" aria-label="Book title" required><button class="btn">Add</button></form>
    </section>`;
  }

  // ---------- monthly report card ----------
  function viewReport() {
    const ym = /^\d{4}-\d\d$/.test(state.rmonth || '') ? state.rmonth : today().slice(0, 7);
    const first = ym + '-01', days = []; for (let d = first; d.startsWith(ym) && d <= today(); d = add(d, 1)) days.push(d);
    const label = parse(first).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const act = days.filter(d => didSomething(peek(d))), sl = days.map(d => sleepMins(peek(d))).filter(Boolean), st = days.map(stepsOf).filter(Boolean);
    const tp = days.map(d => pct(peek(d))).filter(p => p != null), md2 = days.map(d => peek(d).mood).filter(Boolean);
    const spent = db.spend.filter(e => e.date.startsWith(ym)).reduce((a, e) => a + e.amt, 0);
    const best = [...days].sort((a, b) => activity(peek(b)) - activity(peek(a)))[0];
    const wts = days.map(d => [d, peek(d).weight]).filter(([, w]) => w > 0);
    const goalsHit = db.goals.filter(g => g.done && g.done.startsWith(ym)), chWon = db.challenges.filter(c => { const ds = challengeDays(c); return ds[ds.length - 1].startsWith(ym) && ds.filter(d => chHit(c, d)).length >= c.len; });
    const tiles = [
      ['Active days', `${act.length} of ${days.length}`],
      ['Tasks done', tp.length ? Math.round(avgOf(tp) * 100) + '%' : '–'],
      on('sleep') && ['Average sleep', sl.length ? fmtHM(Math.round(avgOf(sl))) : '–'],
      on('steps') && ['Average steps', st.length ? fmtSteps(Math.round(avgOf(st))) : '–'],
      checkRule() && ['No-sugar days', String(days.filter(d => peek(d).nosugar === 'yes').length)],
      on('cardio') && ['Cardio sessions', String(days.filter(d => peek(d).cardio.status === 'done').length)],
      on('mood') && ['Average mood', md2.length ? MOOD[Math.round(avgOf(md2))] : '–'],
      on('spend') && ['Spent', `₹${Math.round(spent).toLocaleString('en-IN')}`, `of ₹${db.settings.budget.toLocaleString('en-IN')} budget`],
      on('weight') && wts.length >= 2 && ['Weight', `${wts[wts.length - 1][1]} kg`, `${(w => (w > 0 ? '+' : '') + w)(Math.round((wts[wts.length - 1][1] - wts[0][1]) * 10) / 10)} kg this month`],
    ].filter(Boolean);
    const summary = `Daylog · ${label}\n` + tiles.map(([k, v, sub]) => `${k}: ${v}${sub ? ' (' + sub + ')' : ''}`).join('\n') + (best ? `\nBest day: ${nice(best)}` : '') + (goalsHit.length ? `\nGoals achieved: ${goalsHit.map(g => g.title).join(', ')}` : '');
    state.rsummary = summary;
    return `<div class="datebar mast"><button class="icon" data-act="repMonth" data-n="-1" aria-label="Previous month">‹</button><div class="datebar-mid"><span class="kicker">Insights · Month report</span><h1>${label}</h1></div>${ym < today().slice(0, 7) ? '<button class="icon" data-act="repMonth" data-n="1" aria-label="Next month">›</button>' : '<span class="icon-sp" aria-hidden="true"></span>'}</div>
    ${TABS}
    ${best && activity(peek(best)) ? `<blockquote class="pull"><span class="kicker">The best day</span><a href="#day/${best}">${esc(titleOf(best, peek(best)))}</a>${titleOf(best, peek(best)) === nice(best, LONG) ? '' : `<span class="pull-d">${nice(best, LONG)}</span>`}</blockquote>` : ''}
    <section class="card report"><div class="card-head"><div><h2>The month in numbers</h2><span class="muted">${label}, day by day so far</span></div></div>
      <div class="rgrid">${tiles.map(([k, v, sub]) => `<div><span>${k}</span><b>${esc(v)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`).join('')}</div>
      ${goalsHit.length ? `<p class="rnote"><span class="kicker">Goals achieved</span>${goalsHit.map(g => esc(g.title)).join(', ')}</p>` : ''}
      ${chWon.length ? `<p class="rnote"><span class="kicker">Challenges completed</span>${chWon.map(c => esc(c.title)).join(', ')}</p>` : ''}
      <div class="row end"><button class="btn ghost" data-act="repShare">Share</button></div></section>`;
  }

  // ---------- steps from your phone: private inbox link ----------
  const inbox = { link: '', busy: false, msg: '', has: null };
  const stepsFn = () => cfg.supabaseUrl + '/functions/v1/daylog-steps';
  const sha256hex = async v => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))), b => b.toString(16).padStart(2, '0')).join('');
  function inboxCard() {
    if (!on('steps')) return '';
    if (sync.user && inbox.has === null) { inbox.has = false; sync.client.from('daylog_inbox').select('created_at').maybeSingle().then(({ data, error }) => { inbox.has = error ? 'missing' : !!data; if (state.view === 'settings') render(); }); }
    return `<section class="card" id="steps-inbox"><div class="card-head"><div><h2>Steps from your phone</h2><span class="muted">A private link your phone can send steps to. Once set up, steps fill in by themselves.</span></div></div>
      ${!sync.user ? '<p class="muted">Sign in under Account &amp; family to get your link.</p>'
        : inbox.has === 'missing' ? '<p class="muted">The steps inbox needs its database tables first (see supabase.sql).</p>'
        : inbox.link ? `<p class="muted small">Your link (shown once, keep it private):</p><div class="inbox-link"><code>${esc(inbox.link)}</code><button class="btn ghost" data-act="inboxCopy">Copy</button></div>
            <p class="muted small">Add the day's step count to the end, e.g. <code>…&amp;steps=8432</code>, and have your phone open it each evening. Making a new link turns this one off.</p>`
        : `<div class="row"><button class="btn" data-act="inboxNew" ${inbox.busy ? 'disabled' : ''}>${inbox.has ? 'Make a new link' : 'Get my link'}</button>${inbox.has ? '<span class="okline">Link is active.</span>' : ''}</div>`}
      ${inbox.msg ? `<p class="muted small" role="status">${esc(inbox.msg)}</p>` : ''}
    </section>`;
  }

  // ---------- streak heatmap (like LeetCode): a year of active days, current and longest streak ----------
  // A day counts when you did something (didSomething). Darker squares mean more got done that day.
  const activity = x => x.tasks.filter(t => t.done).length + (x.review.done ? 2 : 0) + (x.note ? 1 : 0) + (x.mood ? 1 : 0) + (x.water ? 1 : 0)
    + (sleepMins(x) ? 1 : 0) + (x.cardio.status ? 1 : 0) + (x.nosugar === 'yes' ? 1 : 0);
  const heatLevel = n => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 7 ? 3 : 4);
  function streakStats() {
    const active = Object.keys(db.days).filter(d => didSomething(peek(d))).sort();
    let best = 0, run = 0, prev = null;
    for (const d of active) { run = prev && diff(d, prev) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
    const yearAgo = add(today(), -364);
    return { current: logStreak(), best, year: active.filter(d => d >= yearAgo && d <= today()).length };
  }
  function heatmapCard() {
    const t = today(), st = streakStats(), start = add(t, -(parse(t).getDay() + 7 * 52));   // a Sunday, 53 columns back
    const cols = [], months = [];
    for (let w = 0, d = start; d <= t; w++) {
      const cells = [];
      for (let i = 0; i < 7; i++, d = add(d, 1)) {
        if (d > t) { cells.push('<i class="hm-x"></i>'); continue; }
        const x = peek(d), on = didSomething(x), n = on ? Math.max(1, activity(x)) : 0;
        if (parse(d).getDate() === 1) months.push([w, parse(d).toLocaleDateString('en-IN', { month: 'short' })]);
        cells.push(`<a class="hm l${heatLevel(n)}" href="#day/${d}" title="${nice(d)}: ${on ? `${n} thing${n === 1 ? '' : 's'} done` : 'nothing logged'}" aria-label="${nice(d)}: ${on ? n + ' done' : 'nothing logged'}"></a>`);
      }
      cols.push(`<div class="hm-col">${cells.join('')}</div>`);
    }
    return `<section class="card heat">
      <div class="heat-line"><b>${st.current}</b><span>day streak</span></div>
      <p class="heat-sub">Best ${st.best} · ${st.year} active day${st.year === 1 ? '' : 's'} this year</p>
      <div class="hm-scroll" data-hm><div class="hm-months">${months.map(([w, m]) => `<span style="grid-column:${w + 1}">${m}</span>`).join('')}</div>
        <div class="hm-grid">${cols.join('')}</div></div>
      <div class="hm-key" aria-hidden="true"><span>Less</span><i class="hm l0"></i><i class="hm l1"></i><i class="hm l2"></i><i class="hm l3"></i><i class="hm l4"></i><span>More</span></div>
    </section>`;
  }

  // ---------- Assistant: ask, plan and change things by typing or talking (private notes are never sent) ----------
  // Answers come from /api/assistant: Haiku for questions, Sonnet for changes and photos, Opus when you ask for it.
  // Changes it suggests are shown as a list in the chat. Nothing happens until you tap Apply, and Apply can be undone.
  const CHAT_KEY = 'daylog.chat', VOICE_KEY = 'daylog.voice', MAX_AI_IMGS = 4;
  const PACE = { calm: 0.95, normal: 1.04, quick: 1.12 };          // how fast she speaks (ElevenLabs speed)
  const okMsg = x => x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string';
  // The chat syncs with your other devices as one private row ("private:chat"), which family can never read.
  // Every message has an id and a time, so two devices' chats merge in order; "cleared" hides everything older (New chat).
  const CHAT_MAX = 60;
  const stampMsgs = list => list.map((m, i) => ({ ...m, id: typeof m.id === 'string' && /^[\w-]{1,24}$/.test(m.id) ? m.id : 'c' + uid() + i, at: Number.isFinite(m.at) ? m.at : Date.now() - (list.length - i) }));
  const cleanChat = (v, cleared) => stampMsgs((Array.isArray(v) ? v : []).filter(okMsg)).filter(m => m.at > (cleared || 0)).sort((a, b) => a.at - b.at).slice(-CHAT_MAX);
  const chat = (() => { let m = []; try { m = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]'); } catch { m = []; }
    const cleared = Number(m?.cleared) || 0;
    return { msgs: cleanChat(Array.isArray(m) ? m : m?.msgs, cleared), cleared, busy: false, err: '', text: '', left: null, imgs: [], undo: null, listening: false, tap: null, phone: new Set() }; })();
  // A tab another tab wiped (sign-out or account switch) must not write the old account's chat back for the next person.
  const saveChatLocal = () => { if (wipedHere()) return; try { localStorage.setItem(CHAT_KEY, JSON.stringify({ msgs: chat.msgs, cleared: chat.cleared })); } catch { /* this visit only */ } };
  const saveChat = () => {
    chat.msgs = stampMsgs(chat.msgs).slice(-CHAT_MAX);
    if (!wipedHere()) try { localStorage.setItem(CHAT_KEY, JSON.stringify({ msgs: chat.msgs, cleared: chat.cleared })); } catch { /* this visit only */ }
    touch();
  };
  // Two devices' chats: every message from both, in time order. For the same message, the side where its
  // suggested changes were applied or skipped wins over one still waiting.
  const mergeChat = (a, b, cleared) => {
    const by = new Map();
    for (const m of [...a, ...b]) { const o = by.get(m.id); if (!o || (o.state === 'open' && m.state && m.state !== 'open')) by.set(m.id, m); }
    return cleanChat([...by.values()], cleared);
  };
  // Per-device voice settings: how replies come back, what the mic listens for, and the ElevenLabs voice.
  const voice = (() => { let v = {}; try { v = JSON.parse(localStorage.getItem(VOICE_KEY) || '{}') || {}; } catch { v = {}; }
    return { mode: ['text', 'voice', 'both'].includes(v.mode) ? v.mode : 'text', lang: v.lang === 'hi-IN' ? 'hi-IN' : 'en-IN', id: typeof v.id === 'string' ? v.id.slice(0, 40) : '', pace: Object.hasOwn(PACE, v.pace) ? v.pace : 'normal' }; })();
  const saveVoice = () => { try { localStorage.setItem(VOICE_KEY, JSON.stringify(voice)); } catch { /* this visit only */ } };
  const CHAT_IDEAS = ['How am I doing this week?', 'Give me a quick summary of today', 'Am I on track with my goals?', 'Move my unfinished tasks to tomorrow', 'Motivate me, I feel lazy today', 'What should I focus on tomorrow?'];
  const MODEL_NAME = { haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus' };
  // Her name: Tara unless renamed in her settings (synced with your other devices).
  function her() { return db.settings.buddy || 'Tara'; }
  // How she talks: a friendly coach unless you pick the affectionate voice in her settings.
  const loving = () => db.settings.tone === 'loving';
  // Whether this account may use her AI chat (the server decides, see api/_auth.mjs). null = not known yet.
  const ai = { ok: null, uid: '' };
  async function aiCheck() {
    const uid = sync.user?.id; if (!uid || (ai.uid === uid && ai.ok !== null)) return;
    ai.uid = uid; ai.ok = null;
    try {
      const token = (await sync.client.auth.getSession())?.data?.session?.access_token; if (!token) return;
      const r = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: '{"status":true}' });
      if (sync.user?.id !== uid) return;
      ai.ok = r.ok ? true : r.status === 403 || r.status === 503 ? false : null;
      if (ai.ok === false) render();
    } catch { /* offline: asked again next time */ }
  }
  const MIC_ICO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
  const SPEAK_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';

  // How many times a task has been carried to the next day: each copy's src is the task it came from on its "from" day.
  // The cap guards against a src loop in bad data.
  function timesMoved(d, k) {
    let n = 0, cur = k, cd = d;
    while (cur.src && n < 60) {
      const pd = cur.from || add(cd, -1), p = peek(pd).tasks.find(x => x.id === cur.src);
      if (!p) break;
      n++; cur = p; cd = pd;
    }
    return n;
  }
  // A short summary Tara can lean on without counting through every day herself.
  function chatDigest(t) {
    const overdue = deadlines().filter(({ t: k }) => k.due < t).slice(0, 20).map(({ d, t: k }) => ({ id: k.id, date: d, text: k.text, due: k.due }));
    const movedOften = [];
    for (let i = -14; i <= 30; i++) {
      const d = add(t, i); if (!db.days[d]) continue;
      for (const k of openOf(d)) { const n = timesMoved(d, k); if (n >= 3) movedOften.push({ id: k.id, date: d, text: k.text, timesMoved: n }); }
    }
    const focusMins7 = {};
    for (let i = 6; i >= 0; i--) { const d = add(t, -i); focusMins7[d] = deepMins(d); }
    // Done rate per weekday over the last 8 weeks; a task carried to the next day counts as not done that day.
    const byWd = WEEKDAY.map(() => ({ done: 0, total: 0 }));
    for (let i = 1; i <= 56; i++) {
      const d = add(t, -i); if (!db.days[d]) continue;
      const c = counted(peek(d)), w = byWd[wdOf(d)];
      w.total += c.length; w.done += c.filter(k => k.done).length;
    }
    return {
      overdue, movedOften: movedOften.slice(0, 20), focusMins7,
      revisionsDue: db.problems.filter(p => p.next && p.next <= t).slice(0, 30).map(p => ({ id: p.id, name: p.name, due: p.next })),
      doneRateByWeekday: Object.fromEntries(byWd.map((w, i) => [WEEKDAY[i], w.total ? `${w.done}/${w.total}` : 'no tasks'])),
    };
  }
  // A compact copy of your data for the assistant: everything except private notes (db.priv) and photos.
  // Tasks, events and placements carry their ids so the assistant can point at the exact one to change.
  // Full detail for the last 14 days and the next 30; older days are a one-line summary, and the oldest go first
  // until the whole thing is under CHAT_BUDGET characters, so a long diary never makes every request fail.
  const CHAT_BUDGET = 150000;
  function chatData() {
    const t = today(), from = add(t, -150), near = add(t, -14), days = {};
    for (const d of Object.keys(db.days).sort()) {
      if (d < from || d > add(t, 30)) continue;
      const x = peek(d), o = {};
      if (d < near) {
        const c = counted(x);
        if (c.length) { o.done = c.filter(k => k.done).length; o.total = c.length; }
        if (x.mood) o.mood = MOOD[x.mood];
        if (x.sleep.bed || x.sleep.wake) o.sleep = x.sleep;
        if (x.note) o.diary = x.note.slice(0, 200);
        if (Object.keys(o).length) days[d] = o;
        continue;
      }
      if (x.title) o.title = x.title;
      const tasks = x.tasks.filter(k => !k.dropped).map(k => ({ id: k.id, text: k.text, cat: k.cat, done: k.done, ...(k.due ? { due: k.due } : {}), ...(k.time ? { time: k.time } : {}), ...(k.mins ? { mins: k.mins } : {}), ...(k.spent ? { spentMins: k.spent } : {}), ...(k.moved ? { movedToNextDay: true } : {}) }));
      if (tasks.length) o.tasks = tasks;
      if (x.water) o.water = x.water;
      if (x.sleep.bed || x.sleep.wake) o.sleep = x.sleep;
      if (x.cardio.status) o.cardio = CARDIO[x.cardio.status];
      const meals = Object.fromEntries(Object.entries(x.meals).filter(([, v]) => v).map(([k, v]) => [MEALS[k], v]));
      if (Object.keys(meals).length) o.meals = meals;
      if (x.dietOk) o.diet = DIET[x.dietOk];
      if (x.nosugar) o.noSugar = x.nosugar === 'yes';
      if (x.mood) o.mood = MOOD[x.mood];
      if (x.note) o.diary = x.note;
      if (x.review.done || x.review.well || x.review.fix) o.review = { done: x.review.done, wentWell: x.review.well, fixTomorrow: x.review.fix, rating: x.review.rating };
      if (x.blocks.length) o.extraTimes = x.blocks.map(b => `${b.name} ${b.from}-${b.to}`);
      if (stepsOf(d)) o.steps = stepsOf(d);
      if (x.weight) o.weightKg = x.weight;
      if (x.focus) o.focusOfTheDay = x.focus;
      if (x.review.grateful) o.gratefulFor = x.review.grateful;
      if (Object.keys(o).length) days[d] = o;
    }
    const spend = db.spend.filter(e => e.date >= from).map(e => ({ date: e.date, item: e.item, amount: e.amt, category: SPEND[e.cat] || e.cat, ...(e.sub ? { sub: e.sub } : {}), ...(e.worth ? { worth: WORTH[e.worth] } : {}) }));
    const st = streakStats(), tx = peek(t);
    const out = {
      name: db.settings.name || undefined, waterGoalGlasses: db.settings.waterGoal, monthlyBudget: db.settings.budget,
      // Focus: today's 3 (what matters most today) and the reason behind it all, in their own words
      today: { top3: topOf(t).map(k => ({ id: k.id, text: k.text, done: k.done })), why: db.settings.why || undefined, nightReviewDone: tx.review.done || undefined },
      digest: chatDigest(t),
      streaks: { currentDays: st.current, longestDays: st.best, noSugarDaysInARow: sugarStreak() },
      days, events: db.events.map(e => ({ id: e.id, date: e.date, ...(e.end ? { end: e.end } : {}), title: e.title, type: EVT[e.type] })),
      placements: db.apps.map(a => ({ id: a.id, company: a.company, role: a.role, status: JOB[a.status], next: a.next, nextDate: a.nextDate, applied: a.applied })),
      reminders: db.reminders.filter(r => r.date >= t).map(r => ({ id: r.id, date: r.date, time: r.time, text: r.text })),
      problemLog: db.problems.slice(-80).map(p => ({ id: p.id, name: p.name, difficulty: DIFF[p.diff], topic: db.topics.find(x => x.id === p.topic)?.name, revisions: p.reps, nextRevision: p.next || (p.reps >= REVISE.length ? 'mastered' : undefined) })),
      dsaTopics: db.topics.map(x => x.name), routines: db.routines.map(r => ({ text: r.text, cat: r.cat, days: r.days.map(n => WEEKDAY[n]), ...(r.time ? { time: r.time } : {}), ...(r.mins ? { mins: r.mins } : {}) })),
      timetable: db.basics.map(b => ({ name: b.name, mins: b.mins, ...(b.from ? { usual: `${b.from}-${b.to}` } : {}) })),
      dietPlan: { byWeekday: Object.fromEntries(Object.entries(db.diet.week).map(([w, m]) => [WEEKDAY[w], Object.fromEntries(Object.entries(m).filter(([, v]) => v).map(([k, v]) => [MEALS[k], v]))])),
        times: Object.fromEntries(Object.entries(db.diet.times).map(([k, v]) => [MEALS[k], v.from + (v.to ? '-' + v.to : '')])), rule: db.diet.rule },
      expenses: spend, weekNotes: db.weeks, stepGoal: db.settings.stepGoal,
      goals: db.goals.map(g => ({ title: g.title, by: g.by, habits: g.habits.map(habitName), achieved: g.done || undefined })),
      challenges: db.challenges.map(c => ({ title: c.title, start: c.start, days: c.len, doneDays: challengeDays(c).filter(d => d <= today() && chHit(c, d)).length })),
      books: db.books.map(b => ({ title: b.title, status: BOOK[b.status] })),
    };
    // Over budget: drop the oldest days first, then the oldest expenses. Sizes are counted per item so this
    // stays one pass instead of re-encoding everything after each drop.
    let size = JSON.stringify(out).length;
    for (const d of Object.keys(days)) {
      if (size < CHAT_BUDGET) break;
      size -= JSON.stringify(days[d]).length + d.length + 4; delete days[d];
    }
    while (size >= CHAT_BUDGET && spend.length) size -= JSON.stringify(spend.shift()).length + 1;
    return JSON.stringify(out);
  }

  // Safe tiny markdown for replies: escape first, then **bold**, bullets and line breaks.
  const md = text => esc(text).split(/\n{2,}/).map(par => {
    const lines = par.split('\n'), bullets = lines.every(l => /^\s*([-*•]|\d+\.)\s+/.test(l));
    const b = v => v.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    return bullets ? `<ul>${lines.map(l => `<li>${b(l.replace(/^\s*([-*•]|\d+\.)\s+/, ''))}</li>`).join('')}</ul>` : `<p>${b(lines.join('<br>'))}</p>`;
  }).join('');

  // ----- suggested changes: how each one reads, whether it can be applied, and applying it -----
  const WD_KEY = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const dOk = d => (okDate(d) ? nice(d) : 'no date');
  const spendKey = c => { const k = String(c || '').trim().toLowerCase(); return Object.keys(SPEND).find(s => s === k || SPEND[s].toLowerCase() === k) || String(c || '').trim() || 'other'; };
  const healthText = x => [x.water > 0 ? `${x.water} glass${x.water === 1 ? '' : 'es'} of water` : '', MOOD[x.mood] ? `Mood: ${MOOD[x.mood]}` : '',
    okClock(x.bed) || okClock(x.wake) ? `Slept ${x.bed || '?'}–${x.wake || '?'}` : '', CARDIO[x.cardio] ? `Cardio: ${CARDIO[x.cardio]}` : '',
    x.steps > 0 ? `${fmtSteps(x.steps)} steps` : '', x.weight > 0 && x.weight < 400 ? `${x.weight} kg` : ''].filter(Boolean).join(' · ');
  // The task an edit points at: on the day given, or (if the date is off) wherever that id lives.
  function locate(op) {
    if (!op.id) return null;
    if (okDate(op.date) && db.days[op.date] && peek(op.date).tasks.some(t => t.id === op.id)) return op.date;
    return Object.keys(db.days).find(d => peek(d).tasks.some(t => t.id === op.id)) || null;
  }
  const TASK_OPS = new Set(['edit_task', 'move_task', 'delete_task', 'complete_task']);
  const WDN = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  // Weekdays for a repeat: a list like ["mon","wed"] or a word like "daily" / "weekdays".
  const repeatDays = op => { const k = str(op.repeat).trim(); if (DAYSETS[k]) return DAYSETS[k];
    const v = (Array.isArray(op.days) ? op.days : str(op.days).split(/[ ,]+/)).map(w => WDN[str(w).slice(0, 3).toLowerCase()]).filter(n => n != null);
    return [...new Set(v)].sort((a, b) => a - b); };
  const daysText = ds => (Object.entries(DAYSETS).find(([, v]) => v.join() === ds.join())?.[0] ? REPEAT[Object.entries(DAYSETS).find(([, v]) => v.join() === ds.join())[0]] : ds.map(n => WEEKDAY[n]).join(', '));
  // { main, where, ok } for one suggested change.
  function opView(op) {
    const a = op.action, txt = s => str(s).trim();
    if (TASK_OPS.has(a)) {
      const d = locate(op), t = d && peek(d).tasks.find(k => k.id === op.id);
      if (!t) return { main: txt(op.text) || 'A task', where: "Can't find this task any more", ok: false };
      if (a === 'edit_task') {
        const parts = [txt(op.text) && txt(op.text) !== t.text ? `rename to "${txt(op.text)}"` : '', CATS[op.cat] && op.cat !== t.cat ? CATS[op.cat] : '',
          op.due === 'none' ? 'no due date' : okDate(op.due) ? 'due ' + nice(op.due) : '', okMins(op.mins) ? op.mins + ' min' : '', op.time === 'none' ? 'no time' : okClock(op.time) ? 'at ' + fmtClock(op.time) : ''].filter(Boolean);
        return { main: t.text, where: `Change (${short(d)}): ${parts.join(', ') || 'nothing'}`, ok: parts.length > 0 };
      }
      if (a === 'move_task') return { main: t.text, where: okDate(op.to) ? `Move · ${short(d)} → ${nice(op.to)}` : 'Move · no new day given', ok: okDate(op.to) && op.to !== d };
      if (a === 'delete_task') return { main: t.text, where: `Delete · ${nice(d)}`, ok: true };
      return { main: t.text, where: `${op.done === false ? 'Mark not done' : 'Mark done'} · ${short(d)}`, ok: true };
    }
    switch (a) {
      case 'add_task': return { main: txt(op.text), where: `Add task · ${dOk(op.date)}${okClock(op.time) ? ' at ' + fmtClock(op.time) : ''}${okDate(op.due) ? ' · due ' + nice(op.due) : ''} · ${CATS[op.cat] || 'Personal'}`, ok: okDate(op.date) && !!txt(op.text) };
      case 'add_block': return { main: txt(op.title), where: `Time block · ${dOk(op.date)} · ${okClock(op.from) ? fmtClock(op.from) : '?'}–${okClock(op.until) ? fmtClock(op.until) : '?'}`, ok: okDate(op.date) && !!txt(op.title) && okClock(op.from) && okClock(op.until) && op.from !== op.until };
      case 'add_routine': { const ds = repeatDays(op); return { main: txt(op.text), where: `Repeats · ${ds.length ? daysText(ds) : 'no days given'}${okClock(op.time) ? ' at ' + fmtClock(op.time) : ''} · ${CATS[op.cat] || 'Personal'}`, ok: !!txt(op.text) && ds.length > 0 }; }
      case 'add_reminder': return { main: txt(op.text), where: `Reminder · ${dOk(op.date)} at ${okClock(op.time) ? fmtClock(op.time) : '?'}`, ok: okDate(op.date) && okClock(op.time) && !!txt(op.text) };
      case 'delete_reminder': { const r = db.reminders.find(k => k.id === op.id); return r ? { main: r.text, where: `Delete reminder · ${nice(r.date)} ${fmtClock(r.time)}`, ok: true } : { main: txt(op.text) || 'A reminder', where: "Can't find this reminder any more", ok: false }; }
      case 'log_problem': return { main: txt(op.title), where: `Problem log · ${DIFF[op.diff] || 'Medium'}${db.topics.find(x => x.id === topicId(op.topic))?.name ? ' · ' + db.topics.find(x => x.id === topicId(op.topic)).name : ''} · first revision ${nice(add(today(), REVISE[0]))}`, ok: !!txt(op.title) };
      case 'revise_problem': { const p = db.problems.find(k => k.id === op.id); return p ? { main: p.name, where: 'Problem log · mark revised', ok: true } : { main: txt(op.title) || 'A problem', where: "Can't find this problem", ok: false }; }
      case 'add_deadline': return { main: txt(op.title), where: `Deadline board · ${dOk(op.date)} · ${op.type === 'eval' ? EVT.eval : EVT.deadline}`, ok: okDate(op.date) && !!txt(op.title) };
      case 'add_event': return { main: txt(op.title), where: `Calendar · ${dOk(op.date)}${okDate(op.end) ? ' – ' + nice(op.end) : ''} · ${EVT[op.type] && !['deadline', 'eval'].includes(op.type) ? EVT[op.type] : EVT.other}`, ok: okDate(op.date) && !!txt(op.title) };
      case 'delete_event': { const e = db.events.find(k => k.id === op.id); return e ? { main: e.title, where: `Delete from calendar · ${nice(e.date)}`, ok: true } : { main: txt(op.title) || 'An event', where: "Can't find this event any more", ok: false }; }
      case 'add_expense': return { main: `${txt(op.item) || 'Expense'} · ₹${Number(op.amt) || 0}`, where: `Expenses · ${dOk(op.date)} · ${SPEND[spendKey(op.spendCat)] || spendKey(op.spendCat)}`, ok: okDate(op.date) && Number(op.amt) > 0 };
      case 'log_meal': return { main: txt(op.text), where: `${MEALS[op.meal] || 'Meal'} · ${dOk(op.date)}`, ok: okDate(op.date) && Object.hasOwn(MEALS, op.meal) && !!txt(op.text) };
      case 'log_health': { const h = healthText(op); return { main: h || 'Health', where: `Health · ${dOk(op.date)}`, ok: okDate(op.date) && !!h }; }
      case 'add_diary': return { main: txt(op.text), where: `${op.private ? 'Private note' : 'Diary'} · ${dOk(op.date)}`, ok: okDate(op.date) && !!txt(op.text) };
      case 'add_job': return { main: `${txt(op.company)}${txt(op.role) ? ' · ' + txt(op.role) : ''}`, where: `Placements · ${JOB[op.status] || 'To apply'}${txt(op.next) ? ' · next: ' + txt(op.next) : ''}${okDate(op.nextDate) ? ' · ' + nice(op.nextDate) : ''}`, ok: !!txt(op.company) };
      case 'update_job': { const j = db.apps.find(k => k.id === op.id); return j ? { main: j.company, where: `Placements · ${[JOB[op.status], txt(op.next) ? 'next: ' + txt(op.next) : '', okDate(op.nextDate) ? nice(op.nextDate) : ''].filter(Boolean).join(' · ') || 'no change'}`, ok: !!(JOB[op.status] || txt(op.next) || okDate(op.nextDate)) } : { main: txt(op.company) || 'A placement', where: "Can't find this placement", ok: false }; }
      case 'set_diet_day': return { main: txt(op.text), where: `Diet plan · every ${WEEKDAY[WD_KEY[op.weekday]] || '?'} · ${MEALS[op.meal] || '?'}`, ok: WD_KEY[op.weekday] != null && Object.hasOwn(MEALS, op.meal) && !!txt(op.text) };
      case 'set_meal_time': return { main: `${MEALS[op.meal] || 'Meal'} ${okClock(op.from) ? clock12(op.from) : '?'}${okClock(op.until) ? '–' + clock12(op.until) : ''}`, where: 'Meal reminder time', ok: Object.hasOwn(MEALS, op.meal) && okClock(op.from) };
      case 'set_rule': return { main: txt(op.rule), where: 'Diet rule · repeated with every meal reminder', ok: !!txt(op.rule) };
      case 'add_goal': return { main: txt(op.title), where: `Goals${okDate(op.by) ? ' · by ' + nice(op.by) : ''}`, ok: !!txt(op.title) && db.goals.length < 12 };
      case 'add_book': return { main: txt(op.title), where: `Reading list · ${BOOK[op.bookStatus] || BOOK.want}`, ok: !!txt(op.title) };
      default: return { main: a, where: "Daylog can't do this one yet", ok: false };
    }
  }

  // Applies one change that opView said is ok. Returns true when something changed.
  function applyOp(op) {
    const a = op.action, txt = s => str(s).trim(), both = (x, y, sep = '\n\n') => (x && y ? x + sep + y : x || y);
    if (TASK_OPS.has(a)) {
      const d = locate(op), t = d && findTask(d, op.id); if (!t) return false;
      if (a === 'edit_task') {
        if (txt(op.text)) t.text = txt(op.text).slice(0, 200);
        if (CATS[op.cat]) t.cat = op.cat;
        if (op.due === 'none') delete t.due; else if (okDate(op.due)) t.due = op.due;
        if (okMins(op.mins)) t.mins = op.mins;
        if (op.time === 'none') delete t.time; else if (okClock(op.time)) t.time = op.time;
        return true;
      }
      if (a === 'delete_task') { const x = day(d); x.tasks = dropWhere(x.tasks, k => k.id !== t.id); return true; }
      if (a === 'complete_task') {
        const done = op.done !== false; if (t.done === done) return true;
        setDone(d, t, done);   // same path as ticking it yourself, so revisions and carried copies stay right
        return true;
      }
      // Move to tomorrow = the usual "carry" (it shows as moved in the review); any other day is a plain move.
      if (!okDate(op.to) || op.to === d) return false;
      if (op.to === add(d, 1) && !t.done && !t.moved) return carryTask(d, t) || true;
      const x = day(d); x.tasks = dropWhere(x.tasks, k => k.id !== t.id);
      const { moved, dropped, src, from, ...rest } = t;
      day(op.to).tasks.push({ ...rest, id: uid() });
      return true;
    }
    switch (a) {
      case 'add_task': { const t = cleanTask({ id: uid(), text: txt(op.text).slice(0, 200), cat: op.cat, due: op.due, mins: op.mins, time: op.time }, 0); if (!t?.text) return false; day(op.date).tasks.push(t); return true; }
      case 'add_block': { const y = day(op.date); y.blocks = [...y.blocks, { id: 'x' + uid(), name: txt(op.title).slice(0, 40), from: op.from, to: op.until }].slice(0, 12); return true; }
      case 'add_routine': {
        const ds = repeatDays(op); if (!ds.length) return false;
        const r = cleanRoutines([{ id: uid(), text: txt(op.text).slice(0, 140), cat: op.cat, days: ds, start: today(), mins: op.mins, time: op.time }])[0]; if (!r) return false;
        db.routines.push(r); applyRoutines(today());
        return true;
      }
      case 'add_reminder': { const r = cleanReminders([{ id: 'r' + uid(), text: op.text, date: op.date, time: op.time }])[0]; if (!r) return false; db.reminders.push(r); return true; }
      case 'delete_reminder': { const n = db.reminders.length; db.reminders = dropWhere(db.reminders, k => k.id !== op.id); return db.reminders.length < n; }
      case 'log_problem': { const topic = topicId(op.topic);
        db.problems.push({ id: 'p' + uid(), name: txt(op.title).slice(0, 100), diff: pick(op.diff, DIFF) || 'medium', reps: 0, added: today(), next: add(today(), REVISE[0]),
          ...(cleanUrl(op.link) ? { link: cleanUrl(op.link) } : {}), ...(topic ? { topic } : {}) }); return true; }
      case 'revise_problem': { if (!db.problems.some(k => k.id === op.id)) return false; revised(op.id);
        for (const [dd, y] of Object.entries(db.days)) for (const t of y.tasks || []) if (t.pid === op.id && !t.done && !t.moved && !t.dropped) { t.done = true; dirty.add('day:' + dd); } return true; }
      case 'add_deadline': case 'add_event': {
        const type = a === 'add_deadline' ? (op.type === 'eval' ? 'eval' : 'deadline') : (['holiday', 'home', 'other'].includes(op.type) ? op.type : 'other');
        const e = cleanEvents([{ id: uid(), date: op.date, end: a === 'add_event' ? op.end : '', title: txt(op.title).slice(0, 140), type }])[0];
        if (!e?.title) return false; db.events.push(e); return true;
      }
      case 'delete_event': { const n = db.events.length; db.events = dropWhere(db.events, k => k.id !== op.id); return db.events.length < n; }
      case 'add_expense': { const e = cleanSpend([{ id: uid(), date: op.date, item: txt(op.item) || 'Expense', amt: op.amt, cat: spendKey(op.spendCat), sub: op.sub }])[0]; if (!e) return false; db.spend.push(e); return true; }
      case 'log_meal': { const y = day(op.date); y.meals[op.meal] = both(y.meals[op.meal], txt(op.text), '; '); return true; }
      case 'log_health': {
        const y = day(op.date);
        if (op.water > 0) y.water = Math.min(30, Math.round(op.water));
        if (MOOD[op.mood]) y.mood = op.mood;
        if (okClock(op.bed)) y.sleep.bed = op.bed;
        if (okClock(op.wake)) y.sleep.wake = op.wake;
        if (CARDIO[op.cardio]) y.cardio.status = op.cardio;
        if (op.steps > 0) y.steps = num(Math.round(op.steps), 0, 200000, 0);
        if (op.weight > 0 && op.weight < 400) y.weight = Math.round(op.weight * 10) / 10;
        return true;
      }
      case 'add_diary': { const t = txt(op.text); if (op.private) db.priv[op.date] = both(db.priv[op.date] || '', t).slice(0, 20000); else { const y = day(op.date); y.note = both(y.note, t); } return true; }
      case 'add_job': { const j = cleanApps([{ id: uid(), company: op.company, role: op.role, status: op.status, next: op.next, nextDate: op.nextDate, updated: today(), ...(op.status && op.status !== 'todo' ? { applied: today() } : {}) }])[0]; if (!j) return false; db.apps.push(j); return true; }
      case 'update_job': {
        const j = db.apps.find(k => k.id === op.id); if (!j) return false;
        if (JOB[op.status]) { j.status = op.status; if (op.status !== 'todo' && !j.applied) j.applied = today(); }
        if (txt(op.next)) j.next = txt(op.next).slice(0, 80);
        if (okDate(op.nextDate)) j.nextDate = op.nextDate;
        j.updated = today(); return true;
      }
      case 'set_diet_day': { const w = WD_KEY[op.weekday]; db.diet.week[w] = { ...mealsOf(db.diet.week[w]), [op.meal]: txt(op.text).slice(0, 400) }; return true; }
      case 'set_meal_time': db.diet.times[op.meal] = { from: op.from, ...(okClock(op.until) && op.until !== op.from ? { to: op.until } : {}) }; return true;
      case 'set_rule': db.diet.rule = txt(op.rule).slice(0, 120); return true;
      case 'add_goal': { const g = cleanGoals([{ id: uid(), title: op.title, by: op.by, start: today(), habits: [] }])[0]; if (!g) return false; db.goals.push(g); return true; }
      case 'add_book': { const b = cleanBooks([{ id: uid(), title: op.title, status: op.bookStatus }])[0]; if (!b) return false; db.books.push(b); return true; }
      default: return false;
    }
  }

  // Saves the notes she chose to remember (skipping ones she already has). Returns the new notes as { id, text }.
  function remember(notes) {
    const have = new Set(db.memories.map(m => m.text.toLowerCase())), added = [];
    for (const n of Array.isArray(notes) ? notes : []) {
      const text = str(n).trim().slice(0, 200); if (!text || have.has(text.toLowerCase())) continue;
      const m = { id: uid(), text, at: today() }; db.memories.push(m); added.push({ id: m.id, text }); have.add(text.toLowerCase());
    }
    if (added.length) { db.memories = cleanMemories(db.memories); save(); }
    return added;
  }
  const learnedHtml = m => (m.learned?.length ? `<div class="learned">${m.learned.filter(l => db.memories.some(x => x.id === l.id)).map(l => `<span>💭 ${esc(l.text)}<button type="button" data-act="memForget" data-id="${esc(l.id)}" aria-label="Forget this">×</button></span>`).join('')}</div>` : '');

  // The list of suggested changes under a reply: tick boxes and Apply while open, a summary once applied.
  function opsCard(m, i) {
    const open = m.state === 'open', off = new Set(m.off || []);
    const rows = m.ops.map((op, j) => {
      const v = opView(op), on = v.ok && !off.has(j);
      const priv = open && op.action === 'add_diary' ? `<button class="cap-priv${op.private ? ' on' : ''}" data-act="opPriv" data-i="${i}" data-j="${j}" aria-pressed="${!!op.private}" title="Private notes are never shown to family or sent to the assistant">${LOCK_ICO} Private</button>` : '';
      const box = open ? `<input type="checkbox" data-act="opKeep" data-i="${i}" data-j="${j}" ${on ? 'checked' : ''} ${v.ok ? '' : 'disabled'}>` : `<span class="op-mark" aria-hidden="true">${m.state === 'applied' && on ? '✓' : '–'}</span>`;
      return `<li class="cap-row${on ? '' : ' off'}"><label>${box}<span class="cap-main">${esc(v.main || '—')}</span><span class="cap-where">${esc(v.where)}</span></label>${priv}</li>`;
    }).join('');
    const n = open ? m.ops.filter((op, j) => !off.has(j) && opView(op).ok).length : 0;
    const foot = open
      ? `<div class="row end"><button type="button" class="btn ghost" data-act="opSkip" data-i="${i}">Not now</button><button type="button" class="btn accent" data-act="opApply" data-i="${i}" ${n ? '' : 'disabled'}>Apply ${n} change${n === 1 ? '' : 's'}</button></div>`
      : `<p class="op-state">${m.state === 'applied' ? `Applied ${m.done || ''} change${m.done === 1 ? '' : 's'}` : 'Not applied'}${m.state === 'applied' && chat.undo?.i === i ? ` · <button type="button" class="linkbtn" data-act="opUndo">Undo</button>` : ''}</p>`;
    return `<div class="ops${open ? '' : ' closed'}"><span class="kicker">${open ? 'Edits suggested' : m.state === 'applied' ? 'Edits applied' : 'Edits suggested'}</span>${open ? `<p class="ops-head">Untick anything you don't want. Nothing changes until you tap Apply.</p>` : ''}<ul>${rows}</ul>${foot}</div>`;
  }

  function msgHtml(m, i) {
    if (m.role === 'user') return `<div class="msg me">${esc(m.content).replace(/\n/g, '<br>')}${m.photos ? `<span class="msg-ph">${CAM_ICO} ${m.photos} photo${m.photos === 1 ? '' : 's'}</span>` : ''}</div>`;
    const text = m.content ? md(m.content) : '';
    const body = text && voice.mode === 'voice' ? `<details class="msg-text"><summary>Show text</summary>${text}</details>` : text;
    const play = !m.content ? '' : chat.tap === i ? `<button type="button" class="msg-tap" data-act="aiSay" data-i="${i}">${SPEAK_ICO} Tap to hear ${esc(her())}</button>`
      : `<button type="button" class="msg-play" data-act="aiSay" data-i="${i}" aria-label="Play this reply out loud">${SPEAK_ICO}<span>${voice.mode === 'voice' ? 'Play' : ''}</span></button>${chat.phone.has(i) ? '<span>phone voice</span>' : ''}`;
    return aiRow(i === 0 || chat.msgs[i - 1].role === 'assistant' ? false : true, `${body}${m.ops?.length ? opsCard(m, i) : ''}${learnedHtml(m)}<div class="msg-foot">${play}${m.model ? `<span>${MODEL_NAME[m.model] || ''}</span>` : ''}</div>`);
  }
  // Tara writes letters: no bubble, a rose margin rule, and her name and avatar only on the first note of a run.
  const aiRow = (first, inner, cls = '') => `<div class="msg-row ai${first ? ' first' : ''}">${first ? taraAv(28) : '<span class="av-sp" aria-hidden="true"></span>'}<div class="msg ai${cls ? ' ' + cls : ''}">${first ? `<span class="byline">${esc(her())}</span>` : ''}${inner}</div></div>`;

  // Puts everything back as it was before the last Apply (this visit only).
  function undoOps() {
    const u = chat.undo; if (!u) return;
    db = cleanDb(JSON.parse(u.before)); chat.undo = null;
    const m = chat.msgs[u.i]; if (m) { m.state = 'open'; delete m.done; }
    saveChat(); commit(); toast('Undone');
  }

  // Tara's check-in: one line from her about today, worked out on this device (no AI call).
  function taraLine(named = true) {
    const t = today(), x = peek(t), c = counted(x), left = c.filter(k => !k.done && !k.moved), h = new Date().getHours();
    const who = named ? db.settings.name.trim().split(' ')[0] : '', hi = who ? `, ${who}` : '', st = logStreak();
    const soon = deadlineItems().filter(i => diff(i.date, t) >= 0 && diff(i.date, t) <= 1).sort((p, q) => p.date.localeCompare(q.date))[0];
    const noDiary = Object.keys(db.days).length > 3 && [0, 1, 2].every(n => !peek(add(t, -n)).note.trim());
    if (c.length && !left.length) return `Every task done today${hi}. ${loving() ? "I'm so proud of you 💕 Rest a little, you earned it." : 'Good work. Rest a little, you earned it.'}`;
    if (soon) return `${soon.title} is due ${soon.date === t ? 'today' : 'tomorrow'}. Let's knock it out first${loving() ? ', I believe in you 💪' : '.'}`;
    if (h < 12 && !c.length) return `Good morning${hi}! ☀️ Pick two or three tasks and let's make today count.`;
    if (st >= 2 && !didSomething(x) && h >= 17) return `Your ${st}-day streak is waiting for you${hi}. Log anything today to keep it alive!`;
    if (on('steps') && h >= 18 && stepsOf(t) > 0 && stepsOf(t) < db.settings.stepGoal / 2) return `Only ${fmtSteps(stepsOf(t))} steps so far 👀 A 20-minute walk? I'll wait.`;
    if (noDiary && h >= 20) return loving() ? 'Aaj ek line likh do? Tell me one thing about today 💕' : 'One line about today? Whatever the day was, a sentence is enough.';
    if (left.length && h >= 18) return `${left.length} task${left.length === 1 ? '' : 's'} still open. Pick one and finish it before dinner, you've got this.`;
    if (left.length) return `Next up${hi}: ${left[0].text}. ${loving() ? "Finish it and tell me, I'm keeping an eye on you 👀" : 'Start there and tick it off when you finish.'}`;
    return `Hi${hi}! Tell me what you want to get done today and I'll keep you on track ✨`;
  }
  const taraAv = (px = 40) => `<span class="tara-av" style="--s:${px}px" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/><circle cx="18.6" cy="17.6" r="1.3"/><circle cx="5.8" cy="18.2" r=".9"/></svg></span>`;
  const taraCard = () => (viewing ? '' : `<a class="card tara-card" href="#ask">${taraAv(46)}<span class="tc-body"><b>${esc(her())}</b><span>${esc(taraLine())}</span></span><span class="wl-go" aria-hidden="true">›</span></a>`);

  // Same rule as the server (api/assistant.mjs pickModel): Opus only when asked for by name.
  const wantsOpus = q => /\buse opus\b|(^|\s)\/opus\b/i.test(q);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function viewAsk() {
    const name = esc(her()), who = esc(db.settings.name.trim().split(' ')[0]);
    const head = `<header class="tara-head mast">${taraAv(56)}<div class="th-body"><span class="kicker th-k"><i aria-hidden="true"></i>Here for you</span><h1>${name}</h1><p class="deck">Keeps an eye on your days and cheers you on to your goals</p></div></header>`;
    if (!sync.on) return head + `<section class="card">${emptyState('tara', `${name} needs sync to be set up on this site.`, 'Add your Supabase project to config.js, then sign in.')}</section>`;
    if (!sync.user) {
      if (!sync.known && sync.status !== 'offline') return head + `<section class="card">${emptyState('tara', 'One moment…', 'Checking your sign-in.')}</section>`;
      if (!sync.client) return head + `<section class="card">${emptyState('tara', `${name} can’t connect right now.`, 'Check your internet connection, then try again.', '<button class="btn" data-act="reloadPage">Try again</button>')}</section>`;
      return head + `<section class="card">${emptyState('tara', 'This device is signed out.', `Sign in with the same email you use on your other devices and ${name} is right here. Your days on this device upload too.`)}${authForm()}</section>`;
    }
    if (ai.ok === false) return head + `<section class="card">${emptyState('tara', `${name}’s chat isn’t open to this account yet.`, 'AI chat, voice replies and weekly letters are invite-only for now, because each message costs money to run. Everything else in Daylog works without them.', '<a class="btn" href="#today">Open Today</a>')}</section>`;
    const busy = chat.busy, dis = busy ? 'disabled' : '';
    const imgs = chat.imgs.map((src, i) => `<span class="cap-img"><img src="${esc(src)}" alt="Photo ${i + 1}"><button type="button" class="cap-x" data-act="aiImgDel" data-i="${i}" aria-label="Remove photo ${i + 1}">×</button></span>`).join('');
    const fresh = !chat.msgs.length;
    const thinking = aiRow(chat.msgs.at(-1)?.role !== 'assistant', `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span> ${name} is ${wantsOpus(chat.msgs.at(-1)?.content || '') ? 'thinking hard' : 'typing'}…`, 'typing');
    return head + (fresh ? FLEURON : '') + `<section class="card ask">
      <div class="chat-log" aria-live="polite">
        ${aiRow(true, fresh
          // with a chat already going, one line about today is enough; the long hello is for a fresh start
          ? `<p>${loving() ? `Hi${who ? ' ' + who : ' jaan'}! ${name} here 💕 I've been waiting for you. I keep an eye on your days and I'm with you all the way to the big things you want to achieve.` : `Hi${who ? ' ' + who : ''}, I'm ${name}, the AI companion in Daylog. I can read your days, spot what is slipping and help you plan the next step.`}</p><p>${esc(taraLine(false))}</p><p>Ask me anything, tell me what to add, move or tick off, or send me a photo of your notes. I never see your private notes.</p>`
          : `<p>${esc(taraLine())}</p>`)}
        ${chat.msgs.map(msgHtml).join('')}${busy ? thinking : ''}
        ${fresh ? `<div class="ask-fresh">${emptyState('tara', 'Tell me how today’s going.', 'Or pick one of these to start.')}<div class="ask-ideas">${CHAT_IDEAS.map(q => `<button type="button" class="chip-b" data-act="askIdea" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>` : ''}</div>
      ${chat.err ? `<p class="cap-err" role="alert">${esc(chat.err)}</p>` : ''}
      <form class="ask-form" data-form="ask">
        <div class="composer">
        ${imgs ? `<div class="cap-imgs">${imgs}</div>` : ''}
        <textarea name="q" rows="2" data-in="askText" placeholder="${chat.listening ? `${name} is listening…` : `Talk to ${name}… e.g. move DBMS to Friday`}" maxlength="2000" aria-label="Message to ${name}" ${dis}>${esc(chat.text)}</textarea>
        <div class="ask-tools">
          ${SR ? `<button type="button" class="ask-ico${chat.listening ? ' on' : ''}" data-act="aiMic" aria-pressed="${chat.listening}" aria-label="${chat.listening ? 'Stop listening' : 'Speak instead of typing'}" title="Speak" ${dis}>${MIC_ICO}</button>` : ''}
          ${chat.imgs.length < MAX_AI_IMGS ? `<label class="ask-ico${busy ? ' off' : ''}" title="Add a photo of notes, a diary page or a diet chart"><span class="sr">Add a photo</span>${CAM_ICO}<input type="file" accept="image/*" multiple data-aiimg hidden ${dis}></label>` : ''}
          <div class="seg ask-mode" role="group" aria-label="Replies as">${[['text', 'Text'], ['voice', 'Voice'], ['both', 'Both']].map(([k, l]) => `<button type="button" class="${voice.mode === k ? 'on' : ''}" data-act="aiMode" data-v="${k}" aria-pressed="${voice.mode === k}">${l}</button>`).join('')}</div>
          <span class="grow"></span>
          <span class="ask-send">${chat.msgs.length ? `<button type="button" class="mini ghost" data-act="askClear" ${dis}>New chat</button>` : ''}
          <button class="btn send" ${dis}><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg>Send</button></span>
        </div>
        </div>
      </form>
    </section>
      <details class="sgroup ask-set"><summary><span><b>${name}'s settings</b><span class="muted">Her name, how she talks, what she remembers, her voice</span></span><i class="lead" aria-hidden="true"></i></summary><div class="sg-body">
        <label class="lbl" for="ai-name">Her name</label>
        <input id="ai-name" data-in="buddy" value="${esc(db.settings.buddy)}" placeholder="Tara" autocomplete="off" maxlength="20">
        <span class="lbl">How she talks</span>
        <div class="seg">${[['friendly', 'Friendly'], ['loving', 'Affectionate']].map(([k, l]) => `<button type="button" class="${(loving() ? 'loving' : 'friendly') === k ? 'on' : ''}" data-act="aiTone" data-v="${k}" aria-pressed="${(loving() ? 'loving' : 'friendly') === k}">${l}</button>`).join('')}</div>
        <span class="lbl">What ${name} remembers about you</span>
        ${db.memories.length ? `<ul class="mem-list">${db.memories.slice().reverse().map(m => `<li><span>${esc(m.text)}</span><button type="button" class="x" data-act="memForget" data-id="${esc(m.id)}" aria-label="Forget: ${esc(m.text)}">×</button></li>`).join('')}</ul>
          <div class="row end"><button type="button" class="btn ghost" data-act="memClear">Forget everything</button></div>`
          : `<p class="muted small">Nothing yet. Tell her about your dreams, your people and what you love, and she'll remember. Only you can see this.</p>`}
        <label class="lbl" for="ai-voice">ElevenLabs voice ID</label>
        <input id="ai-voice" data-in="voiceId" value="${esc(voice.id)}" placeholder="Empty: the voice set in Vercel" autocomplete="off" spellcheck="false" maxlength="40">
        <p class="muted small">In ElevenLabs, open the voice (for example Tara), add it to My Voices, then copy its voice ID here. If voice replies aren't set up, your phone's own voice reads them.</p>
        <span class="lbl">How fast she speaks</span>
        <div class="seg">${[['calm', 'Calm'], ['normal', 'Normal'], ['quick', 'Quick']].map(([k, l]) => `<button type="button" class="${voice.pace === k ? 'on' : ''}" data-act="aiPace" data-v="${k}" aria-pressed="${voice.pace === k}">${l}</button>`).join('')}</div>
        <span class="lbl">The microphone listens for</span>
        <div class="seg">${[['en-IN', 'English and Hinglish'], ['hi-IN', 'हिन्दी']].map(([k, l]) => `<button type="button" class="${voice.lang === k ? 'on' : ''}" data-act="aiLang" data-v="${k}" aria-pressed="${voice.lang === k}">${l}</button>`).join('')}</div>
      </div></details>
      <p class="muted small ask-note">${name} runs on Claude and uses your Daylog data (never your private notes). She can get things wrong, so double-check anything important. Nothing changes until you tap Apply.${chat.left != null ? ` ${chat.left} AI requests left today.` : ''}</p>`;
  }

  // What the assistant sees of the conversation: text only, with a note of photos and of changes it suggested.
  // After Apply it hears which changes were kept and which were unticked (m.off), so she never claims the skipped ones.
  const opLine = o => `${o.action} ${opView(o).main}`;
  function opsOutcome(m) {
    if (m.state === 'dismissed') return 'The user did not apply them.';
    if (m.state !== 'applied') return 'Not applied yet.';
    const off = new Set(m.off || []), kept = m.ops.filter((o, j) => !off.has(j)), skipped = m.ops.filter((o, j) => off.has(j));
    return `The user applied: ${kept.slice(0, 12).map(opLine).join(', ') || 'nothing'}${skipped.length ? `; skipped: ${skipped.slice(0, 12).map(opLine).join(', ')}` : ''}.`;
  }
  const chatHistory = () => chat.msgs.slice(-24).map(m => ({ role: m.role, content: m.role === 'user'
    ? m.content + (m.photos ? `\n[${m.photos} photo(s) were attached]` : '')
    : (m.content || '') + (m.ops?.length ? `\n[Suggested ${m.ops.length} change(s): ${m.ops.slice(0, 12).map(opLine).join('; ')}. ${opsOutcome(m)}]` : '') }));

  async function askSend(q) {
    q = String(q || '').trim(); const imgs = chat.imgs.slice();
    if ((!q && !imgs.length) || chat.busy) return;
    if (!q) q = 'Read this and add what belongs in Daylog.';
    const token = (await sync.client?.auth.getSession())?.data?.session?.access_token;
    if (!token) { chat.err = `Sign in again to talk to ${her()}.`; return render(); }
    unlockAudio(); stopSpeaking();
    chat.msgs.push({ role: 'user', content: q.slice(0, 2000), ...(imgs.length ? { photos: imgs.length } : {}) });
    chat.text = ''; chat.imgs = []; chat.err = ''; chat.busy = true; chat.undo = null; saveChat(); render(); scrollChat();
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ messages: chatHistory(), data: chatData(), buddy: her(), tone: loving() ? 'loving' : 'friendly', memories: db.memories.map(m => m.text), today: today(), weekday: WEEKDAY[wdOf(today())], now: `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`, voice: voice.mode !== 'text',
          spendCats: [...new Set([...Object.keys(SPEND), ...db.spend.map(e => e.cat)])],
          images: imgs.map(u => ({ media_type: 'image/jpeg', data: u.split(',')[1] || '' })) }),
      });
      const out = await res.json().catch(() => ({}));
      const ops = (Array.isArray(out.ops) ? out.ops : []).filter(o => o && typeof o.action === 'string').slice(0, 60);
      if (!res.ok || (!out.reply && !ops.length)) throw new Error(out.error || (res.status === 404 ? `${her()} is not set up on this site yet.` : 'Could not get an answer. Try again.'));
      const reply = out.reply || "Here's what I'd change. Tap Apply to save it.";
      const speech = typeof out.speech === 'string' ? out.speech.slice(0, 700) : '';    // the same reply, written to be read aloud
      const learned = remember(out.remember);
      chat.msgs.push({ role: 'assistant', content: reply, ...(speech ? { speech } : {}), ...(learned.length ? { learned } : {}), ...(MODEL_NAME[out.model] ? { model: out.model } : {}), ...(ops.length ? { ops, off: [], state: 'open' } : {}) });
      // Not busy any more before saving: the save starts the sync that merges what other devices sent meanwhile.
      chat.left = Number.isFinite(out.left) ? out.left : null; chat.busy = false; saveChat();
      if (voice.mode !== 'text') say(speech || reply, chat.msgs.length - 1);
    } catch (err) {
      chat.err = navigator.onLine === false ? 'You are offline.' : err.message;
      chat.busy = false;
      chat.text = chat.msgs.pop()?.content || q; chat.imgs = imgs; saveChat();      // give the message back so it can be sent again
    }
    chat.busy = false; render(); scrollChat();
  }
  const scrollChat = () => requestAnimationFrame(() => { const l = app.querySelector('.chat-log'); if (l) l.scrollTop = l.scrollHeight; });

  // ----- talking: the phone's speech recognition in, ElevenLabs (or the phone's voice) out -----
  let rec = null;
  function micToggle() {
    if (rec) { rec.stop(); return; }
    if (!SR) return toast('This browser cannot listen. Try Chrome.');
    const base = chat.text.trim() ? chat.text.trim() + ' ' : ''; let heard = '';
    rec = new SR(); rec.lang = voice.lang; rec.interimResults = true; rec.continuous = false;
    rec.onresult = e => {
      let interim = '';
      for (let k = e.resultIndex; k < e.results.length; k++) { const r = e.results[k]; if (r.isFinal) heard += r[0].transcript; else interim += r[0].transcript; }
      chat.text = base + heard + interim; const ta = app.querySelector('[data-in="askText"]'); if (ta) ta.value = chat.text;
    };
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Allow the microphone for Daylog to talk to it');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('Could not hear that. Try again.');
    };
    rec.onend = () => { rec = null; chat.listening = false; chat.text = (base + heard).trim(); render(); if (heard.trim()) askSend(chat.text); };
    unlockAudio(); stopSpeaking();
    chat.listening = true; render();
    try { rec.start(); } catch { rec = null; chat.listening = false; render(); }
  }

  // One audio player for voice replies. Phones only let a page play sound right after a tap, so the first tap
  // (Send or the mic) plays a moment of silence on it; the reply can then play when it arrives.
  const player = new Audio(); let audioUnlocked = false, voiceWarned = false;
  const voiceCache = new Map();
  const unlockAudio = () => {
    if (audioUnlocked) return; audioUnlocked = true;
    try { player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; player.play().catch(() => {}); } catch { /* not needed on this browser */ }
  };
  const stopSpeaking = () => { try { player.pause(); } catch { /* nothing playing */ } if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  const speakable = t => String(t || '').replace(/\*\*/g, '').replace(/^\s*([-*•]|\d+\.)\s+/gm, '').replace(/[#_`>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 700);
  const phoneSay = t => {
    if (!('speechSynthesis' in window)) return;
    t = t.replace(/\[[^\]]{1,30}\]\s*/g, '');            // emotion tags are for her voice only
    const u = new SpeechSynthesisUtterance(t); u.lang = /[ऀ-ॿ]/.test(t) ? 'hi-IN' : 'en-IN';
    const v = speechSynthesis.getVoices().find(x => x.lang.replace('_', '-') === u.lang); if (v) u.voice = v;
    speechSynthesis.speak(u);
  };
  // Plays a reply in her voice. If the phone blocks sound that arrives a few seconds after the tap, the reply gets a
  // "Tap to hear" button (a tap always works) instead of the phone's robotic voice. The phone's voice is used only
  // when her voice can't be fetched at all, and that reply is marked so it's clear which voice spoke.
  async function say(text, i) {
    stopSpeaking();
    const plain = speakable(text); if (!plain) return;
    let url;
    try {
      const key = `${voice.id}|${voice.pace}|${plain}`; url = voiceCache.get(key);
      if (!url) {
        const token = (await sync.client?.auth.getSession())?.data?.session?.access_token;
        if (!token) throw new Error('Sign in again for voice replies.');
        const res = await fetch('/api/speak', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ text: plain, voiceId: voice.id, speed: PACE[voice.pace] }) });
        if (!res.ok || !String(res.headers.get('content-type')).startsWith('audio/')) throw new Error((await res.json().catch(() => ({}))).error || 'Voice replies are not set up yet.');
        url = URL.createObjectURL(await res.blob());
        if (voiceCache.size > 12) { const [k, old] = voiceCache.entries().next().value; URL.revokeObjectURL(old); voiceCache.delete(k); }
        voiceCache.set(key, url);
      }
    } catch (err) {
      phoneSay(plain); if (i != null) { chat.phone.add(+i); render(); }
      if (!voiceWarned) { voiceWarned = true; toast(`${her()}'s voice didn't load, so your phone's voice read it. ${err?.message || ''}`.trim()); }
      return;
    }
    player.src = url;
    try { await player.play(); if (chat.tap != null) { chat.tap = null; render(); } }
    catch { if (i != null) { chat.tap = +i; render(); } }
  }


  // ---------- diet plan, today's meals, no-sugar check and meal reminders ----------
  const wdOf = d => parse(d).getDay();
  const planFor = (d, k) => str(db.diet.week[wdOf(d)]?.[k]) || db.plan[k] || '';
  const clock12 = c => { const [h, m] = c.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
  const mealTime = k => { const t = db.diet.times[k]; return t ? clock12(t.from) + (t.to ? '–' + clock12(t.to) : '') : ''; };
  // The evening check asks about the first rule only ("No sugar"), even when more rules ride along with the meals.
  const checkRule = () => db.diet.rule.split('·')[0].trim();
  const sugarStreak = () => { let n = 0, s = peek(today()).nosugar === 'yes' ? today() : add(today(), -1); while (peek(s).nosugar === 'yes') { n++; s = add(s, -1); } return n; };

  function dietSettings() {
    if (!on('diet')) return '';
    const w = Number.isInteger(state.dw) ? state.dw : wdOf(today()), wk = db.diet.week[w] || {};
    return `<section class="card diet-set">
      <div class="card-head"><div><h2>Diet plan</h2><span class="muted">What to eat each day and when. Have a diet chart? Send a photo of it to <a href="#ask">${esc(her())}</a>.</span></div></div>
      <div class="seg wk" role="group" aria-label="Day of the week">${WEEKDAY.map((n, i) => `<button type="button" class="${i === w ? 'on' : ''}" data-act="dietDay" data-v="${i}" aria-pressed="${i === w}">${n.slice(0, 3)}</button>`).join('')}</div>
      ${Object.entries(MEALS).map(([k, v]) => { const t = db.diet.times[k] || {}; return `<div class="dmeal">
        <div class="dmeal-h"><b>${v}</b><span class="dtime"><input type="time" data-in="dietTime" data-k="${k}" data-f="from" value="${t.from || ''}" aria-label="${v} starts"><span>to</span><input type="time" data-in="dietTime" data-k="${k}" data-f="to" value="${t.to || ''}" aria-label="${v} ends"></span></div>
        <textarea rows="1" data-in="dietMeal" data-w="${w}" data-k="${k}" aria-label="${v} on ${WEEKDAY[w]}" placeholder="${esc(db.plan[k] ? 'Every day: ' + db.plan[k] : 'What to eat on ' + WEEKDAY[w])}">${esc(wk[k] || '')}</textarea></div>`; }).join('')}
      <div class="two">
        <label class="field"><span>Rule repeated with every meal</span><input type="text" data-in="dietRule" value="${esc(db.diet.rule)}" maxlength="120" placeholder="No sugar"></label>
        <label class="field"><span>Evening check ("${esc(checkRule() || 'No sugar')} today?") at</span><input type="time" data-in="dietCheck" value="${db.diet.checkAt}"></label>
      </div>
      ${sync.on ? '<p class="muted small">Meal reminders come as phone reminders: turn them on under Reminders.</p>' : ''}
      <details class="dplan-old"><summary>Same meal every day (used when a day above is empty)</summary>
        ${Object.entries(MEALS).map(([k, v]) => `<label class="field"><span>${v}</span><textarea rows="1" data-in="plan" data-k="${k}">${esc(db.plan[k])}</textarea></label>`).join('')}</details>
    </section>`;
  }

  // Push: the reminder server (Supabase function "daylog-push") sends meal reminders to every device that turned them on.
  const pushFn = () => cfg.supabaseUrl + '/functions/v1/daylog-push';
  const push = { sub: undefined, busy: false, msg: '', checked: false };
  // Remembers on this device that you turned reminders on (PUSH_KEY), or that you waved the Focus note away (NAG_KEY).
  const PUSH_KEY = 'daylog.push', NAG_KEY = 'daylog.pushnag';
  const flag = k => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
  const setFlag = (k, on) => { try { on ? localStorage.setItem(k, '1') : localStorage.removeItem(k); } catch { /* asked again next visit */ } };
  async function subscribePush() {
    const res = await fetch(pushFn()), out = await res.json().catch(() => ({}));
    if (!res.ok || !out.publicKey) throw new Error(out.error || 'Reminders are not set up on the server yet.');
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(out.publicKey) });
  }
  async function savePush(sub) {
    const j = sub.toJSON();
    const { error } = await sync.client.from('daylog_push').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata' }, { onConflict: 'endpoint' });
    if (error) throw new Error('Could not save this device: ' + error.message);
  }
  // After sign-in: a device that has reminders on re-sends its address (the server may have lost it), and one where the
  // browser dropped the subscription since you turned them on gets a new one.
  async function ensurePush() {
    if (!canPush() || !sync.user) return;
    await pushRefresh();
    try {
      if (Notification.permission === 'granted' && (push.sub || flag(PUSH_KEY))) {
        const sub = push.sub || await subscribePush();
        await savePush(sub); push.sub = sub; setFlag(PUSH_KEY, true);
      }
    } catch { /* tried again on the next open */ }
    if (state.view === 'settings' || state.view === 'focus') render();
  }
  // On Focus: this device only reminds you while Daylog is open.
  const pushNag = () => {
    if (!sync.user || !canPush() || !push.checked || push.sub || flag(NAG_KEY) || Notification.permission === 'denied') return '';
    return `<section class="card pushnag" aria-label="Reminders on this device">
      <div><b>Reminders stop when Daylog is closed</b><span class="muted small">This device isn't signed up for them yet. Turn them on to get pings with the app closed.</span></div>
      <div class="row"><button class="btn" data-act="pushOn" ${push.busy ? 'disabled' : ''}>${push.busy ? 'Turning on…' : 'Turn on'}</button><button class="btn ghost" data-act="pushNagOff">Not here</button></div>
      ${push.msg ? `<p class="muted small" role="status">${esc(push.msg)}</p>` : ''}</section>`;
  };
  const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const b64uBytes = v => { const b = atob((v + '='.repeat((4 - v.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  async function pushRefresh() { try { const reg = await navigator.serviceWorker?.getRegistration(); push.sub = reg ? await reg.pushManager.getSubscription() : null; } catch { push.sub = null; } push.checked = true; }
  function pushBlock() {
    if (!sync.on) return '';
    if (push.sub === undefined && canPush()) { push.sub = null; pushRefresh().then(() => { if (state.view === 'settings') render(); }); }
    const msg = push.msg ? `<p class="muted small" role="status">${esc(push.msg)}</p>` : '';
    const head = '<span>Phone reminders on this device</span>';
    if (!canPush()) return `<div class="field">${head}<p class="muted">This browser can't receive reminders.${isIOS() && !standalone() ? ' Add Daylog to your Home Screen first, then open it from there.' : ''}</p></div>`;
    if (!sync.user) return `<div class="field">${head}<p class="muted">Sign in to get phone reminders on this device.</p></div>`;
    if (Notification.permission === 'denied') return `<div class="field">${head}<p class="muted">Notifications are blocked for this site. Allow them in your browser's site settings, then come back.</p></div>`;
    return `<div class="field">${head}${push.sub
      ? `<div class="row"><span class="okline">On: meals, morning plan, night review, water, timers and nudges, even when Daylog is closed.</span><button class="btn ghost" data-act="pushTest" ${push.busy ? 'disabled' : ''}>Send a test</button><button class="btn ghost" data-act="pushOff" ${push.busy ? 'disabled' : ''}>Turn off</button></div><p class="muted small">Do pings only show up when you open Daylog? On Android, set Chrome's battery use to Unrestricted (Settings → Apps → Chrome → Battery). On a PC, keep "Continue running background apps" on in Chrome's System settings. Each phone and computer has its own switch here.</p>`
      : `<div class="row"><button class="btn" data-act="pushOn" ${push.busy ? 'disabled' : ''}>${push.busy ? 'Turning on…' : 'Turn on phone reminders'}</button></div>`}${msg}</div>`;
  }

  // ---------- Plan and Insights: one section each, with a row of tabs on top ----------
  // Each tab is its own address (#plan/goals, #insights/week…), so Back, bookmarks and old links all work.
  const subTabs = (base, tabs, cur, label) => `<div class="seg subtabs" role="group" aria-label="${label}">${Object.entries(tabs).map(([k, l]) =>
    `<button type="button" class="${k === cur ? 'on' : ''}" data-act="goTab" data-v="${base}/${k}" aria-pressed="${k === cur}">${l}</button>`).join('')}</div>`;
  function viewPlan() {
    const t = state.ptab;
    return withTabs(subTabs('plan', PTABS, t, 'Plan sections'), t === 'goals' ? viewGoals() : t === 'placements' ? (state.dsa ? viewDsa() : viewJobs()) : viewCalendar() + deadlineBoard());
  }
  function viewInsights() {
    const t = state.itab;
    return withTabs(subTabs('insights', ITABS, t, 'Insights sections'), ({ week: viewWeek, month: viewReport, money: viewMoney, days: viewDays }[t] || viewStats)());
  }
  // The masthead first, then the sticky tabs, then the page (a page without a TABS mark gets the tabs on top).
  const withTabs = (tabs, page) => (page.includes(TABS) ? page.replace(TABS, tabs) : tabs + page);
  // Every day you logged, newest first, with a search box and a few filters on top. Typing redraws only the grid.
  function viewDays() {
    const n = postDates().length;
    return `${mast(`Insights · ${n} day${n === 1 ? '' : 's'} logged`, 'Your days', 'Every day you logged, newest first, shelved like the journals you filled.')}
    ${TABS}
    <form class="search" data-form="search" role="search">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="q" name="q" type="search" value="${esc(state.q)}" placeholder="Search your days" autocomplete="off" enterkeyhint="search" aria-label="Search your days"></form>
    <div class="chips" role="group" aria-label="Filter days">${Object.entries(CHIPS).filter(([k]) => k !== 'cardio' || on('cardio')).map(([k, v]) => `<button class="${state.chip === k ? 'on' : ''}" type="button" data-act="chip" data-v="${k}" aria-pressed="${state.chip === k}">${v}</button>`).join('')}</div>
    <div class="grid-feed" id="grid">${gridHtml()}</div>`;
  }
  const onDays = () => state.view === 'insights' && state.itab === 'days';
  // The page each tab draws, so its own styles (widths, tiles) still apply inside Plan and Insights.
  const leafOf = () => (state.view === 'plan' ? (state.ptab === 'placements' ? (state.dsa ? 'dsa' : 'jobs') : state.ptab)
    : state.view === 'insights' ? { overview: 'stats', week: 'week', month: 'report', money: 'money', days: 'home' }[state.itab] : '');

  const VIEWS = { focus: viewFocus, today: viewToday, plan: viewPlan, ask: viewAsk, insights: viewInsights, settings: viewSettings, family: viewFamily, join: viewJoin, day: viewDay, privacy: viewPrivacy, landing: viewLanding, recover: viewRecover };
  const NAV = [['focus', 'Focus'], ['today', 'Today'], ['plan', 'Plan'], ['ask', 'Tara'], ['insights', 'Insights'], ['settings', 'Settings']];
  // On a phone the bar keeps Focus, Today, Tara and Plan; Insights, Settings and Family sit in the More sheet.
  // Mom's view: signed in, follows someone, and has never logged a day herself. Then the app is only their days.
  const viewerMode = () => !!(sync.user && fam.owners.length && !postDates().length && !viewing);
  const phoneSet = () => new Set(fam.owners.length && viewerMode() ? ['focus', 'family', 'today', 'ask'] : ['focus', 'today', 'ask', 'plan']);
  let PHONE = new Set(['focus', 'today', 'ask', 'plan']);
  const app = document.getElementById('app'), nav = document.getElementById('nav');
  // A family item appears once someone has shared their days with you, labelled with their name.
  let navSig = '';
  function paintNav() {
    const o = fam.owners[0], extra = o ? [['family', fam.owners.length > 1 ? 'Family' : (o.db.settings.name.split(' ')[0] || 'Family')]] : [];
    const items = [...NAV.slice(0, 1), ...extra, ...NAV.slice(1)].map(([v, l]) => [v, v === 'ask' ? her() : l]), sig = JSON.stringify(items);
    if (sig === navSig) return;
    navSig = sig; PHONE = phoneSet();
    nav.innerHTML = '<p class="nav-k kicker" aria-hidden="true">Sections</p>' + items.map(([v, label]) => `<a href="#${v}" data-v="${v}"${PHONE.has(v) ? ' data-phone' : ''}>${ico(v)}<span>${esc(label)}</span></a>`).join('')
      + `<button class="more-b" data-act="more" aria-haspopup="dialog" aria-label="More sections">${ico('more')}<span>More</span></button>`;
    sheetItems = items.filter(([v]) => !PHONE.has(v));
  }
  let sheetItems = [], sheetBack = null;
  // The More sheet is a modal: Tab stays inside it, and closing it puts focus back where it was (the More button).
  function openMore() {
    closeMore();
    sheetBack = document.activeElement;
    const el = document.createElement('div'); el.className = 'sheet-wrap'; el.id = 'more';
    const sub = { plan: 'Calendar, deadlines, placements and goals', ask: 'Checks on you, plans with you, cheers you on', insights: 'Stats, your week, the month, money and past days', settings: 'Name, reminders, tracking, family, sync', family: 'Days shared with you' };
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="More sections"><span class="sheet-grip" aria-hidden="true"></span>
      ${sheetItems.map(([v, label]) => `<a href="#${v}" class="sheet-i${v === navActive() ? ' on' : ''}">${ico(v)}<span><b>${esc(label)}</b><small>${sub[v] || ''}</small></span></a>`).join('')}</div>`;
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('a')) closeMore(); });
    el.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const links = el.querySelectorAll('.sheet a'), first = links[0], last = links[links.length - 1];
      if (!first) return;
      if (e.shiftKey && (document.activeElement === first || !el.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !el.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    });
    document.body.append(el); requestAnimationFrame(() => el.classList.add('open'));
    el.querySelector('a')?.focus();
  }
  function closeMore() {
    const el = document.getElementById('more'); if (!el) return;
    el.remove();
    const back = sheetBack; sheetBack = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }
  // Which menu item lights up: reading a past day belongs to Insights (the Days feed), an invite to Family.
  const navActive = () => ({ day: 'insights', join: 'family' }[state.view] || state.view);

  // A re-render can arrive while you are typing (a sync finishing). Remember the field and caret so nothing is lost.
  // A focused button or link (a task's checkbox, a filter) is found again by what it does and what it acts on;
  // if it is gone (the task was deleted), the next item in its list, the one before, or the add field takes focus.
  let byKeys = false;
  document.addEventListener('keydown', e => { if (e.key === 'Tab' || e.key === ' ' || e.key === 'Enter') byKeys = true; }, true);
  document.addEventListener('pointerdown', () => { byKeys = false; }, true);
  function heldButton(a) {
    const near = el => (el?.matches('[data-act]') ? el : el?.querySelector('button[data-act], a[data-act]'));
    const li = a.closest('li'), next = near(li?.nextElementSibling), prev = near(li?.previousElementSibling);
    const add = a.closest('.card, section, .board, main')?.querySelector('form [name=text]');
    // The add field only for keyboard users: focusing a field on a phone pops the keyboard up.
    const sels = [focusSel(a), next && focusSel(next), prev && focusSel(prev), byKeys && add?.form?.dataset.form && `form[data-form="${add.form.dataset.form}"] [name=text]`].filter(Boolean);
    return { sels, s: null, e: null, value: null };
  }
  function heldFocus() {
    const a = document.activeElement;
    if (a && app.contains(a) && /^(BUTTON|A)$/.test(a.tagName) && a.dataset.act) return heldButton(a);
    if (!a || !app.contains(a) || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.type === 'file') return null;
    const at = k => (a.dataset[k] ? `[data-${k}="${a.dataset[k]}"]` : '');
    const f = a.form?.dataset.form ? `form[data-form="${a.form.dataset.form}"]${a.form.dataset.d ? `[data-d="${a.form.dataset.d}"]` : ''} ` : '';
    const sel = a.dataset.in ? `[data-in="${a.dataset.in}"]${at('d')}${at('k')}` : f && a.name ? `${f}[name="${a.name}"]` : '';
    if (!sel) return null;
    let s = null, e = null; try { s = a.selectionStart; e = a.selectionEnd; } catch { /* number and date fields have no caret */ }
    return { sels: [sel], s, e, value: a.dataset.in ? null : a.value };
  }
  function render() {
    const held = state.focus ? null : heldFocus(), strip = app.querySelector('.chips')?.scrollLeft || 0;
    const want = [today()];
    if (state.view === 'today') want.push(state.date);
    if (state.view === 'today' && state.ttab === 'reflect') want.push(add(state.date, 1));   // the review plans tomorrow
    if ([...new Set(want)].map(applyRoutines).concat(queueRevisions(today())).some(Boolean)) save();
    paintNav();
    const vm = viewerMode(), shown = recovering() ? 'recover' : vm && !['settings', 'family', 'join', 'privacy'].includes(state.view) ? 'family' : state.view === 'focus' && firstVisit() ? 'landing' : state.view;
    document.body.classList.toggle('landing', shown === 'landing');
    document.body.classList.toggle('viewer', vm);
    const leaf = shown === state.view ? leafOf() : '';
    app.className = 'v-' + shown + (leaf ? ' v-' + leaf : '');
    // Health's empty state sits above the cards and goes away with the first glass or bedtime logged. Take its height
    // back off the scroll so the card under your finger does not jump up the page.
    const he = app.querySelector(':scope > .h-empty'), heH = he && window.scrollY > 0 ? he.offsetHeight + (parseFloat(getComputedStyle(app).rowGap) || 0) : 0;
    app.innerHTML = VIEWS[shown]();
    if (heH && !app.querySelector(':scope > .h-empty') && state.view === 'today' && state.ttab === 'health' && state.date === he.dataset.d) window.scrollBy(0, -heH);
    fx.tick = null; fx.won = false; fx.water = null;
    if (strip) { const c = app.querySelector('.chips'); if (c) c.scrollLeft = strip; }
    app.querySelectorAll('[data-hm]').forEach(e => { e.scrollLeft = e.scrollWidth; });   // the heatmap opens on today
    const active = navActive();
    const parent = PHONE.has(active) ? null : 'more';
    nav.querySelector('.more-b')?.classList.toggle('on', parent === 'more');
    nav.querySelectorAll('a').forEach(a => {
      const on = a.dataset.v === active;

      a.classList.toggle('on', on);
      on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
    const me = document.getElementById('sync'); if (me) me.textContent = (db.settings.name.trim()[0] || 'D').toUpperCase();
    app.querySelectorAll('textarea').forEach(grow);
    if (state.focus) { app.querySelector(state.focus)?.focus(); state.focus = null; }
    if (state.jump) {   // after the page's own scroll-to-top, bring the field into view and open the keyboard
      const el = app.querySelector(state.jump); state.jump = null;
      if (el) setTimeout(() => { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); }, 80);
    }
    else if (state.refocus && Date.now() < state.refocus.until && (!document.activeElement || document.activeElement === document.body)) {
      const el = app.querySelector(state.refocus.sel) || (held?.value === null && held.sels.slice(1).map(q => app.querySelector(q)).find(Boolean)); state.refocus = null;
      if (el) el.focus({ preventScroll: true });
    }
    else if (held) {
      const el = held.sels.map(q => app.querySelector(q)).find(Boolean);
      if (el) {
        if (held.value != null) el.value = held.value;
        el.focus({ preventScroll: true });
        if (held.s != null) try { el.setSelectionRange(held.s, held.e); } catch { /* not a text field */ }
      }
    }
  }
  const grow = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
  const commit = () => { save(); render(); };

  // A toast can carry an Undo button. It then stays a little longer and can be tapped.
  let toastTimer;
  // label renames the button, e.g. Start on the comeback offer.
  function toast(msg, undo, label = 'Undo') {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show'); el.classList.toggle('act', !!undo);
    if (undo) {
      const b = document.createElement('button'); b.textContent = label; b.className = 'toast-undo';
      b.onclick = () => { el.classList.remove('show', 'act'); undo(); };
      el.append(b);
    }
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show', 'act'), undo ? 6000 : 2600);
  }

  async function makeThumb(file) {
    // 'from-image' respects the rotation a phone camera stores, so portrait photos do not come out sideways
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
    const W = 640, H = 360, s = Math.max(W / bmp.width, H / bmp.height);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(bmp, (W - bmp.width * s) / 2, (H - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
    bmp.close?.();
    return c.toDataURL('image/jpeg', 0.8);
  }

  async function makePhoto(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
    const s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * s), H = Math.round(bmp.height * s);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(bmp, 0, 0, W, H);
    bmp.close?.();
    return c.toDataURL('image/jpeg', 0.78);
  }
  function lightbox(src) {
    const el = document.createElement('div');
    el.className = 'lightbox'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Photo');
    el.innerHTML = `<img src="${esc(src)}" alt=""><button class="lb-x" aria-label="Close photo">×</button>`;
    const back = document.activeElement;
    const close = () => { el.remove(); document.removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }); };
    const key = e => { if (e.key === 'Escape') close(); else if (e.key === 'Tab') { e.preventDefault(); el.querySelector('.lb-x').focus(); } };
    el.addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.append(el); el.querySelector('.lb-x').focus();
  }

  // ---------- actions ----------
  const findTask = (d, id) => day(d).tasks.find(t => t.id === id);
  const A = {
    shift({ n }) { state.date = add(state.date, +n); history.replaceState(null, '', `#${state.view}/${state.date}`); render(); },
    goTab({ v }) { go(v); },
    taskView({ v }) { setTaskView(v); render(); },
    chip({ v }) { state.chip = v; state.feedMax = FEED_STEP; render(); },
    // The next 40 cards, drawn into the grid alone; focus lands on the first new card so the keyboard keeps its place.
    feedMore() {
      const g = document.getElementById('grid'); if (!g) return;
      const n = state.feedMax || FEED_STEP; state.feedMax = n + FEED_STEP; state.refocus = null;
      const ghost = g.querySelector('.vcard.ghost') ? 1 : 0;
      g.innerHTML = gridHtml();
      g.querySelectorAll('a.vcard')[n + ghost]?.focus({ preventScroll: true });
    },
    theme({ v }) { applyTheme(v); render(); },
    themeFlip() {
      const t = getTheme(), dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      applyTheme(dark ? 'light' : 'dark'); if (state.view === 'settings') render();
    },

    editTask({ d, id }) { state.edit = d + ':' + id; state.focus = `form[data-form="editTask"][data-id="${id}"] input[name=text]`; render(); },
    cancelEdit() { state.edit = null; render(); },
    topicTask({ id }) {
      const tp = db.topics.find(k => k.id === id); if (!tp) return;
      day(today()).tasks.push({ id: uid(), text: `Practise ${tp.name}`, cat: 'placement', done: false, topic: tp.id, mins: 60 });
      commit(); toast(`Added "Practise ${tp.name}" to today`);
    },
    delTopic({ id }) {
      const tp = db.topics.find(k => k.id === id); if (!tp) return;
      const used = topicStats()[id]?.tasks || 0;
      if (used && !confirm(`Remove "${tp.name}"? ${used} task${used === 1 ? ' keeps' : 's keep'} their time but lose the topic tag.`)) return;
      db.topics = dropWhere(db.topics, k => k.id !== id); commit();
    },
    wkMove({ n }) { state.date = add(mondayOf(state.date), 7 * n); history.replaceState(null, '', '#insights/week/' + state.date); render(); },
    async install() { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; render(); },
    async remindOn() {
      if (!canNotify()) return;
      const p = await Notification.requestPermission();
      if (p === 'granted') { remind.on = true; saveRemind(); notify('Reminders are on', 'You will get a plan for the day and a night review nudge.', '#today', 'daylog-test'); }
      else toast('Notifications were not allowed');
      render();
    },
    remindOff() { remind.on = false; saveRemind(); render(); },
    remindTest() { notify('Daylog', morningBody(), '#today', 'daylog-test'); },
    // Stale ids (deleted, dropped or carried tasks) are pruned first so their slots can be picked again.
    pick({ id, d }) {
      const x = day(d || today()); x.top3 = liveTop3(x);
      if (x.top3.length >= 3 && !x.top3.includes(id)) return toast('Three are picked. Unstar one first.');
      if (!x.top3.includes(id)) x.top3.push(id); commit();
    },
    unpick({ id, d }) { const x = day(d || today()); x.top3 = liveTop3(x).filter(k => k !== id); commit(); },
    leftovers() {
      const t = today(), x = day(t), list = openOf(t).filter(k => k.from && !x.top3.includes(k.id));
      x.top3 = liveTop3(x); for (const k of list) if (x.top3.length < 3) x.top3.push(k.id);
      commit(); toast(`Picked ${Math.min(3, list.length)} from yesterday`);
    },
    // Welcome back: drop the parked tasks the usual way (marked dropped, never deleted), with one Undo for all of them.
    freshStart() {
      const list = parkedTasks(); welcome = { ...welcome, done: true }; saveWelcome();
      for (const { d, id } of list) { const k = findTask(d, id); if (k) k.dropped = true; }
      commit();
      toast(`Fresh start: ${list.length} old task${list.length === 1 ? '' : 's'} dropped`, () => { for (const { d, id } of list) { const k = findTask(d, id); if (k) delete k.dropped; } commit(); });
    },
    welcomeDone() { if (welcome) { welcome = { ...welcome, done: true }; saveWelcome(); } render(); },
    whyEdit() { state.whyEdit = true; state.focus = '#why-in'; render(); },
    focusStartOn() { db.settings.focusStart = !db.settings.focusStart; commit(); },
    // mins: a set length (the 10-minute comeback restart). Starting over a running timer switches straight away;
    // the toast says what was logged and its Undo brings the first timer back as it was.
    focus({ d, id, mins: set }) {
      const t = findTask(d, id); if (!t) return;
      const prev = timer && !timer.done ? timer : null;
      if (timer) creditTimer();
      // a break, or the same task again (the comeback restart over a paused timer), is just replaced
      const back = prev && !prev.brk && !(prev.d === d && prev.id === id) && { ...prev };
      const mins = +set >= 1 && +set <= 720 ? Math.round(+set) : t.mins ? Math.max(5, t.mins - (t.spent || 0)) : 25;
      timer = { d, id, text: t.text, total: mins * 60, end: Date.now() + mins * 60000, used: 0, start: Date.now() };
      saveTimer(); render(); paintTimer();
      if (!back) return toast(`Focus for ${fmtDur(mins)}. Go.`);
      const n = Math.round((back.used || 0) / 60), at = Date.now();
      toast(`Switched to ${t.text}. ${back.text}: ${n} min logged`, () => {
        creditTimer();   // whatever the new timer ran stays logged on its task
        // a running first timer picks up where it was, not minus the seconds spent on the other one
        if (!back.paused) back.end += Date.now() - at;
        timer = back; saveTimer(); render(); paintTimer();
      });
    },
    // Paused right at 0:00: finish normally instead of freezing there with no chime or credit.
    // Focus shows Pause/Resume too, so it re-renders; the bar alone only needs paintTimer.
    tPause() { if (!timer) return; if (timeLeft() <= 0) return paintTimer(); timer.left = timeLeft(); timer.paused = true; saveTimer(); paintTimer(); if (state.view === 'focus') render(); },
    tResume() { if (!timer) return; timer.end = Date.now() + timer.left * 1000; timer.paused = false; saveTimer(); paintTimer(); if (state.view === 'focus') render(); },
    tMore() { if (!timer) return; timer.total += 900; timer.end = Date.now() + 900000; timer.left = 900; timer.done = false; timer.paused = false; saveTimer(); paintTimer(); if (state.view === 'focus') render(); },
    tStop() {
      if (!timer) return; creditTimer();
      const t = timer; timer = null; saveTimer(); paintTimer(); render();
      if (t.used >= 60) toast(`Logged ${fmtDur(Math.round(t.used / 60))} on "${t.text}"`);
    },
    tDone() {
      if (!timer) return; creditTimer();
      const x = db.days[timer.d] && day(timer.d), t = x && x.tasks.find(k => k.id === timer.id);
      if (t && !t.done) setDone(timer.d, t, true);
      timer = null; saveTimer(); paintTimer(); commit(); toast('Nice. Task done.');
    },
    pullPrev({ d }) {
      const prev = add(d, -1), list = carryable(prev); if (!list.length) return;
      // carryTask skips a repeat whose copy is already on today, so count only the rows really added
      const n = list.filter(t => carryTask(prev, findTask(prev, t.id))).length;
      commit(); toast(`Brought over ${n} task${n === 1 ? '' : 's'}${n < list.length ? ' (repeats already on today)' : ''}`);
    },
    delRoutine({ id }) { const r = db.routines.find(k => k.id === id); db.routines = dropWhere(db.routines, k => k.id !== id); dropFuture(id); commit(); if (r) toast(`Stopped repeating "${r.text}"`); },
    jfilter({ v }) { state.jfilter = v; render(); },
    jobEdit({ id }) { state.jedit = id; state.focus = `form[data-id="${id}"] [name=company]`; render(); },
    jobCancel() { state.jedit = null; render(); },
    jobDel({ id }) {
      const a = db.apps.find(k => k.id === id); if (!a) return;
      if (confirm(`Remove ${a.company} from your placements?`)) { db.apps = dropWhere(db.apps, k => k.id !== id); commit(); toast(`Removed ${a.company}`); }
    },

    toggle({ d, id }) { const t = findTask(d, id); if (t) setDone(d, t, !t.done); commit(); },
    delTask({ d, id }) { const x = day(d); x.tasks = dropWhere(x.tasks, t => t.id !== id); x.top3 = x.top3.filter(k => k !== id); commit(); },
    carry({ d, id }) {
      const t = findTask(d, id); if (!t) return;
      const added = carryTask(d, t);
      // carried off today: free its slot in today's 3 (a past day's 3 stays as it was, for its history)
      if (d === today()) { const x = day(d); x.top3 = x.top3.filter(k => k !== id); }
      commit();
      if (!added) toast('Already on tomorrow (it repeats)');
    },
    drop({ d, id }) { const t = findTask(d, id); if (t) t.dropped = true; commit(); },
    undoTask({ d, id }) {
      const t = findTask(d, id); if (!t) return;
      if (t.moved) takeBackCarries(d, id, false);
      delete t.moved; delete t.dropped; commit();
    },

    water({ d, n }) { const x = day(d), was = x.water; x.water = x.water === +n ? +n - 1 : +n; fx.water = [was, x.water]; commit(); },
    waterAdd({ d, n }) { const x = day(d), was = x.water; x.water = Math.max(0, Math.min(40, x.water + +n)); fx.water = [was, x.water]; commit(); },
    cardio({ d, v }) {
      const c = day(d).cardio; c.status = c.status === v ? '' : v; if (c.status !== 'done') c.makeup = false; commit();
      if (c.status === 'rest' && db.settings.restAllowance) {
        const allow = db.settings.restAllowance, used = cardioMonth(d.slice(0, 7)).rest;
        toast(used > allow ? `That is holiday ${used} this month, ${used - allow} over your ${allow}` : `Holiday ${used} of ${allow} this month · ${allow - used} left`);
      }
    },
    cMove({ n }) { const nx = ymShift(state.cmonth, +n); if (nx <= today().slice(0, 7)) { state.cmonth = nx; render(); } },
    cPick({ v }) { state.cmonth = v; render(); },
    makeup({ d }) { const c = day(d).cardio; c.makeup = !c.makeup; commit(); },
    dietOk({ d, v }) { const x = day(d); x.dietOk = x.dietOk === v ? '' : v; commit(); },
    rate({ d, n }) { const r = day(d).review; r.rating = r.rating === +n ? 0 : +n; commit(); },
    finish({ d }) {
      const r = day(d).review; r.done = true; r.at = new Date().toISOString();
      save(); go('day', d); toast('Review saved. Sleep well.');
    },
    thumbDel({ d }) { setThumb(d, null); commit(); },
    more() { openMore(); },
    probRevised({ id }) {
      revised(id);
      // its board note too (changed in place, so the day is marked for sync by hand)
      for (const [dd, y] of Object.entries(db.days)) for (const t of y.tasks || []) if (t.pid === id && !t.done && !t.moved && !t.dropped) { t.done = true; dirty.add('day:' + dd); }
      commit(); const p = db.problems.find(k => k.id === id); toast(p?.next ? `Next revision ${nice(p.next)}` : 'Mastered. Nice.');
    },
    probDel({ id }) { const p = db.problems.find(k => k.id === id); if (!p || !confirm(`Remove "${p.name}" from your problem log?`)) return; db.problems = dropWhere(db.problems, k => k.id !== id); commit(); },
    probAll() { state.pall = !state.pall; render(); },
    remDel({ id }) { db.reminders = dropWhere(db.reminders, r => r.id !== id); commit(); },
    // The address follows the tab, so a reload (or Back into a #today/reflect link) does not snap to an old tab.
    ttab({ v, top }) {
      state.ttab = v;
      if (state.view === 'today') history.replaceState(null, '', '#today' + (state.date !== today() ? '/' + state.date : '') + (v === 'tasks' ? '' : '/' + v));
      render(); app.classList.add('tabbed'); if (top) window.scrollTo(0, 0);
    },
    statPeriod({ v }) { state.sp = v; render(); },
    briefed() { day(today()).briefed = true; commit(); toast('Have a good day'); },
    writeLetter({ w }) { writeLetter(w); },
    goalDel({ id }) { const g = db.goals.find(x => x.id === id); if (!g || !confirm(`Delete the goal "${g.title}"?`)) return; db.goals = dropWhere(db.goals, x => x.id !== id); commit(); },
    goalDone({ id }) { const g = db.goals.find(x => x.id === id); if (!g) return; g.done = today(); commit(); toast(`🏆 Goal achieved: ${g.title}`); },
    chTick({ id, d }) { const c = db.challenges.find(x => x.id === id); if (!c || !okDate(d) || d > today()) return; c.ticks = c.ticks.includes(d) ? c.ticks.filter(x => x !== d) : [...c.ticks, d].sort(); commit(); },
    chDel({ id }) { const c = db.challenges.find(x => x.id === id); if (!c || !confirm(`Remove the challenge "${c.title}"?`)) return; db.challenges = dropWhere(db.challenges, x => x.id !== id); commit(); },
    bookNext({ id }) { const b = db.books.find(x => x.id === id); if (!b) return; b.status = { want: 'reading', reading: 'done', done: 'want' }[b.status]; if (b.status === 'done') b.done = today(); else delete b.done; commit(); },
    bookDel({ id }) { db.books = dropWhere(db.books, x => x.id !== id); commit(); },
    repMonth({ n }) { const ym = ymShift(state.rmonth || today().slice(0, 7), +n); if (ym <= today().slice(0, 7)) location.hash = '#insights/month/' + ym; },
    async repShare() {
      const text = state.rsummary || '';
      try { if (navigator.share) { await navigator.share({ title: 'Daylog report card', text }); return; } } catch { return; }
      try { await navigator.clipboard.writeText(text); toast('Copied. Paste it anywhere.'); } catch { toast('Could not copy on this browser'); }
    },
    async inboxNew() {
      if (!sync.user || inbox.busy) return;
      if (inbox.has === true && !confirm('Make a new link? The old one stops working.')) return;
      inbox.busy = true; inbox.msg = ''; render();
      try {
        const raw = crypto.getRandomValues(new Uint8Array(24)), token = btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        await sync.client.from('daylog_inbox').delete().eq('user_id', sync.user.id);
        const { error } = await sync.client.from('daylog_inbox').insert({ token_hash: await sha256hex(token) });
        if (error) throw new Error(error.message);
        inbox.link = `${stepsFn()}?t=${token}`; inbox.has = true;
      } catch (err) { inbox.msg = 'Could not make the link: ' + (err?.message || 'try again'); }
      inbox.busy = false; render();
    },
    async inboxCopy() { try { await navigator.clipboard.writeText(inbox.link); toast('Link copied'); } catch { toast('Select the link and copy it'); } },
    tBreak() { timer = { d: today(), id: null, text: 'Break', total: 300, end: Date.now() + 300000, used: 0, brk: true }; saveTimer(); paintTimer(); if (state.view === 'focus') render(); toast('5 minutes. Stand up, stretch, drink water.'); },
    nudgeToggle() { db.settings.nudges = !db.settings.nudges; commit(); },
    nudgeKey({ v }) {
      if (!Object.hasOwn(NUDGE, v)) return;
      const off = db.settings.off; db.settings.off = (off.includes(v) ? off.filter(k => k !== v) : [...off, v]).sort();
      state.focus = `.tog[data-act="nudgeKey"][data-v="${v}"]`; commit();
    },
    trendPick({ v }) { state.tm = v; render(); },
    askIdea({ q }) { askSend(q); },
    askClear() { stopSpeaking(); chat.tap = null; chat.phone = new Set(); chat.msgs = []; chat.cleared = Date.now(); chat.err = ''; chat.left = null; chat.undo = null; chat.imgs = []; saveChat(); render(); },
    aiMic() { micToggle(); },
    aiMode({ v }) { if (!['text', 'voice', 'both'].includes(v)) return; voice.mode = v; saveVoice(); if (v === 'text') stopSpeaking(); render(); },
    memForget({ id }) { db.memories = dropWhere(db.memories, m => m.id !== id); commit(); },
    memClear() { if (confirm(`Make ${her()} forget everything she remembers about you?`)) { db.memories = []; commit(); toast('Done. She starts fresh.'); } },
    aiTone({ v }) { if (v === 'loving') db.settings.tone = 'loving'; else delete db.settings.tone; commit(); },
    aiPace({ v }) { if (!Object.hasOwn(PACE, v)) return; voice.pace = v; saveVoice(); render(); },
    aiLang({ v }) { voice.lang = v === 'hi-IN' ? 'hi-IN' : 'en-IN'; saveVoice(); render(); },
    aiImgDel({ i }) { chat.imgs.splice(+i, 1); render(); },
    aiSay({ i }) { const m = chat.msgs[+i]; if (!m?.content) return; unlockAudio(); if (!player.paused && player.currentTime > 0) return stopSpeaking(); if (chat.tap != null) { chat.tap = null; render(); } say(m.speech || m.content, +i); },
    opKeep({ i, j }) { const m = chat.msgs[+i]; if (!m || m.state !== 'open') return; const off = new Set(m.off || []); if (off.has(+j)) off.delete(+j); else off.add(+j); m.off = [...off]; saveChat(); render(); },
    opPriv({ i, j }) { const op = chat.msgs[+i]?.ops?.[+j]; if (!op || chat.msgs[+i].state !== 'open') return; op.private = !op.private; saveChat(); render(); },
    opSkip({ i }) { const m = chat.msgs[+i]; if (!m || m.state !== 'open') return; m.state = 'dismissed'; saveChat(); render(); },
    opApply({ i }) {
      const m = chat.msgs[+i]; if (!m || m.state !== 'open') return;
      const off = new Set(m.off || []), pick = m.ops.map((op, j) => !off.has(j) && opView(op).ok);   // decide before anything changes
      const before = JSON.stringify(db); let n = 0;
      // anything not applied (unticked, unreadable or failed) goes in off, so the summary and Tara's history match
      m.ops.forEach((op, j) => { if (pick[j] && applyOp(op)) n++; else off.add(j); });
      if (!n) return toast('Nothing could be applied');
      m.off = [...off]; m.state = 'applied'; m.done = n; chat.undo = { i: +i, before }; saveChat(); commit();
      toast(`Applied ${n} change${n === 1 ? '' : 's'}`, () => undoOps());
    },
    opUndo() { undoOps(); },
    sugar({ d, v }) {
      const x = day(d); x.nosugar = x.nosugar === v ? '' : v; commit();
      const st = sugarStreak(); if (x.nosugar === 'yes' && d === today() && st > 1) toast(`${st} days in a row. Keep going!`);
    },
    dietDay({ v }) { state.dw = +v; render(); },
    pushNagOff() { setFlag(NAG_KEY, true); render(); },
    reloadPage() { location.reload(); },
    async pushOn() {
      push.busy = true; push.msg = ''; render();
      try {
        if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications were not allowed.');
        const sub = await subscribePush(); await savePush(sub);
        push.sub = sub; push.checked = true; setFlag(PUSH_KEY, true); setFlag(NAG_KEY, false); push.msg = 'Phone reminders are on for this device.'; touch();
      } catch (err) { push.msg = err?.message || 'Could not turn on reminders.'; }
      push.busy = false; render();
    },
    async pushOff() {
      push.busy = true; render();
      try { const v = push.sub; if (v) { await sync.client.from('daylog_push').delete().eq('endpoint', v.endpoint); await v.unsubscribe(); } push.sub = null; setFlag(PUSH_KEY, false); setFlag(NAG_KEY, true); push.msg = 'Phone reminders are off for this device.'; }
      catch (err) { push.msg = err?.message || 'Could not turn reminders off.'; }
      push.busy = false; render();
    },
    async pushTest() {
      push.busy = true; push.msg = ''; render();
      try {
        const token = (await sync.client.auth.getSession())?.data?.session?.access_token;
        const res = await fetch(pushFn(), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, apikey: cfg.supabaseAnonKey }, body: JSON.stringify({ action: 'test' }) });
        const out = await res.json().catch(() => ({}));
        push.msg = res.ok ? 'Test sent. It should arrive in a few seconds.' : out.error || 'Could not send a test.';
      } catch { push.msg = 'Could not reach the reminder server.'; }
      push.busy = false; render();
    },
    mood({ d, v }) { const x = day(d); x.mood = x.mood === +v ? 0 : +v; commit(); },
    photoDel({ k }) { setPhoto(k, null); commit(); },
    photoOpen(_, el) { const img = el.querySelector('img'); if (img) lightbox(img.src); },
    // A note on the board: the line is drawn through first, then the task is saved as done.
    pinToggle({ d, id }, el) {
      const note = el.closest('.note'); if (!note || note.classList.contains('busy')) return;
      const undo = () => { const t = findTask(d, id); if (t?.done) A.toggle({ d, id }); };
      const name = findTask(d, id)?.text || 'Task';
      if (note.classList.contains('done')) return A.toggle({ d, id });
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { A.toggle({ d, id }); return toast(`Done: ${name}`, undo); }
      note.classList.add('busy', 'done', 'just'); el.setAttribute('aria-pressed', 'true');
      setTimeout(() => { A.toggle({ d, id }); toast(`Done: ${name}`, undo); }, 620);
    },
    dlDone({ d, id }, el) {
      const t = findTask(d, id); if (!t || t.done) return;
      const note = el.closest('.note'), finish = () => { A.toggle({ d, id }); toast(`Done: ${t.text}`, () => A.dlBack({ d, id })); };
      if (!note || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
      note.classList.add('busy', 'done', 'just'); setTimeout(finish, 620);
    },
    dlBack({ d, id }) { const t = findTask(d, id); if (t?.done) { t.done = false; commit(); toast(`Back on the board: ${t.text}`); } },
    timeEdit({ d, id }) { state.tedit = d + ':' + id; state.focus = `form[data-form="basicTime"] input[name=from]`; render(); },
    timeCancel() { state.tedit = null; render(); },
    // Clears the time where it was set: this day, this weekday, or every day.
    timeClear({ d, id }) {
      const x = day(d), b = db.basics.find(k => k.id === id); if (!b) return;
      const src = timeSrc(x, b, d), wd = parse(d).getDay();
      if (src === 'day') { delete x.at[id]; delete x.life[id]; }
      else if (src === 'week') { delete b.week[wd]; if (!Object.keys(b.week).length) delete b.week; }
      else if (src === 'all') { delete b.from; delete b.to; }
      state.tedit = null; commit();
    },
    blockDel({ d, id }) { const x = day(d), k = x.blocks.find(j => j.id === id); x.blocks = x.blocks.filter(j => j.id !== id); commit(); if (k) toast(`Removed ${k.name}`); },
    lifeAdj({ d, id, n }) {
      const b = db.basics.find(k => k.id === id); if (!b) return;
      const x = day(d), cur = lifeOf(x, b, d), others = timeParts(d, x).raw - cur, room = Math.max(0, DAY_MIN - others);
      const next = Math.max(0, Math.min(room, Math.round((cur + +n * 15) / 15) * 15));
      if (+n > 0 && next <= cur) return toast('The day is already full: 24 hours are used up');
      const t = atOf(x, b, d);
      if (t) { x.at[id] = { from: t.from, to: toClock(toMin(t.from) + next) }; if (!next) delete x.at[id]; }
      if (next === b.mins) delete x.life[id]; else x.life[id] = next;
      commit();
    },
    basicDel({ id }) { db.basics = dropWhere(db.basics, b => b.id !== id); commit(); },
    famInvite() { famInvite(); },
    heart({ d }) { const o = famOwner(); if (o && sync.user) toggleHeart(o, d); },
    famRemove({ code, who }) { if (confirm(who ? `Stop sharing your days with ${who}?` : 'Cancel this invite link?')) famRemove(code); },
    famCopy({ code }) { famShare(code, false); },
    famShare({ code }) { famShare(code, true); },
    famRefresh() { const o = famOwner(); if (o) loadOwner(o.id, true); },
    famPick({ id }) { fam.sel = id; render(); },

    calMove({ n }) { const [y, m] = state.month.split('-').map(Number); const d = new Date(y, m - 1 + +n, 1); state.month = iso(d).slice(0, 7); render(); },
    calSel({ d }) { state.sel = d; render(); },
    delEvent({ id }) { db.events = dropWhere(db.events, e => e.id !== id); commit(); },

    track({ v }) {
      if (!Object.hasOwn(TRACK, v)) return;
      const off = db.settings.off; db.settings.off = (off.includes(v) ? off.filter(k => k !== v) : [...off, v]).sort();
      if (state.chip === 'cardio' && !on('cardio')) state.chip = 'all';
      state.focus = `.tog[data-v="${v}"]`; commit();
    },
    pscope({ v }) { state.pscope = v === 'month' ? 'month' : 'day'; render(); },
    pday({ d, n }) { state.pday = add(d, +n); render(); },
    spMove({ n }) { state.smonth = moveMonth(state.smonth, +n); state.sedit = null; state.sall = false; render(); },
    spEdit({ id }) { state.sedit = id; state.focus = 'form[data-form="editSpend"] input[name=item]'; render(); },
    spCancel() { state.sedit = null; render(); },
    spAll() { state.sall = !state.sall; render(); },
    spWorth({ id }) {
      const e = db.spend.find(k => k.id === id); if (!e) return;
      const order = ['', ...Object.keys(WORTH)], next = order[(order.indexOf(e.worth || '') + 1) % order.length];
      if (next) e.worth = next; else delete e.worth;
      commit();
    },
    spDel({ id }) {
      const e = db.spend.find(k => k.id === id); if (!e) return;
      db.spend = dropWhere(db.spend, k => k !== e); commit(); toast(`Removed ${e.item} · ${rs(e.amt)}`);
    },

    export() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...db, thumbs, photos }, null, 2)], { type: 'application/json' }));
      a.download = `daylog-backup-${today()}.json`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);   // revoking straight away cancels the download in Safari and Firefox
    },
    reset() {
      const where = sync.user ? ' It will also be erased from your account and your other devices.' : '';
      if (confirm(`Erase every day, task, photo and date?${where} This cannot be undone.`)) { db = blankDb(); thumbs = {}; photos = {}; idb.clear(); idb.clear('photos'); commit(); toast('Everything erased'); }
    },
    syncNow() { runSync(); },
    // Only this device. The library's default ("global") ends the session on every device, which silently
    // stopped the laptop syncing when the phone signed out.
    signOut() { signOutAndForget(); },
    authMode({ v }) { const el = app.querySelector('form[data-form="auth"] [name=email]'); if (el) state.authEmail = el.value.trim(); state.auth = v; state.authNote = null; state.focus = 'form[data-form="auth"] [name=email]'; render(); },
    async authResend() {
      if (!sync.client || !state.authEmail) return authSay('Type your email first.', { bad: true });
      try {
        const { error } = await sync.client.auth.resend({ type: 'signup', email: state.authEmail, options: { emailRedirectTo: authHome() } });
        if (error) return authError(error);
        authSay('Sent. Check your inbox and spam folder.');
      } catch (e) { authError(e); }
    },
    recoverSkip() { setRecover(false); render(); },
    tryLocal() { lsSet(TOUR_KEY, 1); render(); window.scrollTo(0, 0); },
    delAccount() { state.delOpen = !state.delOpen; state.delNote = ''; if (state.delOpen) state.focus = 'form[data-form="deleteAccount"] input'; render(); },
  };

  // Finishing the last task of a day gets a small celebration.
  const plainToggle = A.toggle;
  A.toggle = a => {
    const was = allDone(a.d), t = findTask(a.d, a.id), top = topOf(a.d), ticking = !!t && !t.done;
    // only the row just ticked gets the ink-in and the red strike, and the margin note only when this tick finishes the 3
    fx.tick = ticking ? a.id : null;
    fx.won = ticking && a.d === today() && top.length === 3 && top.some(k => k.id === a.id) && top.filter(k => !k.done).length === 1;
    plainToggle.call(A, a); if (!was && allDone(a.d)) celebrate();
  };

  let budgetTimer;
  const readSpend = f => {
    const item = f.item.value.trim().slice(0, 60), amt = Math.round(+f.amt.value * 100) / 100;
    if (!item) return null;
    if (!(amt > 0 && amt <= 1e7)) { toast('Enter an amount above 0'); return null; }
    if (!okDate(f.date.value)) { toast('Pick a date'); return null; }
    let cat = f.cat.value;
    if (cat === '__new') { cat = normCat(f.newcat.value); if (!cat) { toast('Write a name for the new category'); f.newcat.focus(); return null; } }
    else if (!allCats().includes(cat)) cat = 'other';
    const sub = f.sub.value.trim().slice(0, 30), worth = pick(f.worth.value, WORTH);
    return { item, amt, cat, date: f.date.value, sub: sub || undefined, worth: worth || undefined };
  };
  const F = {
    ask(f) { askSend(f.q.value); },
    addGoal(f) {
      const title = f.title.value.trim(); if (!title) return;
      const habits = [...f.querySelectorAll('input[name=habits]:checked')].map(i => i.value).filter(k => HABIT[k]);
      db.goals.push({ id: uid(), title: title.slice(0, 80), by: okDate(f.by.value) ? f.by.value : '', habits, done: '', start: today() }); commit();
      toast(habits.length ? 'Goal added. Its habits tick off here as you log them.' : 'Goal added. Link a habit next time to track it daily.');
    },
    addChallenge(f) {
      const habit = f.habit.value, custom = habit === 'custom', title = custom ? f.title.value.trim() : `30 days: ${habitName(habit)}`;
      if (custom && !title) { toast('Name your challenge first'); f.title.focus(); return; }
      db.challenges.push({ id: uid(), title: title.slice(0, 80), habit: custom ? 'custom' : habit, start: today(), len: 30, ticks: [] }); commit(); toast('Challenge started. Day 1 is today.');
    },
    addBook(f) { const t = f.title.value.trim(); if (!t) return; db.books.push({ id: uid(), title: t.slice(0, 120), status: 'want' }); commit(); },
    addFuture(f) {
      const text = f.text.value.trim(), when = f.openOn.value; if (!text || !okDate(when) || when <= today()) { toast('Pick a day after today'); return; }
      db.future.push({ id: uid(), text: text.slice(0, 6000), openOn: when, written: today() }); commit(); toast(`Sealed until ${nice(when)}`);
    },
    // The name is read for a time, a duration, "tmrw" and a category; anything set under More (or the time box) wins.
    addTask(f, { d }) {
      const q = parseQuick(f.text.value); if (!q.text) return;
      const due = okDate(f.due.value) ? f.due.value : undefined;
      const mins = okMins(+f.mins.value) ? +f.mins.value : q.mins, time = okClock(f.time.value) ? f.time.value : q.time;
      const topic = db.topics.some(k => k.id === f.topic.value) ? f.topic.value : '';
      // a DSA topic with no category chosen files the task under Placement, where topics belong
      const cat = CATS[f.cat.value] ? f.cat.value : topic && !TOPIC_CATS.has(q.cat) ? 'placement' : q.cat, guessed = !CATS[f.cat.value];
      const on = q.date || d;
      const t = cleanTask({ id: uid(), text: q.text, cat, done: false, due, mins, time, topic: TOPIC_CATS.has(cat) ? topic : undefined }, 0);
      day(on).tasks.push(t);
      const rep = DAYSETS[f.rep.value] ? makeRoutine(t, f.rep.value, on) : null;
      if (rep && time) rep.time = time;
      state.focus = `form[data-form="addTask"][data-d="${d}"] input[name="text"]`;
      commit();
      const where = on !== d ? ` on ${rel(on).toLowerCase() === 'tomorrow' ? 'tomorrow' : nice(on)}` : '';
      if (rep) toast(`Repeats ${REPEAT[f.rep.value].toLowerCase()}. Manage it in Settings.`);
      else if (time) toast(`${t.text} at ${fmtClock(time)}${where}.${canPing() ? " I'll ping you then." : ''}`);
      else if (guessed || where) toast(`Filed under ${CATS[cat]}${where}`);
    },
    editTask(f, { d, id }) {
      const t = findTask(d, id), text = f.text.value.trim(); if (!t || !text) return;
      t.text = text; t.cat = f.cat.value in CATS ? f.cat.value : t.cat;
      if (okDate(f.due.value)) t.due = f.due.value; else delete t.due;
      if (f.time && okClock(f.time.value)) t.time = f.time.value; else if (f.time) delete t.time;
      if (okMins(+f.mins.value)) t.mins = +f.mins.value; else delete t.mins;
      if (f.closest('form').hasAttribute('data-topic') && db.topics.some(k => k.id === f.topic.value)) t.topic = f.topic.value; else delete t.topic;
      const sv = Math.round(+f.solved.value); if (sv > 0 && sv <= 500) t.solved = sv; else delete t.solved;
      const r = routineOf(t), key = f.rep.value;
      if (r && key === '') { db.routines = dropWhere(db.routines, k => k !== r); dropFuture(r.id); delete t.rid; toast('Stopped repeating'); }
      else if (r) { r.text = t.text; r.cat = t.cat; if (t.mins) r.mins = t.mins; else delete r.mins; if (t.time) r.time = t.time; else delete r.time; if (DAYSETS[key]) r.days = DAYSETS[key]; }
      else if (DAYSETS[key]) { delete t.rid; makeRoutine(t, key, d); toast(`Repeats ${REPEAT[key].toLowerCase()}`); }
      // keep the copy that was carried to tomorrow in step with the original
      if (t.moved) day(add(d, 1)).tasks.filter(k => k.src === id).forEach(k => { k.text = t.text; k.cat = t.cat; if (t.due) k.due = t.due; else delete k.due; if (t.mins) k.mins = t.mins; else delete k.mins; });
      state.edit = null; commit();
    },
    addSpend(f) {
      const v = readSpend(f); if (!v) return;
      const before = sumAmt(spendIn(v.date.slice(0, 7)));
      db.spend.push(cleanSpend([{ id: uid(), ...v }])[0]);
      state.smonth = v.date.slice(0, 7); state.sdate = v.date === today() ? '' : v.date;
      state.focus = 'form[data-form="addSpend"] input[name=item]';
      commit(); toast(`Added ${v.item} · ${rs(v.amt)}${budgetNote(v.date.slice(0, 7), before)}`);
    },
    quickSpend(f, { d }) {
      const item = f.item.value.trim().slice(0, 60), amt = Math.round(+f.amt.value * 100) / 100;
      if (!item) return;
      if (!(amt > 0 && amt <= 1e7)) return toast('Enter an amount above 0');
      const k = item.toLowerCase(), hit = [...db.spend].sort((a, b) => b.date.localeCompare(a.date)).find(x => x.item.toLowerCase() === k);
      const e = cleanSpend([{ id: uid(), item, amt, date: okDate(d) ? d : today(), cat: hit?.cat || 'other', sub: hit?.sub }])[0];
      const before = sumAmt(spendIn(e.date.slice(0, 7)));
      db.spend.push(e); state.focus = `form[data-form="quickSpend"] input[name=item]`;
      commit(); toast(`Added ${e.item} · ${rs(e.amt)} under ${catLabel(e.cat)}${budgetNote(e.date.slice(0, 7), before)}`);
    },
    editSpend(f, { id }) {
      const e = db.spend.find(k => k.id === id), v = readSpend(f); if (!e || !v) return;
      Object.assign(e, v); if (!e.sub) delete e.sub; if (!e.worth) delete e.worth; state.sedit = null; state.smonth = v.date.slice(0, 7); commit();
    },
    why(f) { db.settings.why = f.why.value.trim().slice(0, 120); state.whyEdit = false; commit(); },
    // Same quick-add reading as Today: "LC 2 graphs" is filed under Placement, "gym 6pm" gets a time.
    // "tmrw" puts it on tomorrow instead of in today's 3.
    pickNew(f) {
      const q = parseQuick(f.text.value); if (!q.text) return;
      const on = q.date || today(), x = day(on), t = cleanTask({ id: uid(), text: q.text, cat: q.cat, done: false, mins: q.mins, time: q.time }, 0);
      x.tasks.push(t);
      if (on === today()) { x.top3 = liveTop3(x); if (x.top3.length < 3) x.top3.push(t.id); }
      state.focus = 'form[data-form="pickNew"] [name="text"]'; commit();
      const where = on !== today() ? ' on tomorrow' : '';
      if (q.time) toast(`${t.text} at ${fmtClock(q.time)}${where}.${canPing() ? " I'll ping you then." : ''}`);
      else toast(`Filed under ${CATS[t.cat]}${where}`);
    },
    addTimed(f, { d }) {
      const text = f.text.value.trim(), time = f.time.value; if (!text || !okClock(time)) return;
      const t = cleanTask({ id: uid(), text: text.slice(0, 140), cat: f.cat.value, time, mins: +f.mins.value }, 0); if (!t) return;
      day(d).tasks.push(t); state.focus = `form[data-form="addTimed"][data-d="${d}"] [name="text"]`; commit();
      toast(`${t.text} at ${fmtClock(time)}${push.sub ? '. I\'ll ping you then.' : ''}`);
    },
    addReminder(f) {
      const text = f.text.value.trim(), date = f.date.value, time = f.time.value;
      if (!text || !okDate(date) || !okClock(time)) return;
      db.reminders.push({ id: 'r' + uid(), text: text.slice(0, 140), date, time }); commit();
      toast(`I'll remind you ${date === today() ? 'today' : nice(date)} at ${fmtClock(time)}${push.sub ? '' : '. Turn on phone reminders in Settings so it arrives with the app closed'}`);
    },
    addProblem(f) {
      const name = f.name.value.trim(); if (!name) return;
      const topic = db.topics.some(x => x.id === f.topic.value) ? f.topic.value : undefined;
      db.problems.push({ id: 'p' + uid(), name: name.slice(0, 100), diff: pick(f.diff.value, DIFF) || 'medium', reps: 0, added: today(), next: add(today(), REVISE[0]),
        ...(cleanUrl(f.link.value) ? { link: cleanUrl(f.link.value) } : {}), ...(topic ? { topic } : {}) });
      state.focus = 'form[data-form="addProblem"] [name="name"]'; commit(); toast(`Logged. First revision ${nice(add(today(), REVISE[0]))}`);
    },
    addTopic(f) {
      const name = f.name.value.trim().slice(0, 40); if (!name) return;
      if (db.topics.some(k => k.name.toLowerCase() === name.toLowerCase())) return toast('That topic is already there');
      db.topics.push({ id: uid(), name }); state.focus = 'form[data-form="addTopic"] input'; commit();
    },
    addRoutine(f) {
      const text = f.text.value.trim(), key = f.rep.value; if (!text || !DAYSETS[key]) return;
      const mins = +f.mins.value;
      db.routines.push({ id: uid(), text, cat: f.cat.value in CATS ? f.cat.value : 'personal', days: DAYSETS[key], start: today(), ...(okMins(mins) ? { mins } : {}) });
      state.focus = 'form[data-form="addRoutine"] input'; commit(); toast(`Added. It shows up ${REPEAT[key].toLowerCase()}.`);
    },
    saveJob(f, { id }) {
      const company = f.company.value.trim(); if (!company) return;
      const a = id ? db.apps.find(k => k.id === id) : { id: uid() }; if (!a) return;
      Object.assign(a, { company: company.slice(0, 80), role: f.role.value.trim().slice(0, 80), status: f.status.value in JOB ? f.status.value : 'todo',
        next: f.next.value.trim().slice(0, 60), link: cleanUrl(f.link.value), notes: f.notes.value.slice(0, 2000), updated: today() });
      for (const k of ['applied', 'nextDate']) { if (okDate(f[k].value)) a[k] = f[k].value; else delete a[k]; }
      if (a.status !== 'todo' && !a.applied) a.applied = today();
      if (!id) db.apps.push(a);
      state.jedit = null; state.jopen = false; commit(); toast(id ? 'Saved' : `Added ${a.company}`);
    },
    addEvent(f, { d }) {
      const title = f.title.value.trim(); if (!title) return;
      const end = f.end.value && f.end.value > d ? f.end.value : undefined;
      db.events.push({ id: uid(), date: d, end, title, type: f.type.value });
      commit();
    },
    async auth(f, { mode }) {
      const email = f.email.value.trim(), password = f.password?.value;
      state.authEmail = email; state.authNote = null;
      if (!sync.client) return authSay('Still connecting to the sync service. Try again in a moment.', { bad: true });
      const btns = f.querySelectorAll('button'); btns.forEach(b => (b.disabled = true));
      const au = sync.client.auth;
      try {
        const { data, error } = mode === 'forgot' ? await au.resetPasswordForEmail(email, { redirectTo: authHome() })
          : mode === 'signup' ? await au.signUp({ email, password, options: { emailRedirectTo: authHome() } })
          : await au.signInWithPassword({ email, password });
        btns.forEach(b => (b.disabled = false));
        if (error) return authError(error);
        // Neither message says whether the address has an account, so nobody can use the form to find out.
        if (mode === 'forgot') return authSay('If that email has an account, a reset link is on its way. Check spam too.');
        if (mode === 'signup' && !data.session) { state.auth = 'signin'; return authSay('Check your email and open the link to finish. No email? You may already have an account: sign in or reset your password.', { resend: true }); }
        state.auth = null; state.authEmail = '';
      } catch (e) { btns.forEach(b => (b.disabled = false)); authError(e); }
    },
    async newPass(f) {
      const b = f.querySelector('.btn'); b.disabled = true;
      let error; try { ({ error } = await sync.client.auth.updateUser({ password: f.password.value })); } catch (e) { error = e; }
      b.disabled = false;
      if (error) return toast(error.code === 'same_password' ? 'That is your old password. Pick a new one.' : error.message || 'Could not save it. Try again.');
      setRecover(false); render(); toast('Password changed');
    },
    // Asks for the password again, so an unlocked phone is not enough to delete someone's account.
    async deleteAccount(f) {
      if (!sync.client || !sync.user) return;
      const b = f.querySelector('.btn'), say = t => { state.delNote = t; render(); };
      b.disabled = true; state.delNote = '';
      try {
        const { error: bad } = await sync.client.auth.signInWithPassword({ email: sync.user.email, password: f.password.value });
        if (bad) return say(bad.code === 'invalid_credentials' || /invalid login/i.test(bad.message) ? 'That password is not right.' : bad.message);
        for (let i = 0; i < 50 && sync.busy; i++) await new Promise(r => setTimeout(r, 200));
        const { error } = await sync.client.rpc('daylog_delete_account');
        if (error) { console.error('delete account failed', error); return say('Could not delete the account. Nothing was removed. Try again later.'); }
      } catch { return say('Could not reach the sync service. Check your connection.'); } finally { b.disabled = false; }
      // The account is gone. Clear this device too, and stop any sync from writing here again.
      sync.wiping = true; sync.signingOut = true; stopLive(); clearTimeout(sync.timer);
      try { await push.sub?.unsubscribe(); } catch { /* the address is already removed on the server */ }
      try { await sync.client.auth.signOut({ scope: 'local' }); } catch { /* dropped below */ }
      try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token/.test(k) || k === TOUR_KEY) localStorage.removeItem(k); } catch { /* blocked storage */ }
      await forgetLocal();
      location.replace(location.pathname + '#focus'); location.reload();
    },
    pinDue(f) {
      const text = f.text.value.trim(), due = f.due.value; if (!text || !okDate(due)) return;
      day(today()).tasks.push({ id: uid(), text: text.slice(0, 140), cat: pick(f.cat.value, CATS) || 'college', done: false, due });
      commit(); toast(`Pinned for ${nice(due)}`);
    },
    basicTime(f, { d, id }) {
      const b = db.basics.find(k => k.id === id), from = f.from.value, to = f.to.value;
      if (!b || !okClock(from) || !okClock(to)) return toast('Pick both times');
      if (from === to) return toast('From and To are the same time');
      const x = day(d), m = span(from, to), others = timeParts(d, x).raw - lifeOf(x, b, d), rep = f.rep.value, wd = parse(d).getDay();
      if (others + m > DAY_MIN) return toast('That does not fit: the day would be over 24 hours');
      if (rep === 'all') { b.from = from; b.to = to; b.mins = m; delete x.at[id]; delete x.life[id]; }
      else if (rep === 'week') { b.week = { ...(b.week || {}), [wd]: { from, to } }; delete x.at[id]; delete x.life[id]; }
      else { x.at[id] = { from, to }; x.life[id] = m; }
      const where = { all: ', every day', week: `, every ${nice(d, { weekday: 'long' })}` }[rep] || ', this day only';
      state.tedit = null; commit(); toast(`${b.name}: ${fmtClock(from)} – ${fmtClock(to)} · ${fmtT(m)}${where}`);
    },
    addBlock(f, { d }) {
      const name = f.name.value.trim().slice(0, 40), from = f.from.value, to = f.to.value;
      if (!name) return;
      if (!okClock(from) || !okClock(to)) return toast('Pick both times');
      if (from === to) return toast('From and To are the same time');
      const x = day(d); if (x.blocks.length >= 12) return toast('That is 12 already for this day');
      if (timeParts(d, x).raw + span(from, to) > DAY_MIN) return toast('That does not fit: the day would be over 24 hours');
      x.blocks.push({ id: uid(), name, from, to }); state.focus = 'form[data-form="addBlock"] input[name=name]';
      commit(); toast(`${name}: ${fmtClock(from)} – ${fmtClock(to)}, this day only`);
    },
    addBasic(f) {
      const name = f.name.value.trim(); if (!name || db.basics.length >= MAX_BASICS) return;
      db.basics.push({ id: 'b' + uid(), name: name.slice(0, 40), mins: num(f.mins.value, 0, DAY_MIN, 60) }); commit();
    },
    search() { document.getElementById('q')?.blur(); },
  };

  const I = {
    title: (el, { d }) => { day(d).title = el.value.trim(); },
    desc: (el, { d }) => { day(d).desc = el.value; },
    ping: (el, { i }) => {
      const all = [...(el.closest('.pings')?.querySelectorAll('input') || [el])].map(x => x.value);   // read every box, so editing one never shifts another
      db.settings.pings = [...new Set(all.filter(okClock))].sort().slice(0, 4);
    },
    taskTime: (el, { d, k }) => { const t = findTask(d, k); if (!t || !okClock(el.value)) return 'local'; t.time = el.value; save(); setTimeout(render, 0); return 'local'; },
    famLabel: (el, { k }) => {
      const r = (fam.mine || []).find(v => v.code === k); if (!r) return 'local';
      r.label = el.value.trim().slice(0, 30); clearTimeout(fam.labelT);
      fam.labelT = setTimeout(async () => { const { error } = await sync.client.from(VTABLE).update({ label: r.label || null }).eq('code', k); if (error) toast('Could not save that name: run the latest supabase.sql first'); }, 700);
      return 'local';
    },
    note: (el, { d }) => { day(d).note = el.value; },
    dietMeal: (el, { w, k }) => {
      if (!/^[0-6]$/.test(w) || !Object.hasOwn(MEALS, k)) return 'local';
      const m = { ...mealsOf(db.diet.week[w]), [k]: el.value.slice(0, 400) };
      if (Object.values(m).some(v => v.trim())) db.diet.week[w] = m; else delete db.diet.week[w];
    },
    dietTime: (el, { k, f }) => {
      if (!Object.hasOwn(MEALS, k) || (f !== 'from' && f !== 'to')) return 'local';
      const t = { ...(db.diet.times[k] || {}) }; if (okClock(el.value)) t[f] = el.value; else delete t[f];
      if (okClock(t.from)) db.diet.times[k] = okClock(t.to) && t.to !== t.from ? { from: t.from, to: t.to } : { from: t.from }; else delete db.diet.times[k];
    },
    dietRule: el => { db.diet.rule = el.value.slice(0, 120); },
    dietCheck: el => { db.diet.checkAt = okClock(el.value) ? el.value : ''; },
    steps: (el, { d }) => { day(d).steps = num(el.value === '' ? 0 : el.value, 0, 200000, 0); paintSteps(d); },
    weight: (el, { d }) => { const w = parseFloat(el.value); day(d).weight = w > 0 && w < 400 ? Math.round(w * 10) / 10 : 0; const o = document.getElementById('weight-sum'); if (o) o.innerHTML = weightVal(peek(d)); },
    grateful: (el, { d }) => { day(d).review.grateful = el.value.slice(0, 500); },
    askText: el => { chat.text = el.value; return 'local'; },
    buddy: el => { db.settings.buddy = el.value.replace(/[^\p{L} ]/gu, '').slice(0, 20).trim(); },
    voiceId: el => { voice.id = el.value.trim().slice(0, 40); saveVoice(); return 'local'; },
    priv: (el, { d }) => { if (el.value.trim()) db.priv[d] = el.value.slice(0, 20000); else delete db.priv[d]; },
    wkwell: (el, { d }) => { db.weeks[d] = { well: el.value, change: db.weeks[d]?.change || '' }; },
    wkchange: (el, { d }) => { db.weeks[d] = { well: db.weeks[d]?.well || '', change: el.value }; },
    bed: (el, { d }) => { day(d).sleep.bed = okClock(el.value) ? el.value : ''; const o = document.getElementById('sleep-sum'); if (o) o.textContent = sleepText(peek(d)); },
    wake: (el, { d }) => { day(d).sleep.wake = okClock(el.value) ? el.value : ''; const o = document.getElementById('sleep-sum'); if (o) o.textContent = sleepText(peek(d)); },
    mins: (el, { d }) => { day(d).cardio.mins = Math.max(0, Math.min(300, +el.value || 0)); },
    meal: (el, { d, k }) => { day(d).meals[k] = el.value; },
    well: (el, { d }) => { day(d).review.well = el.value; },
    fix: (el, { d }) => { day(d).review.fix = el.value; },
    plan: (el, { k }) => { db.plan[k] = el.value; },
    basicName: (el, { k }) => { const b = db.basics.find(x => x.id === k); if (b && el.value.trim()) b.name = el.value.trim().slice(0, 40); },
    basicMins: (el, { k }) => { const b = db.basics.find(x => x.id === k); if (b) { b.mins = num(el.value, 0, DAY_MIN, b.mins); if (b.from) { if (b.mins) b.to = toClock(toMin(b.from) + b.mins); else { delete b.from; delete b.to; } } setTimeout(render); } },
    set: (el, { k }) => {
      if (k === 'name') { db.settings.name = el.value.trim(); document.getElementById('sync').textContent = (db.settings.name[0] || 'D').toUpperCase(); }
      else if (k === 'followUrl') db.settings.followUrl = cleanUrl(el.value);
      else if (k === 'restAllowance') db.settings.restAllowance = num(el.value === '' ? 4 : el.value, 0, 31, 4);
      else if (k === 'waterGoal') db.settings.waterGoal = Math.max(1, Math.min(20, Math.round(+el.value) || 8));
      else if (k === 'budget') { db.settings.budget = num(el.value === '' ? 0 : el.value, 0, 1e7, 0); clearTimeout(budgetTimer); budgetTimer = setTimeout(render, 700); }
      else if (k === 'glassMl') db.settings.glassMl = Math.max(50, Math.min(1000, Math.round(+el.value) || 250));
      else if (k === 'stepGoal') db.settings.stepGoal = num(el.value === '' ? 8000 : el.value, 1000, 50000, 8000);
      else if (k === 'morningAt' || k === 'nightAt') db.settings[k] = okClock(el.value) ? el.value : '';
    },
  };

  const focusSel = el => '[data-act="' + el.dataset.act + '"]' + ['d', 'id', 'v', 'n', 'k', 'i', 'code'].map(k => (el.dataset[k] != null ? `[data-${k}="${CSS.escape(el.dataset[k])}"]` : '')).join('');
  // The invite link selects itself on tap (a listener here, not an inline onclick, which the CSP would block).
  document.addEventListener('click', e => { if (e.target.matches?.('.inv-url')) e.target.select(); });
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || !A[el.dataset.act]) return;
    if (app.contains(el)) state.refocus = { sel: focusSel(el), until: Date.now() + 1500 };
    A[el.dataset.act](el.dataset, el);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-form]'); if (!f) return;
    e.preventDefault(); document.activeElement?.blur?.(); F[f.dataset.form]?.(f, f.dataset, e);
  });
  let qTimer = 0;
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'q') {   // redraw the grid once typing pauses, not on every key
      state.q = el.value; state.feedMax = FEED_STEP;
      clearTimeout(qTimer); qTimer = setTimeout(() => { const g = document.getElementById('grid'); if (g) g.innerHTML = gridHtml(); }, 150);
      return;
    }
    if (el.tagName === 'TEXTAREA') grow(el);
    if (el.name === 'due' || el.name === 'mins') el.toggleAttribute('data-empty', !el.value);
    if (el.dataset.in && I[el.dataset.in]) { if (I[el.dataset.in](el, el.dataset) !== 'local') save(); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    // the quick add row keeps its topic picker under More whatever the category (an empty one means "guess")
    if (el.name === 'cat' && el.form?.matches('.addrow:not(.quick), .editrow')) el.form.toggleAttribute('data-topic', TOPIC_CATS.has(el.value));
    // A known item brings its usual category with it.
    if (el.name === 'item' && el.form?.dataset.form === 'addSpend') {
      const k = el.value.trim().toLowerCase(), hit = k && [...db.spend].sort((a, b) => b.date.localeCompare(a.date)).find(x => x.item.toLowerCase() === k);
      if (hit) { el.form.cat.value = hit.cat; el.form.sub.value = hit.sub || ''; el.form.removeAttribute('data-new'); }
      return;
    }
    if (el.name === 'cat' && el.form?.matches('.spform')) { el.form.toggleAttribute('data-new', el.value === '__new'); if (el.value === '__new') el.form.newcat.focus(); return; }
    if (el.matches('[data-in="buddy"]')) { render(); return; }          // her new name shows everywhere once typed
    if (el.matches('[data-pday]')) { if (okDate(el.value)) { state.pday = el.value; render(); } return; }
    if (el.matches('[data-jstatus]')) {
      const a = db.apps.find(k => k.id === el.dataset.id); if (!a || !(el.value in JOB)) return;
      a.status = el.value; a.updated = today(); if (a.status !== 'todo' && !a.applied) a.applied = today();
      commit(); return toast(`${a.company}: ${JOB[a.status]}`);
    }
    if (el.matches('[data-aiimg]') && el.files.length) {
      const room = MAX_AI_IMGS - chat.imgs.length, files = [...el.files].slice(0, Math.max(0, room));
      if (el.files.length > room) toast(`Up to ${MAX_AI_IMGS} photos at a time — added ${files.length}`);
      Promise.all(files.map(f => makePhoto(f).catch(() => null))).then(urls => { chat.imgs.push(...urls.filter(Boolean)); render(); });
      return;
    }
    if (el.matches('[data-thumb]') && el.files[0]) {
      if (!idb.db) return toast('This browser cannot store images');
      const d = el.dataset.d;
      makeThumb(el.files[0]).then(url => { day(d); setThumb(d, url); commit(); }).catch(() => toast('Could not read that image'));
      return;
    }
    if (el.matches('[data-mphoto]') && el.files.length) {
      if (!idb.db) return toast('This browser cannot store images');
      const { d, k } = el.dataset; if (!Object.hasOwn(MEALS, k)) return;
      const room = MAX_MEAL_PHOTOS - mealPhotos(d, k).length, files = [...el.files].slice(0, Math.max(0, room));
      if (el.files.length > room) toast(`Up to ${MAX_MEAL_PHOTOS} photos per meal — added ${files.length}`);
      Promise.all(files.map(f => makePhoto(f).then(url => setPhoto(`${d}:m-${k}-${Date.now().toString(36).slice(-6)}${uid().slice(0, 3)}`, url)).catch(() => toast('Could not read one of the images'))))
        .then(() => { day(d); commit(); });
      return;
    }
    if (el.matches('[data-photo]') && el.files.length) {
      if (!idb.db) return toast('This browser cannot store images');
      const d = el.dataset.d, room = MAX_PHOTOS - diaryPhotos(d).length, files = [...el.files].slice(0, Math.max(0, room));
      if (el.files.length > room) toast(`Only ${MAX_PHOTOS} photos a day — added the first ${files.length}`);
      Promise.all(files.map(f => makePhoto(f).then(url => setPhoto(`${d}:${Date.now().toString(36)}${uid().slice(0, 4)}`, url)).catch(() => toast('Could not read one of the images'))))
        .then(() => { day(d); commit(); });
      return;
    }
    if (!el.matches('[data-file]') || !el.files[0]) return;
    el.files[0].text().then(txt => {
      let raw; try { raw = JSON.parse(txt); } catch { raw = null; }
      el.value = '';                                            // so picking the same file again still fires
      if (!raw || typeof raw !== 'object' || !raw.days || typeof raw.days !== 'object') return toast('That file is not a Daylog backup');
      if (!confirm('Replace everything in this browser with the backup?')) return;
      db = cleanDb(raw);
      thumbs = {}; idb.clear(); Object.entries(obj(raw.thumbs)).forEach(([d, url]) => { if (okDate(d)) setThumb(d, url); });
      photos = {}; idb.clear('photos'); Object.entries(obj(raw.photos)).forEach(([k, url]) => setPhoto(k, url));
      commit(); toast('Backup imported');
    }).catch(() => toast('Could not read that file'));
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMore(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (state.edit || state.jedit || state.sedit || state.tedit)) { state.edit = state.jedit = state.sedit = state.tedit = null; render(); } });
  // Folded sections keep their state through the re-render that follows almost every tap.
  document.addEventListener('toggle', e => {
    const el = e.target; if (!el.matches) return;
    if (el.matches('details.addjob')) state.jopen = el.open;
    if (el.matches('details.stats-more')) state.smore = el.open;
    if (el.matches('details.add-more')) state.addMore = el.open;
    if (el.matches('details[data-keep="cover"]')) state.coverOpen = el.open;
    if (el.matches('details[data-sgroup]')) setGroup(el.dataset.sgroup, el.open);
  }, true);
  function focusStartHash() {
    if (location.hash !== '#focus/start') return false;
    history.replaceState(null, '', '#focus'); parseHash(); render();
    const k = focusTarget(today()); if (k && !(timer && !timer.done)) A.focus({ d: today(), id: k.id });
    return true;
  }
  // A button on a timer notification: #timer/more, #timer/done, #timer/stop or #timer/break.
  function timerHash() {
    const m = /^#timer\/(more|done|stop|break)$/.exec(location.hash); if (!m) return false;
    history.replaceState(null, '', '#today'); parseHash();
    const run = { more: 'tMore', done: 'tDone', stop: 'tStop', break: 'tBreak' }[m[1]];
    if (timer || m[1] === 'break') { A[run](); render(); } else { render(); toast('That timer has already ended'); }
    return true;
  }
  window.addEventListener('hashchange', () => { if (timerHash() || focusStartHash()) return; if (parseHash()) { state.edit = null; state.jedit = null; state.sedit = null; render(); app.classList.add('enter'); window.scrollTo(0, 0); } });

  // ---------- sync (Supabase) ----------
  // Every day ("day:DATE"), every thumbnail ("thumb:DATE") and one "meta" doc (settings, diet plan, dates) is a row.
  // `shadow` holds a hash of what last agreed with the server and `at` the server timestamp we saw, so a sync
  // only downloads rows that changed and can tell local edits from remote ones.
  const SKEY = 'daylog.sync', TABLE = 'daylog_docs';
  // The sync library is served from this site (and cached by the service worker), so no third-party script runs here.
  // Until vendor/supabase-2.45.4.js is committed, the same version comes from jsDelivr instead; delete SDK_CDN then.
  const SDK = 'vendor/supabase-2.45.4.js', SDK_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  const cfg = window.DAYLOG_CONFIG || {};
  const sync = { on: !!(cfg.supabaseUrl && cfg.supabaseAnonKey), client: null, user: null, status: 'off', msg: '', busy: false, again: false, timer: 0, last: 0, wiping: false, cleanRev: -1, fullAt: 0 };
  let meta = (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch { return {}; } })();
  // imgh: 1 once the photo and cover hashes in shadow use the short form (see imgHash)
  meta = { uid: meta.uid || null, shadow: meta.shadow || {}, at: meta.at || {}, imgh: meta.imgh || 0 };
  // While this device is being cleared for another account, nothing may write the old account's sync record back.
  const saveMeta = () => { if (sync.wiping) return; try { localStorage.setItem(SKEY, JSON.stringify(meta)); } catch { /* retried next sync */ } };
  // Whose days this device holds, kept apart from the sync record so a wiped or half-written record can't hide it.
  const OWNER_KEY = 'daylog.owner';
  const readOwner = () => { try { return localStorage.getItem(OWNER_KEY); } catch { return null; } };
  const saveOwner = id => { try { localStorage.setItem(OWNER_KEY, id); } catch { /* meta.uid still guards */ } };
  // Another tab signed out or switched account and cleared this device: reload so this tab drops the old days too.
  window.addEventListener('storage', e => { if ((e.key === KEY || e.key === SKEY || e.key === null) && e.newValue === null) { clearTimeout(persistTimer); persistTimer = 0; location.reload(); } });

  const sortKeys = v => Array.isArray(v) ? v.map(sortKeys)
    : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => { if (v[k] !== undefined) o[k] = sortKeys(v[k]); return o; }, {}) : v;
  const hash = v => {
    const s = JSON.stringify(sortKeys(v)); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  // Letters to future you and the weekly coach letters are not in meta: family can read meta, so they live in "private:growth".
  const metaDoc = x => ({ settings: x.settings, plan: x.plan, events: x.events, routines: x.routines, apps: x.apps, topics: x.topics, weeks: x.weeks, basics: x.basics, diet: x.diet,
    goals: x.goals, challenges: x.challenges, books: x.books, gone: x.gone, problems: x.problems, reminders: x.reminders });
  const BLANK_META = hash(metaDoc(blankDb()));
  // Rows: meta, day:DATE, thumb:DATE, photo:DATE:ID, private:DATE (private rows are never readable by family).
  const isThumb = k => k.startsWith('thumb:'), isPhoto = k => k.startsWith('photo:'), isSpend = k => k.startsWith('private:spend:'), TARA_KEY = 'private:tara', isTara = k => k === TARA_KEY, CHAT_ROW = 'private:chat', isChat = k => k === CHAT_ROW,
    GROWTH_ROW = 'private:growth', isGrowth = k => k === GROWTH_ROW, isPriv = k => k.startsWith('private:') && !isSpend(k) && !isTara(k) && !isChat(k) && !isGrowth(k);
  const hasGrowth = () => Object.keys(db.letters).length > 0 || db.future.length > 0 || meta.shadow[GROWTH_ROW] != null;
  // Adds letters this device doesn't have yet (by week for coach letters, by id for future letters). Never removes any.
  const mergeGrowth = (letters, future) => {
    let n = 0;
    for (const [k, l] of Object.entries(cleanLetters(letters))) if (!db.letters[k]) { db.letters[k] = l; n++; }
    const have = new Set(db.future.map(x => x.id));
    for (const x of cleanFuture(future)) if (!have.has(x.id) && !db.gone[x.id]) { db.future.push(x); n++; }
    return n;
  };
  // Expenses: one row per month ("private:spend:2026-11"). A month that has synced once keeps its row even when emptied,
  // so a row missing from the server never means "deleted" and is simply uploaded again.
  const okMonth = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
  const spendDoc = m => ({ items: spendIn(m).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)) });
  const spendKeys = () => [...new Set([...db.spend.map(e => 'private:spend:' + e.date.slice(0, 7)), ...Object.keys(meta.shadow).filter(isSpend)])];
  const setSpend = (m, items) => { if (okMonth(m)) db.spend = [...db.spend.filter(e => !e.date.startsWith(m + '-')), ...cleanSpend(items).filter(e => e.date.startsWith(m + '-'))]; };
  const syncable = k => (!isThumb(k) && !isPhoto(k)) || !!idb.db;          // without IndexedDB we never touch images on the server
  const docKeys = () => ['meta', ...Object.keys(db.days).map(d => 'day:' + d), ...Object.keys(thumbs).map(d => 'thumb:' + d),
    ...Object.keys(photos).map(k => 'photo:' + k), ...Object.keys(db.priv).map(d => 'private:' + d), ...spendKeys(), ...(db.memories.length || meta.shadow[TARA_KEY] != null ? [TARA_KEY] : []),
    ...(chat.msgs.length || chat.cleared || meta.shadow[CHAT_ROW] != null ? [CHAT_ROW] : []), ...(hasGrowth() ? [GROWTH_ROW] : [])].filter(syncable);
  const getDoc = k => (k === 'meta' ? metaDoc(db) : isThumb(k) ? (thumbs[k.slice(6)] ? { img: thumbs[k.slice(6)] } : undefined)
    : isPhoto(k) ? (photos[k.slice(6)] ? { img: photos[k.slice(6)] } : undefined)
    : isSpend(k) ? (spendIn(k.slice(14)).length || meta.shadow[k] != null ? spendDoc(k.slice(14)) : undefined)
    : isTara(k) ? (db.memories.length || meta.shadow[k] != null ? { items: db.memories } : undefined)
    : isChat(k) ? (chat.msgs.length || chat.cleared || meta.shadow[k] != null ? { msgs: chat.msgs, cleared: chat.cleared } : undefined)
    : isGrowth(k) ? (hasGrowth() ? { letters: db.letters, future: db.future } : undefined)
    : isPriv(k) ? (db.priv[k.slice(8)] ? { text: db.priv[k.slice(8)] } : undefined) : db.days[k.slice(4)]);
  const setDoc = (k, v) => {
    rev++;
    if (isThumb(k)) return setThumb(k.slice(6), v?.img);
    if (isPhoto(k)) return setPhoto(k.slice(6), v?.img);
    if (isSpend(k)) return setSpend(k.slice(14), v?.items);
    if (isTara(k)) { db.memories = cleanMemories(v?.items); return; }
    if (isChat(k)) { if (chat.busy) return; chat.cleared = Number(v?.cleared) || 0; chat.msgs = cleanChat(v?.msgs, chat.cleared); chat.undo = null; saveChatLocal(); return; }
    if (isGrowth(k)) { db.letters = cleanLetters(v?.letters); db.future = cleanFuture(v?.future).filter(x => !db.gone[x.id]); return; }
    if (isPriv(k)) { const d = k.slice(8), t = v?.text; if (okDate(d)) { if (typeof t === 'string' && t.trim()) db.priv[d] = t.slice(0, 20000); else delete db.priv[d]; } return; }
    if (k !== 'meta') { if (okDate(k.slice(4)) && v && typeof v === 'object') db.days[k.slice(4)] = v; return; }
    v = obj(v); db.settings = cleanSettings(v.settings); db.plan = cleanPlan(v.plan); db.events = cleanEvents(v.events);
    db.routines = cleanRoutines(v.routines); db.apps = cleanApps(v.apps); db.topics = cleanTopics(v.topics); db.weeks = cleanWeeks(v.weeks); db.basics = cleanBasics(v.basics); db.diet = cleanDiet(v.diet);
    db.goals = cleanGoals(v.goals); db.challenges = cleanChallenges(v.challenges); db.books = cleanBooks(v.books); db.gone = cleanGone(v.gone); db.problems = cleanProblems(v.problems); db.reminders = cleanReminders(v.reminders);
    // A meta row from before "private:growth" (or from a device not updated yet) still carries letters: keep them,
    // and the next sync uploads them to the private row and a meta row without them.
    if (v.letters || v.future) { if (mergeGrowth(v.letters, v.future)) touch(); }
  };
  // Sync hashes. A photo or cover never changes under its key, so it is known by its size and last characters instead
  // of hashing a 200 KB picture. Other rows are remembered: a day until its object is replaced (day(), a sync) or
  // marked dirty, everything else until the data changes at all (rev).
  const isImg = k => isThumb(k) || isPhoto(k);
  const imgHash = img => 'i' + img.length + ':' + img.slice(-64);
  const hashCache = new Map(); let hashDb = null;
  const docHash = (k, d = getDoc(k)) => {
    if (d === undefined) return null;
    if (isImg(k)) return typeof d?.img === 'string' ? imgHash(d.img) : hash(d);
    if (hashDb !== db) { hashCache.clear(); hashDb = db; }   // the whole log was swapped (restore, undo, erase)
    const isDay = k.startsWith('day:'), e = hashCache.get(k);
    if (e && (isDay ? e.v === d && !dirty.has(k) : e.rev === rev)) return e.h;
    const h = hash(d); hashCache.set(k, { h, v: d, rev }); if (isDay) dirty.delete(k);
    return h;
  };
  const remoteHash = (k, r) => (isImg(k) && typeof r?.img === 'string' ? imgHash(r.img) : hash(r));
  const delDoc = k => { rev++; if (isThumb(k)) setThumb(k.slice(6), null); else if (isPhoto(k)) setPhoto(k.slice(6), null); else if (isSpend(k)) setSpend(k.slice(14), []); else if (isTara(k)) db.memories = []; else if (isGrowth(k)) { db.letters = {}; db.future = []; } else if (isPriv(k)) delete db.priv[k.slice(8)]; else if (k !== 'meta') delete db.days[k.slice(4)]; };

  const STATUS = { off: 'Sync is off', out: 'Not signed in', syncing: 'Syncing…', ok: 'Synced', error: 'Sync failed', offline: 'Offline — changes will sync when you are back online' };
  const statusText = () => STATUS[sync.status] + (sync.status === 'error' && sync.msg ? `: ${sync.msg}` : '')
    + (sync.status === 'ok' && sync.last ? ` at ${new Date(sync.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '');
  function setStatus(s, msg = '') {
    sync.status = s; sync.msg = msg;
    const dot = document.getElementById('sync');
    if (dot) { dot.className = 'avatar me s-' + s; dot.title = statusText(); dot.setAttribute('aria-label', 'Account and sync: ' + statusText()); }
    const el = document.getElementById('sync-status');
    if (el) el.textContent = statusText();
  }

  function touch() {
    rev++;   // something wants syncing (the chat saves without save()), so the next sync can't skip its checks
    if (!sync.user || sync.wiping) return;
    clearTimeout(sync.timer); sync.timer = setTimeout(runSync, 800);
  }

  // Live: the server tells this device the moment another device saves a row, and we sync straight away.
  // The event only carries the key and time (images may be dropped from it), the data itself comes from runSync.
  // Deletes can't be filtered per user, so they are picked up by the regular checks instead.
  let live = null, liveTimer = 0;
  function startLive(uid) {
    stopLive();
    const onChange = p => {
      const r = p?.new || {};
      if (r.key && Date.parse(r.updated_at) === meta.at[r.key]) return;     // our own upload coming back
      clearTimeout(liveTimer); liveTimer = setTimeout(runSync, 300);         // several rows in one save: one sync
    };
    live = sync.client.channel('daylog:' + uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: TABLE, filter: 'user_id=eq.' + uid }, onChange)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: TABLE, filter: 'user_id=eq.' + uid }, onChange)
      .subscribe(status => { if (status === 'SUBSCRIBED') runSync(); });     // catch up on anything missed while disconnected
  }
  function stopLive() { if (live) { sync.client?.removeChannel(live); live = null; } clearTimeout(liveTimer); }

  async function runSync() {
    if (!sync.client || !sync.user || sync.wiping) return;
    if (sync.busy) { sync.again = true; return; }
    sync.busy = true; clearTimeout(sync.timer); sync.timer = 0; setStatus('syncing');
    const uid = sync.user.id, tbl = () => sync.client.from(TABLE);
    try {
      // 1. list what the account has, then download only the rows that changed since we last looked
      const at = new Map(), remote = new Map(), sh = meta.shadow, seen = meta.at;
      for (let from = 0; ; from += 1000) {
        const { data, error } = await tbl().select('key,updated_at').eq('user_id', uid).order('key').range(from, from + 999);
        if (error) throw error;
        data.forEach(r => { if (syncable(r.key)) at.set(r.key, Date.parse(r.updated_at)); });
        if (data.length < 1000) break;
      }
      const need = [...at.keys()].filter(k => sh[k] == null || seen[k] !== at.get(k));
      // Nothing new on the server and nothing changed here since the last full sync: skip the merge and the hashing.
      // Every 5 minutes a full pass runs anyway and re-hashes everything, in case a change slipped past the cache.
      const full = Date.now() - sync.fullAt > 5 * 60000;
      if (!full && !need.length && sync.cleanRev === rev && Object.keys(sh).every(k => !syncable(k) || at.has(k))) {
        sync.last = Date.now(); setStatus('ok'); pullSteps(); return;
      }
      if (full) { hashCache.clear(); sync.fullAt = Date.now(); }
      for (let i = 0; i < need.length; i += 40) {
        const { data, error } = await tbl().select('key,data').eq('user_id', uid).in('key', need.slice(i, i + 40));
        if (error) throw error;
        data.forEach(r => remote.set(r.key, r.data));
      }
      if (sync.user?.id !== uid) return;
      // Photo and cover hashes used to be full hashes of the picture: switch the ones that still match to the short
      // form once, so no picture is uploaded again just because the hash changed shape.
      if (meta.imgh !== 1) {
        for (const k of Object.keys(sh)) if (isImg(k) && syncable(k)) { const d = getDoc(k); if (d && hash(d) === sh[k]) sh[k] = docHash(k, d); }
        meta.imgh = 1;
      }

      // 2. merge into local. Local edits not yet uploaded win; everything else follows the server.
      let changed = false;
      for (const k of new Set(['meta', ...at.keys(), ...docKeys(), ...Object.keys(sh).filter(syncable)])) {
        // While Tara is replying the chat is mid-change: leave its row alone (shadow and seen too), so it is fetched
        // and merged after the reply, when send() saves and syncs again.
        if (isChat(k) && chat.busy) continue;
        const loc = getDoc(k), lh = docHash(k, loc);
        const edited = lh !== (sh[k] ?? (k === 'meta' ? BLANK_META : null));
        if (at.has(k)) {
          const r = remote.get(k), rh = remote.has(k) ? remoteHash(k, r) : sh[k];
          if (lh === rh) sh[k] = rh;
          else if (!edited && remote.has(k)) { setDoc(k, r); sh[k] = rh; changed = true; }
          else if (k === 'meta' && remote.has(k) && sh[k] !== rh) {   // both sides changed: keep local settings, union the dates
            const ids = new Set(db.events.map(e => e.id));
            cleanEvents(r?.events).forEach(e => { if (!ids.has(e.id)) db.events.push(e); });
            const rids = new Set(db.routines.map(x => x.id)), jids = new Set(db.apps.map(x => x.id));
            cleanRoutines(r?.routines).forEach(x => { if (!rids.has(x.id)) db.routines.push(x); });
            cleanApps(r?.apps).forEach(x => { if (!jids.has(x.id)) db.apps.push(x); });
            const tids = new Set(db.topics.map(x => x.id));
            (Array.isArray(r?.topics) ? cleanTopics(r.topics) : []).forEach(x => { if (!tids.has(x.id)) db.topics.push(x); });
            for (const [k, w] of Object.entries(cleanWeeks(r?.weeks))) if (!db.weeks[k]) db.weeks[k] = w;
            for (const [key, clean] of [['goals', cleanGoals], ['challenges', cleanChallenges], ['books', cleanBooks], ['problems', cleanProblems], ['reminders', cleanReminders]]) {
              const have = new Set(db[key].map(x => x.id)); clean(r?.[key]).forEach(x => { if (!have.has(x.id)) db[key].push(x); });
            }
            mergeGrowth(r?.letters, r?.future);   // only an old meta row still has them
            for (const [id, d] of Object.entries(cleanGone(r?.gone))) if (!db.gone[id]) db.gone[id] = d;
            for (const key of ['events', 'routines', 'apps', 'topics', 'basics', 'goals', 'challenges', 'books', 'future', 'problems', 'reminders']) if (Array.isArray(db[key])) db[key] = db[key].filter(x => !db.gone[x.id]);
            changed = true;
          }
          else if (k.startsWith('day:') && remote.has(k) && sh[k] !== rh && loc !== undefined) {   // the same day changed here and on another device: keep both
            db.days[k.slice(4)] = fill(mergeDay(loc, r)); dirty.add(k); sh[k] = rh; changed = true;
          }
          else if (isSpend(k) && remote.has(k) && sh[k] !== rh && loc !== undefined) {   // same month edited on two devices: keep every expense
            const ids = new Set(loc.items.map(e => e.id));
            setSpend(k.slice(14), [...loc.items, ...cleanSpend(r?.items).filter(e => !ids.has(e.id) && !db.gone[e.id])]); sh[k] = rh; changed = true;
          }
          else if (isChat(k) && remote.has(k) && sh[k] !== rh && loc !== undefined) {   // talked to her on both devices: keep every message
            if (!chat.busy) { chat.cleared = Math.max(chat.cleared || 0, Number(r?.cleared) || 0); chat.msgs = mergeChat(chat.msgs, cleanChat(r?.msgs, 0), chat.cleared); chat.undo = null; saveChatLocal(); sh[k] = rh; changed = true; }
          }
          else if (isGrowth(k) && remote.has(k) && sh[k] !== rh && loc !== undefined) {   // letters written on both devices: keep all of them
            mergeGrowth(r?.letters, r?.future); sh[k] = rh; changed = true;
          }
          else if (isTara(k) && remote.has(k) && sh[k] !== rh && loc !== undefined) {   // both devices learned something: keep every note
            const ids = new Set(db.memories.map(m => m.id));
            db.memories = cleanMemories([...db.memories, ...cleanMemories(r?.items).filter(m => !ids.has(m.id) && !db.gone[m.id])]); sh[k] = rh; changed = true;
          }
          else if (isPriv(k) && remote.has(k) && sh[k] !== rh && loc !== undefined) {
            const t = both(loc.text, r?.text); if (t) db.priv[k.slice(8)] = t.slice(0, 20000); sh[k] = rh; changed = true;
          }
          seen[k] = at.get(k);
        } else if (sh[k] != null) {                                   // was synced before, now gone from the server
          if (!edited && !isSpend(k) && !isTara(k) && !isChat(k) && !isGrowth(k)) { delDoc(k); changed = true; }
          delete sh[k]; delete seen[k];
        }
      }
      if (changed) { persist(); render(); }
      if (sync.user?.id !== uid || sync.wiping) return;

      // 3. push what differs from the server
      const up = [], pending = {}, now = new Date().toISOString(), local = new Set(docKeys()), pushRev = rev;
      for (const k of local) {
        if (isChat(k) && chat.busy) continue;   // pushed once the reply is in and merged
        const d = getDoc(k), h = docHash(k, d);   // remembered from step 2 unless it changed since
        if (h === null) continue;
        if (sh[k] === h || (k === 'meta' && sh[k] == null && h === BLANK_META)) continue;
        up.push({ user_id: uid, key: k, data: sortKeys(d), updated_at: now }); pending[k] = h;
      }
      const gone = Object.keys(sh).filter(k => syncable(k) && !local.has(k));
      for (let i = 0; i < up.length; i += 20) {
        const part = up.slice(i, i + 20);
        const { error } = await tbl().upsert(part, { onConflict: 'user_id,key' });
        if (error) throw error;
        part.forEach(r => { sh[r.key] = pending[r.key]; seen[r.key] = Date.parse(now); });
      }
      for (let i = 0; i < gone.length; i += 40) {
        const part = gone.slice(i, i + 40);
        const { error } = await tbl().delete().eq('user_id', uid).in('key', part);
        if (error) throw error;
        part.forEach(k => { delete sh[k]; delete seen[k]; });
      }
      sync.last = Date.now(); sync.cleanRev = pushRev; setStatus('ok'); pullSteps();
    } catch (err) {
      setStatus(navigator.onLine === false ? 'offline' : 'error', err?.message || '');
    } finally {
      saveMeta(); sync.busy = false;
      if (sync.again) { sync.again = false; touch(); }
      else if (sync.status === 'syncing') setStatus(sync.user ? 'ok' : 'out');   // bailed out early (account changed mid-sync)
    }
  }

  // One form that does one job at a time: sign in, create an account, or send a password reset email.
  // state.auth is the job picked with the links under it (else the page's own default); messages show in place.
  const authForm = (first = 'signin') => {
    const m = state.auth || first, n = state.authNote, to = (k, l) => `<button type="button" class="linkbtn" data-act="authMode" data-v="${k}">${l}</button>`;
    const title = { signin: 'Sign in', signup: 'Create your account', forgot: 'Reset your password' }[m];
    return `<form class="authform" data-form="auth" data-mode="${m}" aria-label="${title}">
        <h2 class="auth-t">${title}</h2>
        ${m === 'forgot' ? '<p class="muted small">We’ll email you a link to choose a new one.</p>' : ''}
        <label class="field"><span>Email</span><input type="email" name="email" value="${esc(state.authEmail || '')}" required autocomplete="email"></label>
        ${m === 'forgot' ? '' : `<label class="field"><span>Password</span><input type="password" name="password" ${m === 'signup' ? 'minlength="8" maxlength="72" ' : ''}required autocomplete="${m === 'signup' ? 'new-password' : 'current-password'}"></label>`}
        ${m === 'signup' ? '<p class="muted small">At least 8 characters. By creating an account you agree to how Daylog handles your data: <a class="link" href="#privacy">Privacy</a>.</p>' : ''}
        ${n ? `<p class="auth-note${n.bad ? ' bad' : ''}" role="${n.bad ? 'alert' : 'status'}">${esc(n.text)}${n.resend ? ' <button type="button" class="linkbtn" data-act="authResend">Send the email again</button>' : ''}</p>` : ''}
        <div class="row"><button class="btn">${{ signin: 'Sign in', signup: 'Create account', forgot: 'Send reset link' }[m]}</button></div>
        <p class="auth-alt">${m === 'signin' ? to('signup', 'Create an account') + to('forgot', 'Forgot password?') : to('signin', m === 'signup' ? 'I already have an account' : 'Back to sign in')}</p>
      </form>`;
  };
  // Where the links in Supabase's emails lead back to. It must be on the redirect list in Supabase → Authentication.
  const authHome = () => location.origin + location.pathname;
  const authSay = (text, more = {}) => { state.authNote = { text, ...more }; render(); };
  // Supabase's messages in words that say what to do.
  function authError(e) {
    const c = e?.code || '', m = String(e?.message || '');
    if (c === 'email_not_confirmed' || /not confirmed/i.test(m)) return authSay('Confirm your email first: open the link we sent you.', { bad: true, resend: true });
    if (c === 'invalid_credentials' || /invalid login/i.test(m)) return authSay('That email and password don’t match.', { bad: true });
    if (e?.status === 429 || /rate limit|security purposes/i.test(m)) return authSay('Too many tries just now. Wait a few minutes and try again.', { bad: true });
    if (c === 'weak_password') return authSay('That password is too easy to guess. Try a longer one.', { bad: true });
    if (/fetch|network/i.test(m) || navigator.onLine === false) return authSay('Could not reach the sync service. Check your connection.', { bad: true });
    authSay(m || 'Something went wrong. Try again.', { bad: true });
  }

  // ---------- first visit, privacy, new password ----------
  // Someone who has never used Daylog on this device: signed out, nothing logged, and not past this page yet.
  // A device that belongs to an account never sees it, even while the sign-in is still loading.
  const TOUR_KEY = 'daylog.tour';
  const firstVisit = () => sync.on && !sync.user && !meta.uid && !readOwner() && !lsGet(TOUR_KEY) && !db.settings.why && !postDates().length;
  const SAMPLE = [['Revise graphs: BFS and DFS', '25 min · Study', true], ['Submit the DBMS assignment', '1 hr · College', true], ['Evening run', '30 min · Health', false]];
  const FEATURES = [
    ['Pick three', 'Choose the three things that would make today count, then start a timer on the first.'],
    ['Log the day', 'Sleep, water, meals, mood, spending and a diary, each a tap or a line. Switch off what you don’t need.'],
    ['Close it at night', 'A two-minute review moves what is left to tomorrow. Reviewed days build your streak.'],
    ['Share it, if you like', 'Family can follow a read-only page. Your spending and private notes are never on it.'],
  ];
  function viewLanding() {
    return `<section class="land">
      <div class="land-main">
        <h1>Plan the day, log it, review it at night.</h1>
        <p class="land-deck">Daylog is a daybook for your tasks, health, money and diary. It works offline and syncs between your phone and laptop.</p>
        <section class="card land-join" id="join">${authForm('signup')}</section>
        <p class="land-try"><button class="linkbtn" data-act="tryLocal">Try it without an account</button><span class="muted small">Your days stay in this browser until you sign up.</span></p>
      </div>
      <figure class="land-page" aria-label="A sample day in Daylog">
        <p class="issue"><span>${issueLine(today())}</span></p>
        <div class="three-h"><h2>Today’s 3</h2><span class="three-n">2 of 3</span></div>
        <ul class="tops">${SAMPLE.map(([t, m, done]) => `<li class="ftop ro${done ? ' done' : ''}"><span class="check ro" aria-hidden="true"></span><span class="ftop-t"><b>${t}</b><small>${m}</small></span></li>`).join('')}</ul>
        <blockquote class="land-note">Finally understood why BFS needs a queue. Drew it out on paper first, that helped.</blockquote>
        <figcaption class="muted small">A sample page</figcaption>
      </figure>
      <dl class="land-list">${FEATURES.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
      <p class="muted small land-foot">Free to use. No ads. ${cfg.analytics ? 'Visits are counted anonymously. ' : ''}<a class="link" href="#privacy">Privacy</a></p>
    </section>`;
  }

  // Plain words about where the data goes. Keep this true: change it when a service is added or removed.
  function viewPrivacy() {
    const contact = String(cfg.contactEmail || '').trim();
    const part = (t, body) => `<section class="block"><h2>${t}</h2>${body}</section>`;
    return `${mast('Daylog', 'Privacy', 'What is stored, who can see it, and how to remove it')}
    <div class="legal">
    ${part('What is stored', `<p>Without an account, everything stays in this browser. With one, Daylog stores your email, a scrambled (hashed) password, and what you log: tasks, health, meals, mood, spending, diary, photos and settings. If you turn on phone reminders, it also stores the address your browser gives for sending them.</p>`)}
    ${part('Who can see it', `<p>Other users can’t read your entries. Family you invite can read your days, but not your spending or private notes. You can remove them at any time in Settings.</p>
      <p>Entries are encrypted in transit, but not end-to-end. The person who runs this site could technically read what is in the database, so don’t store passwords or anything you could not risk being seen.</p>`)}
    ${part('Services Daylog uses', `<ul><li><b>Supabase</b> stores accounts and synced entries. Confirmation and reset emails go out through it or an email provider connected to it.</li><li><b>Vercel</b> hosts the site.</li><li><b>Google Fonts and jsDelivr</b> deliver fonts and the sync library, so they see your IP address.</li>
      <li><b>Your browser’s push service</b> (Google, Apple or Mozilla) delivers reminders, if you turn them on.</li>
      <li><b>Anthropic</b> receives your messages, photos you attach and your Daylog entries when you use the AI chat or weekly letter, if your account has it. Private notes are left out.</li>
      <li><b>ElevenLabs</b> receives the text of spoken replies, if you turn on voice. Speaking instead of typing uses your browser’s own speech service.</li></ul>
      ${cfg.analytics ? '<p><b>Visit counts:</b> Vercel Web Analytics counts visits to the site without cookies: the site that sent you here, your country, and your type of device and browser. It never receives what you log, your email, or which page of Daylog you are on.</p>' : ''}
      <p>Daylog has no ads, and your data is not sold.</p>`)}
    ${part('Taking it with you, or deleting it', `<p>Settings → Data exports everything as a file. Settings → Account → Delete account removes your account and everything synced to it straight away. Copies in the database’s routine backups go when those backups expire.</p>`)}
    ${contact ? part('Questions', `<p>Write to <a class="link" href="mailto:${esc(contact)}">${esc(contact)}</a>.</p>`) : ''}
    <p><a class="btn" href="#focus">Back to Daylog</a></p></div>`;
  }

  // Opened from the reset email: signed in by its link, and asked for a new password before anything else.
  // Kept for the tab, since adopting the account may reload the page first.
  const RECOVER_KEY = 'daylog.recover';
  let recoverOn = (() => { try { return sessionStorage.getItem(RECOVER_KEY) === '1'; } catch { return false; } })();
  const setRecover = v => { recoverOn = v; try { if (v) sessionStorage.setItem(RECOVER_KEY, '1'); else sessionStorage.removeItem(RECOVER_KEY); } catch { /* this page only */ } };
  const recovering = () => recoverOn && !!sync.user;
  function viewRecover() {
    return `<section class="card join"><div><span class="kicker">${esc(sync.user.email)}</span><h1>Choose a new password</h1></div>
      <form class="authform" data-form="newPass">
        <label class="field"><span>New password</span><input type="password" name="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
        <p class="muted small">At least 8 characters.</p>
        <div class="row"><button class="btn">Save password</button><button type="button" class="btn ghost" data-act="recoverSkip">Not now</button></div>
      </form></section>`;
  }

  // ---------- family: who can read your days, and whose days you can read ----------
  const VTABLE = 'daylog_viewers', WEEK_MS = 7 * 864e5;
  // hearts: days on your own log that family sent love to ({ day: [viewer ids] }); heartsOk is false until the table exists.
  const fam = { mine: null, owners: [], loaded: false, missing: false, sel: null, fresh: null, inviteName: undefined, hearts: {}, heartsOk: false };
  const resetFamily = () => { fam.mine = null; fam.owners = []; fam.loaded = false; fam.missing = false; fam.sel = null; fam.fresh = null; fam.hearts = {}; fam.heartsOk = false; };
  const HTABLE = 'daylog_hearts';
  const viewerName = id => { const r = (fam.mine || []).find(v => v.viewer_id === id); return r ? r.label || (r.viewer_email || 'Family').split('@')[0] : 'Family'; };
  async function loadHearts() {
    const me = sync.user?.id; if (!me) return;
    const { data, error } = await sync.client.from(HTABLE).select('day,viewer_id').eq('owner_id', me).gte('day', add(today(), -120));
    if (sync.user?.id !== me) return;                                    // signed out or switched meanwhile
    if (error) { fam.heartsOk = false; return; }
    fam.heartsOk = true; fam.hearts = {};
    for (const r of data) (fam.hearts[r.day] = fam.hearts[r.day] || []).push(r.viewer_id);
  }
  const heartLine = d => { const who = fam.hearts[d]; return who?.length ? `<p class="loved">${HEART_ICO}<span><b>${esc(who.map(viewerName).join(', '))}</b> sent love for this day</span></p>` : ''; };
  async function toggleHeart(o, d) {
    const me = sync.user?.id; if (!me) return;
    const on = o.hearts.has(d);
    on ? o.hearts.delete(d) : o.hearts.add(d); render();
    const q = sync.client.from(HTABLE);
    const { error } = on ? await q.delete().eq('owner_id', o.id).eq('day', d).eq('viewer_id', me) : await q.insert({ owner_id: o.id, day: d });
    // Already there (sent from another device): that is what was wanted, so keep it filled.
    if (error && !(!on && error.code === '23505')) {
      on ? o.hearts.add(d) : o.hearts.delete(d); render();
      loadOwner(o.id, true).catch(() => {});                             // this view may be stale: fetch the real hearts
      return toast('Could not send that. Try again in a moment.');
    }
    if (!on) toast('Love sent');
  }
  const famOwner = () => fam.owners.find(o => o.id === fam.sel) || fam.owners[0] || null;
  const inviteUrl = code => new URL('#join/' + code, location.href.split('#')[0]).href;
  const pendingJoin = () => { try { return localStorage.getItem(JOIN_KEY); } catch { return null; } };
  const clearJoin = () => { try { localStorage.removeItem(JOIN_KEY); } catch { /* fine */ } state.join = null; };

  async function loadFamily() {
    if (!sync.user) return;
    const me = sync.user.id;
    const { data, error } = await sync.client.from(VTABLE).select('*').order('created_at');
    if (sync.user?.id !== me) return;
    if (error) { fam.missing = true; fam.loaded = true; fam.mine = []; render(); return; }
    fam.missing = false;
    fam.mine = data.filter(r => r.owner_id === me);
    const ids = [...new Set(data.filter(r => r.viewer_id === me).map(r => r.owner_id))];
    fam.owners = fam.owners.filter(o => ids.includes(o.id));
    await Promise.all([...ids.map(id => loadOwner(id, false)), loadHearts()]);
    if (sync.user?.id !== me) return;
    fam.loaded = true;
    // Someone who only reads (no days of their own) lands on the shared days.
    if (fam.owners.length && state.view === 'focus' && !postDates().length) go('family');
    else render();
  }
  async function loadOwner(id, redraw) {
    // The login can end while this loads: check it is still the same viewer after every wait.
    const me = sync.user?.id; if (!me) return;
    const rows = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await sync.client.from(TABLE).select('key,data').eq('user_id', id).not('key', 'like', 'photo:%').order('key').range(from, from + 499);
      if (sync.user?.id !== me || error) return;
      rows.push(...data);
      if (data.length < 500) break;
    }
    const raw = { days: {} }, th = {};
    for (const r of rows) {
      if (r.key === 'meta') Object.assign(raw, obj(r.data));
      else if (r.key.startsWith('day:') && okDate(r.key.slice(4))) raw.days[r.key.slice(4)] = r.data;
      else if (isThumb(r.key) && okImg(r.data?.img)) th[r.key.slice(6)] = r.data.img;
    }
    // Letters are private now, but an older meta row may still carry them: never show them to family.
    delete raw.letters; delete raw.future;
    const hearts = new Set(), hz = await sync.client.from(HTABLE).select('day').eq('owner_id', id).eq('viewer_id', me);
    if (sync.user?.id !== me) return;
    const old = fam.owners.find(o => o.id === id);
    if (!hz.error) hz.data.forEach(r => hearts.add(r.day));
    const o = { id, db: cleanDb(raw), thumbs: th, photos: old ? old.photos : {}, photoDays: old ? old.photoDays : new Set(), at: Date.now(), hearts, heartsOk: !hz.error };
    o.db.priv = {};
    fam.owners = [...fam.owners.filter(x => x.id !== id), o];
    if (redraw) { o.photoDays.clear(); render(); }
  }
  async function loadPhotos(o, d) {
    o.photoDays.add(d);
    const { data, error } = await sync.client.from(TABLE).select('key,data').eq('user_id', o.id).like('key', `photo:${d}:%`);
    if (error) { o.photoDays.delete(d); return; }
    for (const k of Object.keys(o.photos)) if (k.startsWith(d + ':')) delete o.photos[k];
    data.forEach(r => { const k = r.key.slice(6); if (okPhotoKey(k) && okImg(r.data?.img)) o.photos[k] = r.data.img; });
    photoIdx.delete(o.photos); rev++;   // changed in place: rebuild its photo index and the remembered day lists
    if (state.view === 'family' && state.fday === d) render();
  }
  // Renders a family member's days with the same pages you use for your own, read-only.
  function asOwner(o, fn) {
    const keep = { db, thumbs, photos };
    db = o.db; thumbs = o.thumbs; photos = o.photos; viewing = o;
    try { return fn(); } finally { db = keep.db; thumbs = keep.thumbs; photos = keep.photos; viewing = null; }
  }

  async function claimInvite() {
    const code = state.join || pendingJoin();
    if (!code || !sync.user) return;
    const { data, error } = await sync.client.rpc('daylog_accept_invite', { p_code: code });
    clearJoin();
    if (error) return toast('Could not open that invite. Try the link again in a moment.');
    if (!data) return toast('That invite link has expired or was already used. Ask for a new one.');
    fam.sel = data;
    if (state.view === 'join' || state.view === 'focus') go('family');
    setTimeout(() => toast('You can now see their days'), 300);
  }
  async function famInvite() {
    if (!sync.user) return toast('Sign in first');
    const { data, error } = await sync.client.from(VTABLE).insert({}).select('code').single();
    if (error) return toast(fam.missing ? 'Family sharing needs the database update first' : 'Could not create an invite: ' + error.message);
    fam.fresh = data.code; await loadFamily();
  }
  async function famRemove(code) {
    const { error } = await sync.client.from(VTABLE).delete().eq('code', code);
    if (error) return toast('Could not remove: ' + error.message);
    if (fam.fresh === code) fam.fresh = null;
    await loadFamily(); toast('Removed');
  }
  async function famShare(code, share) {
    const url = inviteUrl(code), who = db.settings.name.split(' ')[0];
    if (share && navigator.share) {
      try { await navigator.share({ title: 'Daylog', text: `${who ? who + ' wants' : 'I want'} you to see ${who ? 'their' : 'my'} days on Daylog. Open this link and make an account:`, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('Invite link copied'); }
    catch { prompt('Copy this invite link:', url); }
  }

  function familyCard() {
    if (!sync.on) return '';
    const head = sub => `<div class="card-head"><div><h2>${ico('family')} Family</h2><span class="muted">${sub}</span></div></div>`;
    const what = `They sign in with their own account and can read your days: tasks, diary, mood, photos, sleep, water, cardio, diet, placements and DSA. They also see your DSA problem log and reminders. They can never change anything, and never see private notes, letters, expenses or your chats with ${esc(her())}.`;
    if (!sync.user) return `<section class="card fam">${head('Let family follow your days')}<p class="muted small">Sign in under Sync first. ${what}</p></section>`;
    if (fam.missing) return `<section class="card fam">${head('Needs a one-time database update')}<p class="muted small">Run the “Family viewers” part of supabase.sql in your Supabase project, then reload.</p></section>`;
    if (!fam.mine) return `<section class="card fam">${head('Loading…')}</section>`;
    const now = Date.now(), live = fam.mine.filter(r => r.viewer_id), open = fam.mine.filter(r => !r.viewer_id && now - Date.parse(r.created_at) < WEEK_MS);
    const left = r => Math.max(1, Math.ceil((Date.parse(r.created_at) + WEEK_MS - now) / 864e5));
    return `<section class="card fam">${head(live.length ? `${live.length} ${live.length === 1 ? 'person follows' : 'people follow'} your days` : 'Nobody can see your days yet')}
      ${live.length ? `<ul class="famlist">${live.map(r => `<li><span class="avatar sm" aria-hidden="true">${esc((r.viewer_email || '?')[0].toUpperCase())}</span>
        <span class="fam-who"><b>${esc(r.label || r.viewer_email || 'Viewer')}</b>${r.label ? `<span class="muted small">${esc(r.viewer_email || '')}</span>` : ''}
          <label class="fam-label"><span class="muted small">Show as</span><input value="${esc(r.label || '')}" placeholder="Mom" maxlength="30" data-in="famLabel" data-k="${r.code}" aria-label="Name for ${esc(r.viewer_email || 'this viewer')}"></label><span class="muted small">Following since ${nice(iso(new Date(r.accepted_at || r.created_at)), { day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
        <button class="btn ghost sm" data-act="famRemove" data-code="${r.code}" data-who="${esc(r.viewer_email || 'them')}">Remove</button></li>`).join('')}</ul>` : ''}
      ${open.map(r => `<div class="invite ${r.code === fam.fresh ? 'fresh' : ''}">
        <div class="inv-top"><b>Invite link</b><span class="muted small">Works once · expires in ${left(r)} day${left(r) === 1 ? '' : 's'}</span></div>
        <input class="inv-url" readonly value="${esc(inviteUrl(r.code))}" aria-label="Invite link">
        <div class="row"><button class="btn" data-act="${navigator.share ? 'famShare' : 'famCopy'}" data-code="${r.code}">${navigator.share ? 'Send link' : 'Copy link'}</button>
          ${navigator.share ? `<button class="btn ghost" data-act="famCopy" data-code="${r.code}">Copy</button>` : ''}
          <button class="btn ghost" data-act="famRemove" data-code="${r.code}">Cancel</button></div></div>`).join('')}
      ${open.length ? '' : `<button class="btn" data-act="famInvite">Create invite link</button>`}
      <p class="muted small">${what}</p></section>`;
  }

  function viewJoin() {
    const code = state.join || pendingJoin();
    if (code && fam.inviteName === undefined && sync.client) {
      fam.inviteName = null;
      sync.client.rpc('daylog_invite_name', { p_code: code }).then(({ data, error }) => { fam.inviteName = error ? '' : data || ''; if (state.view === 'join') render(); });
    }
    const name = fam.inviteName, who = name ? esc(name) : 'Someone';
    const body = !code ? '<p class="desc">This invite link is not complete. Ask for the link again.</p>'
      : !sync.on ? '<p class="desc">Sign-in is not set up on this site.</p>'
      : !sync.client ? '<p class="desc">Connecting…</p>'
      : sync.user ? '<p class="desc">Opening their days…</p>'
      : name === '' ? '<p class="desc">This invite link has expired or was already used. Ask for a new one.</p>'
      : `<p class="desc">${who} wants you to see their days on Daylog: what they planned, what got done, their diary and photos.</p>
        <p class="muted small">Make an account with your email and a password (or sign in if you have one). You will only be able to read, never change anything.</p>${authForm('signup')}`;
    return `<section class="card join"><div class="join-h"><span class="avatar lg" aria-hidden="true">${name ? esc(name[0].toUpperCase()) : 'd'}</span>
      <div><span class="kicker">An invitation · read only</span><h1>${name ? `Follow ${who}’s days` : 'You’re invited'}</h1></div></div>${body}</section>`;
  }

  function viewFamily() {
    if (!sync.on || !sync.user) return `<section class="card join"><span class="kicker">Shared with you</span><h1>Family</h1><p class="desc">Sign in to see the days people have shared with you.</p>${sync.client ? authForm() : ''}</section>`;
    if (!fam.loaded) return '<p class="empty wide">Loading…</p>';
    const o = famOwner();
    if (!o) return `${mast('Shared with you', 'Family')}${emptyState('days', 'Nobody has shared their days yet.', 'Ask them to send you an invite link from their Settings.').replace('class="empty"', 'class="empty wide"')}`;
    if (state.fday) {
      if (!o.photoDays.has(state.fday)) loadPhotos(o, state.fday);
      return asOwner(o, viewDay);
    }
    return asOwner(o, () => familyFeed(o));
  }
  function familyFeed(o) {
    const s = db.settings, posts = postDates(), ym = today().slice(0, 7), last = posts[0];
    const mdays = posts.filter(d => d.startsWith(ym)).map(peek);
    const tasks = mdays.flatMap(counted), done = tasks.filter(t => t.done).length;
    const moods = mdays.map(x => x.mood).filter(Boolean), avgMood = moods.length ? MOOD[Math.round(moods.reduce((a, b) => a + b, 0) / moods.length)] : '–';
    const cardio = mdays.filter(x => x.cardio.status === 'done').length;
    const apps = db.apps.filter(openApp), offers = db.apps.filter(a => a.status === 'offer');
    const pick = fam.owners.length > 1 ? `<div class="chips" role="group" aria-label="Whose days">${fam.owners.map(x => `<button type="button" class="${x === o ? 'on' : ''}" data-act="famPick" data-id="${x.id}" aria-pressed="${x === o}">${esc(x.db.settings.name || 'Someone')}</button>`).join('')}</div>` : '';
    const first = (s.name || '').split(' ')[0] || 'Their';
    const tday = peek(today()), tc = counted(tday), tdone = tc.filter(t => t.done).length;
    const todayLine = !hasContent(tday, today()) ? `${esc(first)} hasn't logged anything today yet.`
      : [tc.length ? `${tdone} of ${tc.length} tasks done` : '', tday.mood ? `feeling ${MOOD[tday.mood].toLowerCase()}` : '', tday.review.done ? 'day reviewed' : ''].filter(Boolean).join(' · ') || 'Logged something today.';
    const shelfEmpty = emptyState('days', 'No days logged yet.', 'Each day shows up here as a book on the shelf.').replace('class="empty"', 'class="empty wide"');
    const book = s.name ? `${esc(first)}’s daybook` : 'Their daybook';
    const famActs = `<div class="channel-actions">${followBtn()}<button class="btn ghost sm" data-act="famRefresh">Refresh</button></div>`;
    if (document.body.classList.contains('viewer') || viewerMode()) {
      const tp = topOf(today()), note = tday.note.trim(), wk = Array.from({ length: 7 }, (_, i) => add(today(), i - 6));
      return `${pick}
    ${mast('Shared with you · read only', book, `${last ? `Hello. ${rel(last) === 'Today' ? `${esc(first)} wrote in it today` : `Last written ${rel(last).toLowerCase()}`}.` : 'Nothing written in it yet.'}`, famActs, 'fam-mast')}
    <a class="card vtoday" href="#family/${today()}"><span class="vt-h kicker">Today</span><b>${todayLine}</b><span class="vt-go" aria-hidden="true">›</span></a>
    ${tp.length || tday.mood || note ? `<section class="fam-day">
      ${tp.length ? `<div class="three-h"><h2>Today’s 3</h2><span class="three-n">${tp.filter(k => k.done).length} of ${tp.length} done</span></div>
      <ul class="tops" aria-label="Today’s 3">${tp.map(k => `<li class="ftop ro${k.done ? ' done' : ''}"><span class="check ro" aria-hidden="true"></span><span class="ftop-t"><b>${esc(k.text)}</b><small>${k.done ? 'Done' : 'Not yet'}</small></span></li>`).join('')}</ul>` : ''}
      ${tday.mood ? `<p class="fam-mood m-${tday.mood}"><i aria-hidden="true"></i><span class="kicker">Feeling</span><em>${MOOD[tday.mood]}</em></p>` : ''}
      ${note ? `<blockquote class="pull"><span class="kicker">From the diary</span><span class="pull-q">${esc(note.length > 240 ? note.slice(0, 240).trim() + '…' : note)}</span></blockquote>` : ''}
    </section>` : ''}
    <section class="fam-week"><div class="three-h"><h2>This week</h2></div><div class="fw-row">${wk.map(d => `<a class="fw${d === today() ? ' now' : ''}" href="#family/${d}" aria-label="${nice(d, LONG)}">${thumb(d, peek(d), 'sm')}</a>`).join('')}</div></section>
    <h2 class="feed-h">All days</h2>
    <div class="grid-feed">${posts.length ? posts.map(vcard).join('') : shelfEmpty}</div>
    <details class="card vmore"><summary>More about ${esc(first === 'Their' ? 'them' : first)}: month, mood, placements</summary>
    <div class="tiles">
      <div class="tile"><b>${tasks.length ? Math.round(done / tasks.length * 100) + '%' : '–'}</b><span>tasks done this month</span></div>
      <div class="tile"><b>${avgMood}</b><span>usual mood this month</span></div>
      <div class="tile"><b>${cardio}</b><span>cardio sessions this month</span></div>
      <div class="tile"><b>${apps.length}</b><span>placements in progress</span></div>
    </div>
    ${moodCard(Array.from({ length: 14 }, (_, i) => add(today(), i - 13)))}
    ${deadlineBoard()}
    ${apps.length || offers.length ? `<section class="card"><div class="card-head"><div><h2>Placements</h2></div></div>
      <ul class="famjobs">${[...offers, ...apps].map(a => `<li><b>${esc(a.company)}</b><span class="muted">${esc(a.role)}</span><span class="jstat j-${a.status}">${JOB[a.status]}</span></li>`).join('')}</ul></section>` : ''}
    </details>
    <p class="muted small vfoot">You can only read ${esc(first === 'Their' ? 'these' : first + '’s')} days, never change them. <a class="link" href="#settings">Settings</a></p>`;
    }
    return `${pick}
    ${mast(`Shared with you · ${posts.length} day${posts.length === 1 ? '' : 's'} · ${logStreak()}-day streak`, book, last ? `Last update ${rel(last).toLowerCase()}` : 'No days yet', famActs, 'fam-mast')}
    <div class="tiles">
      <div class="tile"><b>${tasks.length ? Math.round(done / tasks.length * 100) + '%' : '–'}</b><span>tasks done this month${tasks.length ? ` (${done} of ${tasks.length})` : ''}</span></div>
      <div class="tile"><b>${avgMood}</b><span>usual mood this month</span></div>
      <div class="tile"><b>${cardio}</b><span>cardio sessions this month</span></div>
      <div class="tile"><b>${apps.length}${offers.length ? `<small>+${offers.length} offer${offers.length > 1 ? 's' : ''}</small>` : ''}</b><span>placements in progress</span></div>
    </div>
    ${boardHtml(today())}
    ${deadlineBoard()}
    ${avgTimeCard(Array.from({ length: 7 }, (_, i) => add(today(), i - 6)))}
    ${moodCard(Array.from({ length: 14 }, (_, i) => add(today(), i - 13)))}
    ${apps.length || offers.length ? `<section class="card"><div class="card-head"><div><h2>Placements</h2><span class="muted">Where applications stand</span></div></div>
      <ul class="famjobs">${[...offers, ...apps].map(a => `<li><b>${esc(a.company)}</b><span class="muted">${esc(a.role)}</span><span class="jstat j-${a.status}">${JOB[a.status]}</span></li>`).join('')}</ul></section>` : ''}
    <h2 class="feed-h">Days</h2>
    <div class="grid-feed">${posts.length ? posts.map(vcard).join('') : shelfEmpty}</div>`;
  }

  function syncCard() {
    const head = (t, sub) => `<div class="card-head"><div><h2>${t}</h2><span class="muted">${sub}</span></div></div>`;
    if (!sync.on) return `<section class="card">${head('Sync', 'Off. Add your Supabase project URL and key to config.js to sign in and use Daylog on every device.')}</section>`;
    if (!sync.client) return `<section class="card">${head('Sync', 'Could not reach the sync service. Check your connection and reload.')}</section>`;
    if (!sync.user) return `<section class="card">${head('Sync', 'Sign in to keep your days on every device. What is already in this browser gets uploaded.')}${authForm()}</section>`;
    return `<section class="card">${head('Sync', `Signed in as ${esc(sync.user.email)}`)}
      <p class="empty" id="sync-status">${esc(statusText())}</p>
      <div class="row"><button class="btn" data-act="syncNow">Sync now</button><button class="btn ghost" data-act="signOut">Sign out</button></div>
      ${state.delOpen ? `<form class="authform del-acc" data-form="deleteAccount">
        <p><b>Delete your account?</b> This removes your account, every synced day, photo and note, and this device’s copy. Family you invited loses access. It cannot be undone, so export a backup first if you want one.</p>
        <label class="field"><span>Your password</span><input type="password" name="password" required autocomplete="current-password"></label>
        ${state.delNote ? `<p class="auth-note bad" role="alert">${esc(state.delNote)}</p>` : ''}
        <div class="row"><button class="btn danger">Delete account</button><button type="button" class="btn ghost" data-act="delAccount">Keep it</button></div></form>`
      : '<p class="acc-foot"><button class="linkbtn" data-act="delAccount">Delete account</button><a class="link" href="#privacy">Privacy</a></p>'}</section>`;
  }

  // Sign out uploads what is left, then removes this account's days, photos, notes, chat and phone reminders from the
  // device, so whoever uses it next starts empty. Theme and voice settings stay.
  // The sync record goes first: once it is gone, other open tabs stop writing (see wipedHere), so they can't put
  // the days back in the moment between removing it and removing the days.
  const PERSONAL_KEYS = [SKEY, OWNER_KEY, KEY, TIMER_KEY, FIRED_KEY, 'daylog.stepslog', CHAT_KEY, JOIN_KEY, PUSH_KEY, NAG_KEY];
  const unsynced = () => docKeys().filter(k => { const h = docHash(k); if (h === null) return false; return h !== meta.shadow[k] && !(k === 'meta' && h === BLANK_META); }).length;
  async function forgetLocal() {
    clearTimeout(persistTimer); persistTimer = 0;   // a write still waiting must not put the days back
    for (const k of PERSONAL_KEYS) try { localStorage.removeItem(k); } catch { /* blocked storage: nothing to remove */ }
    try { idb.db?.close(); idb.db = null; } catch { /* already closed */ }
    await new Promise(res => { try { const r = indexedDB.deleteDatabase('daylog'); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch { res(); } });
  }
  async function signOutAndForget() {
    if (!sync.client) return;
    toast('Saving your last changes…');
    for (let i = 0; i < 50 && sync.busy; i++) await new Promise(r => setTimeout(r, 200));
    await runSync();
    const left = unsynced();
    if (left && !confirm(`${left} change${left === 1 ? '' : 's'} on this device ${left === 1 ? "hasn't" : "haven't"} reached your account yet (no connection?). Sign out anyway and lose ${left === 1 ? 'it' : 'them'}?`)) return;
    try { await pushRefresh(); const v = push.sub; if (v) { await sync.client.from('daylog_push').delete().eq('endpoint', v.endpoint); await v.unsubscribe(); } } catch { /* the server forgets dead devices on its own */ }
    sync.signingOut = true;
    try { await sync.client.auth.signOut({ scope: 'local' }); } catch { /* the session is dropped below anyway */ }
    await forgetLocal();
    location.replace(location.pathname + '#focus'); location.reload();
  }

  function initSync() {
    sync.client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    sync.client.auth.onAuthStateChange((ev, session) => setTimeout(() => {
      if (ev === 'PASSWORD_RECOVERY') { setRecover(true); if (sync.user) render(); }   // came from a reset email
      if (sync.wiping) return;                                           // reloading into a clean device
      const u = session?.user || null, was = sync.user?.id || null;
      const first = !sync.known; sync.known = true;
      if ((u?.id || null) === was && sync.status !== 'off') { if (first) render(); return; }
      // This device still holds another account's days (its login ran out and someone else signed in): clear them first,
      // so they are never uploaded into this account. The new user is only adopted after that, so no sync can run with
      // the old account's records. A device that was only used signed out keeps and uploads its days.
      const owner = meta.uid || readOwner();
      if (u && owner && owner !== u.id) {
        sync.wiping = true; sync.user = null; stopLive(); clearTimeout(sync.timer);
        forgetLocal().then(() => location.reload()); return;
      }
      sync.user = u;
      if (u) {
        if (meta.uid !== u.id) { meta = { uid: u.id, shadow: {}, at: {}, imgh: 1 }; sync.cleanRev = -1; saveMeta(); }
        if (readOwner() !== u.id) saveOwner(u.id);
        runSync(); startLive(u.id); ensurePush(); aiCheck();
        claimInvite().then(loadFamily).catch(() => {});
      } else {
        // Another tab signed out and cleared this device: reload so this tab can't write the old days back.
        let wiped = false; try { wiped = localStorage.getItem(SKEY) === null; } catch { /* blocked storage */ }
        if (was && !sync.signingOut && wiped) { location.reload(); return; }
        setStatus('out'); resetFamily(); stopLive();
        // Signed out without tapping Sign out (the login expired or was ended elsewhere): say so loudly.
        if (was && !sync.signingOut) toast('Signed out — this device stopped syncing. Sign in on Focus to send your changes.');
        sync.signingOut = false;
      }
      render();   // every page can depend on who is signed in (Tara, Plan, Insights…); typing and focus survive a render
    }, 0));
    // Leaving the app (switching apps, locking the phone, closing the tab): upload now instead of waiting for the
    // 1.5 s debounce, which a phone often never gets once the app is in the background.
    const flush = () => { if (sync.user && sync.timer) { clearTimeout(sync.timer); sync.timer = 0; runSync(); } };
    // Coming back: fetch what other devices changed. A laptop window that stays on screen never fires
    // visibilitychange, so window focus counts too, and an open, visible window also checks every minute.
    const pull = (minGap) => { if (sync.user && !document.hidden && Date.now() - sync.last > minGap) runSync(); };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return flush();
      pull(5000);
      if (sync.user && fam.loaded) loadHearts().then(() => { if (onDays() || state.view === 'day') render(); });
      const o = famOwner(); if (o && state.view === 'family' && Date.now() - o.at > 60000) loadOwner(o.id, true).catch(() => {});
    });
    window.addEventListener('pagehide', flush);
    window.addEventListener('focus', () => pull(5000));
    setInterval(() => pull(55000), 60000);
    if (state.view === 'join' || state.view === 'focus') render();   // Focus shows a sign-in card once sign-in is ready
    window.addEventListener('online', runSync);
  }
  function startSync() {
    if (!sync.on) return;
    setStatus('out');
    if (window.supabase) return initSync();
    const load = (src, next) => {
      const s = document.createElement('script');
      s.src = src; if (/^https:/.test(src)) s.crossOrigin = 'anonymous';   // CORS, so the service worker may cache it
      s.onload = () => { initSync(); if (state.view === 'settings') render(); };
      s.onerror = () => { s.remove(); if (next) load(next); else { setStatus('offline'); render(); } };
      document.head.append(s);
    };
    load(SDK, SDK_CDN);
  }

  // ---------- visit counts (Vercel Web Analytics, only with analytics: true in config.js) ----------
  // Invite and password reset links carry secret codes after the #, so only the bare address is ever sent. beforeSend is
  // queued before the script loads, and the script runs it before its first request.
  function countVisits() {
    if (!cfg.analytics || /^(localhost|127\.|\[::1\])/.test(location.hostname)) return;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.va('beforeSend', e => ({ ...e, url: location.origin + location.pathname }));
    const s = document.createElement('script'); s.src = '/_vercel/insights/script.js'; s.defer = true;
    document.head.append(s);
  }

  // ---------- boot ----------
  countVisits();
  // Focus is the first screen (no address means Focus). "Open Daylog on Focus" also sends a fresh open of #today there;
  // with it switched off, a fresh open with no address goes to Today instead, so the setting still does something.
  try {
    const fresh = !sessionStorage.getItem('daylog.open'); sessionStorage.setItem('daylog.open', '1');
    if (db.settings.focusStart && fresh && location.hash === '#today') history.replaceState(null, '', '#focus');
    else if (!db.settings.focusStart && fresh && !location.hash) history.replaceState(null, '', '#today');
  } catch { /* storage blocked: open where the link says */ }
  // An email link that expired or was already used comes back as #error=…: say so and offer the form again.
  if (/^#error=/.test(location.hash)) {
    const p = new URLSearchParams(location.hash.slice(1)), late = p.get('error_code') === 'otp_expired';
    state.auth = late ? 'forgot' : 'signin';
    state.authNote = { bad: true, text: late ? 'That email link has expired or was already used. Already confirmed? Sign in. Otherwise ask for a new link.' : 'That email link did not work. Try signing in.' };
    history.replaceState(null, '', '#focus');
  }
  parseHash();
  setStatus('off');
  render();
  paintChrome();
  paintTimer();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    // The service worker cached a newer version than the one running (it opens from cache, then checks): offer it.
    navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'daylog-update') toast('New version ready', () => location.reload(), 'Refresh'); });
  }
  cameBack(true);
  setInterval(checkReminders, 30000);
  if (canPush()) pushRefresh().finally(() => { checkReminders(); if (state.view === 'focus') render(); }); else checkReminders();
  setInterval(() => { if (!document.hidden) seen(); }, 30 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = Date.now(); flushPersist(); return; } checkReminders(); cameBack(); });
  // Saving waits 300 ms for typing to pause; a phone may kill a hidden or closing page before that, so write now.
  window.addEventListener('pagehide', flushPersist);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', paintChrome);
  // Sync only starts once thumbnails are loaded, otherwise they would look deleted and be removed from the server.
  // Home-screen shortcut "Log water": adds a glass to today and lands on Focus.
  timerHash() || focusStartHash();
  if (location.hash === '#do-water') { const x = day(today()); x.water = Math.min(40, x.water + 1); save(); history.replaceState(null, '', '#focus'); state.view = 'focus'; render(); setTimeout(() => toast(`Water: ${x.water} of ${db.settings.waterGoal} glasses`), 300); }
  idb.open().then(() => Promise.all([idb.all(), idb.all('photos')])).then(([t, p]) => { thumbs = t; photos = p; if (Object.keys(t).length || Object.keys(p).length) render(); startSync(); });
})();
