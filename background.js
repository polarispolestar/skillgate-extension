/* SkillGate background worker: AI tutor agents, lesson prefetch queue, and site blocking. */
import * as AI from './ai.bundle.js';

import './local-ai.js';
import './teach.js'; // for its sum checker
import './core-lessons.js';
import './quant-lessons.js';
import './levels.js';

const STATE_KEY = 'quantgate_state_v1';   // learner progress (shared with pages and content scripts)
const SECRET_KEY = 'sg_secrets';          // { apiKey, model }
const QUEUE_KEY = 'sg_queue';             // prefetched lessons
const MEMO_KEY = 'sg_memo';               // { memo, bias, seen }
const LESSON_V = 3;                       // lesson format: 2 = seven scenes
const queueSize = (secrets) => (secrets && secrets.model === 'local' ? 4 : 2); // the free model is slower, so keep more ready

async function getKey(k, fallback) { const r = await chrome.storage.local.get(k); return r[k] == null ? fallback : r[k]; }
async function setKey(k, v) { const o = {}; o[k] = v; await chrome.storage.local.set(o); }
const getState = () => getKey(STATE_KEY, {});

/* ---------------- curriculum logic ---------------- */
function pickUnit(state) {
  const units = (state.curriculum && state.curriculum.units) || [];
  if (!units.length) return null;
  let cur = units.findIndex((u) => (u.attempts || 0) < 4 || (u.mastery || 0) < 0.7);
  if (cur < 0) cur = units.reduce((b, u, i) => ((u.mastery || 0) < (units[b].mastery || 0) ? i : b), 0);
  const weakEarlier = units.slice(0, cur).filter((u) => (u.attempts || 0) > 0 && (u.mastery || 0) < 0.6);
  if (weakEarlier.length && Math.random() < 0.25) return weakEarlier[Math.floor(Math.random() * weakEarlier.length)];
  return units[cur];
}

function pickFormat(profile) {
  const r = Math.random();
  if (profile.goalType === 'exam') return r < 0.7 ? 'mcq' : r < 0.9 ? 'numeric' : 'short';
  if (profile.goalType === 'job') return r < 0.35 ? 'mcq' : r < 0.65 ? 'numeric' : 'short';
  return r < 0.5 ? 'mcq' : r < 0.75 ? 'short' : 'numeric';
}

async function generateLesson(level) {
  const [state, secrets, memo] = await Promise.all([getState(), getKey(SECRET_KEY, {}), getKey(MEMO_KEY, {})]);
  if (!secrets.apiKey && secrets.model !== 'local') throw new Error('No AI tutor set. Open Setup → AI tutor.');
  if (!state.profile) throw new Error('Finish Setup first.');
  if (!state.curriculum || !state.curriculum.units || !state.curriculum.units.length) throw new Error('No course yet. Open Setup and build your course.');
  const unit = pickUnit(state);
  const queued = (await getKey(QUEUE_KEY, [])).map((x) => x.lesson.concept_title);
  const recentTitles = (state.attempts || []).filter((a) => a.ai).slice(-12).map((a) => a.concept).concat(queued, globalThis.SGCore.titles(state)).filter(Boolean);
  const mistakes = (state.aiMistakes || []).slice(0, 5);
  const due = (state.aiMistakes || []).filter((m) => !m.reviewed && Date.now() - m.at > 10 * 60000);
  const review = due.length && Math.random() < 0.3 ? due[0] : null;
  const args = {
    apiKey: secrets.apiKey, model: secrets.model || 'claude-opus-5-5', profile: state.profile,
    unit, level, format: pickFormat(state.profile), recentTitles, mistakes, memo: memo.memo,
    review: review ? review.concept + ' (their mistake: ' + review.mistake + ')' : null
  };
  const local = secrets.model === 'local', started = Date.now();
  const repeats = (t) => !review && (globalThis.SGCore.covered(state, t) || queued.includes(t));
  // The small model drifts back to favourite topics, so hand it one subtopic that has not been taught yet.
  const fresh = (unit.subtopics || []).filter((t) => !repeats(t));
  if (local && !review && fresh.length) args.focus = fresh[Math.floor(Math.random() * fresh.length)];
  let lesson;
  if (!local) lesson = await AI.writeLesson(args);
  else {
    await setKey('sg_status', { at: Date.now(), step: 'writing a lesson' });
    lesson = await AI.openLesson(args);
    if (repeats(lesson.concept_title) || (lesson.badVisual && !waiting)) {
      const again = await AI.openLesson(args);
      if (repeats(lesson.concept_title) || !again.badVisual) lesson = again;
    }
    if (repeats(lesson.concept_title) && !waiting) throw new Discarded('it repeated a topic you have already covered');
    // Someone is waiting: let them start on the first scenes now. The page asks for the rest (finishShown).
    if (!waiting) lesson = await closeAndCheck(secrets, state.profile, unit.title, level, args.format, lesson);
  }
  await setKey('sg_speed', { ms: Date.now() - started, at: Date.now() });
  return {
    v: LESSON_V, format: args.format, id: 'ai-' + Date.now() + '-' + Math.floor(Math.random() * 1e6),
    curriculumId: state.curriculum.id, unitId: unit.id, unitTitle: unit.title, level,
    review: review ? review.id : null, createdAt: Date.now(), lesson
  };
}

/* The free on-device model makes more mistakes: re-solve each MCQ / numeric question independently and
   only keep questions whose answer key survives the check (up to 2 tries). Otherwise the whole lesson is
   thrown away: a wrong answer key would keep the learner locked out for being right. */
class Discarded extends Error {}
async function closeAndCheck(secrets, profile, unitTitle, level, format, opening) {
  let lesson;
  for (let attempt = 0; attempt < 2; attempt++) {
    lesson = await AI.closeLesson({ model: secrets.model, profile, unitTitle, level, format, opening });
    lesson.fixes = globalThis.SGTeach.wrongSums(lesson);
    if (lesson.fixes.length && !waiting) continue; // wrong arithmetic: write it again
    if (lesson.question.format === 'short') return lesson;
    if (waiting) { lesson.pendingCheck = true; return lesson; } // show it now, check it while they read
    await setKey('sg_status', { at: Date.now(), step: 'checking a question' });
    const ok = await answerHolds(secrets, profile, lesson.question).catch(() => null);
    if (ok) { lesson.verified = true; return lesson; }
  }
  throw new Discarded(lesson.fixes.length ? 'a calculation in it was wrong' : 'its answer could not be confirmed');
}

async function answerHolds(secrets, profile, q) {
  const v = await AI.verifyQuestion({ apiKey: secrets.apiKey, model: secrets.model, profile, question: q });
  if (q.format === 'mcq') return v.chosen_option === q.correct_option;
  const a = Number(q.numeric_answer), b = Number(v.numeric_answer);
  return Math.abs(a - b) <= Math.max(q.numeric_tolerance || 0, Math.abs(a) * 0.01, 1e-9);
}

/* Chrome stops an idle extension background after ~30 s, and the free model can take longer than
   that to write one lesson. Any extension API call resets that timer, so ping one while working. */
async function keepAlive(work) {
  const t = setInterval(() => { chrome.runtime.getPlatformInfo().catch(() => {}); }, 20000);
  try { return await work(); } finally { clearInterval(t); }
}

// Is this prepared lesson still good to show?
const usable = (state) => (x) => x.v === LESSON_V && x.curriculumId === (state.curriculum && state.curriculum.id) && Date.now() - x.createdAt < 3 * 86400000 &&
  !x.lesson.unverified && (x.review || !globalThis.SGCore.covered(state, x.lesson.concept_title));

let refilling = false, waiting = 0, current = null; // current: the lesson the refill is writing right now
async function refill(level) {
  if (refilling) return; refilling = true;
  try { await keepAlive(() => refillNow(level)); } finally { refilling = false; }
}
async function refillNow(level) {
  try {
    const ready = async () => (await getKey(QUEUE_KEY, [])).filter(usable(await getState()));
    let q = await ready(), thrown = 0;
    const size = queueSize(await getKey(SECRET_KEY, {}));
    while (q.length < size) {
      current = generateLesson(Math.min(5, level + (q.length >> 1))).then(async (item) => {
        q = (await ready()).concat([item]).slice(-size - 1);
        await setKey(QUEUE_KEY, q);
      });
      try { await current; }
      catch (e) {
        if (!(e instanceof Discarded) || ++thrown >= 4) throw e; // give up for now; the next lesson taken starts it again
        await setKey('sg_status', { at: Date.now(), step: 'replacing a lesson because ' + e.message });
      } finally { current = null; }
      if (q.some((x) => x.lesson.pendingCheck || x.lesson.partial)) break; // let the learner's own check go first
      q = await ready(); // one may have been taken meanwhile
    }
    await setKey('sg_status', { at: Date.now(), step: 'refill ok', size: q.length });
  } catch (e) { // prefetch is best effort; keep the reason so Progress can show it
    await setKey('sg_status', { at: Date.now(), step: 'refill failed', error: e instanceof Discarded ? 'The last lesson was thrown away because ' + e.message + '.' : AI.describeError(e) }).catch(() => {});
  }
}

// Takes the ready lesson closest to the learner's level. A level or two off beats making them wait.
async function takeReady(level) {
  const q = (await getKey(QUEUE_KEY, [])).filter(usable(await getState()));
  let best = -1;
  q.forEach((x, i) => {
    const d = Math.abs(x.level - level);
    if (d <= 2 && (best < 0 || d < Math.abs(q[best].level - level))) best = i;
  });
  if (best < 0) return null;
  const item = q.splice(best, 1)[0];
  await setKey(QUEUE_KEY, q);
  return item;
}
async function takeLesson(level) {
  // Finance learners get the hand-written core lessons first: instant and checked. The AI prepares its own meanwhile.
  const state = await getState(), core = globalThis.SGCore.next(state, level), unit = core && pickUnit(state);
  if (unit) {
    refill(level);
    return { v: LESSON_V, ...core, format: core.lesson.question.format, curriculumId: state.curriculum.id, unitId: unit.id, unitTitle: unit.title, review: null, createdAt: Date.now() };
  }
  let item = await takeReady(level);
  // Nothing checked is ready. Finance learners get a built-in question instead of an unchecked lesson.
  if (!item && globalThis.SGCore.applies(state) && state.curriculum.units.length && (await getKey(SECRET_KEY, {})).model === 'local') { refill(level); return { bank: true }; }
  if (!item) {
    waiting++;
    try {
      // If a lesson is already being written, wait for that one instead of starting a second.
      if (current) { await keepAlive(() => current).catch(() => {}); item = await takeReady(level); }
      if (!item) item = await keepAlive(() => generateLesson(level));
    } finally { waiting--; }
  }
  if (!item.lesson.pendingCheck && !item.lesson.partial) refill(Math.min(5, level + 1)); // keep the next lessons ready
  return item;
}

// Writes the last scenes and the question for a lesson the learner has already started reading.
async function finishShown(m) {
  const [state, secrets] = await Promise.all([getState(), getKey(SECRET_KEY, {})]);
  const lesson = await keepAlive(() => AI.closeLesson({ model: secrets.model, profile: state.profile, unitTitle: m.unitTitle, level: m.level, format: m.format, opening: m.opening }));
  lesson.fixes = globalThis.SGTeach.wrongSums(lesson);
  if (lesson.question.format === 'short') refill(Math.min(5, m.level + 1)); else lesson.pendingCheck = true;
  return lesson;
}
async function explain(m) {
  const [state, secrets] = await Promise.all([getState(), getKey(SECRET_KEY, {})]);
  return keepAlive(() => AI.explainSimpler({ apiKey: secrets.apiKey, model: secrets.model || 'claude-opus-5-5', profile: state.profile, concept: m.concept, part: String(m.part).slice(0, 3000), stuck: String(m.stuck || '').slice(0, 500) }));
}

// Checks the answer key of a lesson that was shown before its check, then refills the queue.
async function verifyShown(m) {
  try {
    const [state, secrets] = await Promise.all([getState(), getKey(SECRET_KEY, {})]);
    return { ok: await keepAlive(() => answerHolds(secrets, state.profile, m.question)) };
  } finally { refill(Math.min(5, (m.level || 3) + 1)); }
}

/* ---------------- feedback → preference memo ("learning from your feedback") ---------------- */
async function maybeUpdateMemo() {
  const [state, secrets, memo] = await Promise.all([getState(), getKey(SECRET_KEY, {}), getKey(MEMO_KEY, {})]);
  const log = (state.feedback && state.feedback.log) || [];
  if ((!secrets.apiKey && secrets.model !== 'local') || !state.profile || log.length - (memo.seen || 0) < 5) return;
  const out = await AI.updatePreferenceMemo({ apiKey: secrets.apiKey, model: secrets.model || 'claude-opus-5-5', profile: state.profile, feedback: log.slice(-25), previousMemo: memo.memo });
  await setKey(MEMO_KEY, { memo: out.memo, bias: Math.max(-1, Math.min(1, out.difficulty_bias || 0)), seen: log.length, at: Date.now() });
}

function coachStats(state) {
  const A = (state.attempts || []).slice(-300);
  const units = ((state.curriculum && state.curriculum.units) || []).map((u) => ({ unit: u.title, attempts: u.attempts || 0, mastery: Math.round((u.mastery || 0) * 100) + '%' }));
  const byDay = {};
  A.forEach((a) => { const d = new Date(a.at).toISOString().slice(0, 10); byDay[d] = (byDay[d] || 0) + 1; });
  return {
    answered: A.length, correct: A.filter((a) => a.correct).length, timeouts: A.filter((a) => a.timedOut).length,
    hintsUsed: A.reduce((t, a) => t + (a.hints || 0), 0), avgSeconds: A.length ? Math.round(A.reduce((t, a) => t + a.timeMs, 0) / A.length / 1000) : 0,
    questionsPerDay: byDay, units, recentMistakes: (state.aiMistakes || []).slice(0, 10).map((m) => m.concept + ': ' + m.mistake),
    streak: state.streak || 0, xp: state.xp || 0
  };
}

/* ---------------- site blocking ---------------- */
async function syncBlocking(reloadTabs) {
  const state = await getState();
  const domains = (state.blocked || []).filter(Boolean);
  try { await chrome.scripting.unregisterContentScripts({ ids: ['skillgate'] }); } catch (e) { /* not registered yet */ }
  const matches = [];
  for (const d of domains) {
    const pat = '*://*.' + d + '/*';
    if (await chrome.permissions.contains({ origins: [pat] })) matches.push(pat);
  }
  if (!matches.length) return { registered: 0, missing: domains.length };
  await chrome.scripting.registerContentScripts([{
    id: 'skillgate', matches, runAt: 'document_start', allFrames: false, persistAcrossSessions: true,
    js: ['questions.js', 'game.js', 'quiz.js', 'scenes.js', 'teach.js', 'learn.js', 'content.js']
  }]);
  // Cover tabs that are already open on these sites.
  if (!reloadTabs) return { registered: matches.length, missing: domains.length - matches.length };
  const tabs = await chrome.tabs.query({ url: matches });
  for (const t of tabs) { try { await chrome.tabs.reload(t.id); } catch (e) { /* ignore */ } }
  return { registered: matches.length, missing: domains.length - matches.length };
}

/* ---------------- messages ---------------- */
/* ---------- free on-device AI (Chrome built-in model) ---------- */
let localLanguage = null, offscreenReady = null;
async function ensureOffscreen() {
  const has = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (has.length) return;
  if (!offscreenReady) {
    offscreenReady = chrome.offscreen.createDocument({
      url: 'offscreen.html', reasons: ['DOM_PARSER'],
      justification: 'Runs Chrome\'s built-in on-device AI model to write lessons for the learner.'
    }).finally(() => { offscreenReady = null; });
  }
  await offscreenReady;
}
async function localLLM(req) {
  const state = await getState();
  req = { ...req, language: localLanguage || (state.profile && state.profile.language) || 'English' };
  if (typeof LanguageModel !== 'undefined') return globalThis.SGLocal.run(req);
  await ensureOffscreen();
  const r = await chrome.runtime.sendMessage({ target: 'sg-offscreen', req });
  if (!r || !r.ok) throw new Error('Free on-device AI: ' + ((r && r.error) || 'no response') + '. You can answer an offline question instead.');
  return r.data;
}
AI.setLocalEngine(localLLM);

const handlers = {
  open: async (m) => { if (/^(dashboard|practice|onboarding|quickstart)\.html(\?.*)?$/.test(m.page)) await chrome.tabs.create({ url: chrome.runtime.getURL(m.page) }); return {}; },
  lesson: async (m) => takeLesson(m.level || 3),
  verify: async (m) => verifyShown(m),
  finish: async (m) => finishShown(m),
  explain: async (m) => explain(m),
  prefetch: async (m) => { refill(m.level || 3); return {}; },
  grade: async (m) => {
    const [state, secrets] = await Promise.all([getState(), getKey(SECRET_KEY, {})]);
    return AI.gradeAnswer({ apiKey: secrets.apiKey, model: secrets.model || 'claude-opus-5-5', profile: state.profile, question: m.question, answer: m.answer });
  },
  testKey: async (m) => { await AI.testKey({ apiKey: m.apiKey, model: m.model }); return { ok: true }; },
  curriculum: async (m) => {
    const secrets = await getKey(SECRET_KEY, {});
    localLanguage = m.profile && m.profile.language;
    const c = await AI.planCurriculum({ apiKey: secrets.apiKey, model: secrets.model || 'claude-opus-5-5', profile: m.profile }).finally(() => { localLanguage = null; });
    return { id: 'c' + Date.now(), title: c.title, summary: c.summary, createdAt: Date.now(),
             units: c.units.map((u, i) => ({ id: 'u' + i, title: u.title, why: u.why, subtopics: u.subtopics, mastery: 0, attempts: 0, correct: 0 })) };
  },
  coach: async () => {
    const [state, secrets] = await Promise.all([getState(), getKey(SECRET_KEY, {})]);
    const r = await AI.coachReport({ apiKey: secrets.apiKey, model: secrets.model || 'claude-opus-5-5', profile: state.profile, stats: coachStats(state) });
    r.at = Date.now(); await setKey('sg_coach', r); return r;
  },
  feedback: async () => { maybeUpdateMemo().catch(() => {}); return {}; },
  syncBlocking: async () => syncBlocking(true),
  clearQueue: async () => { await setKey(QUEUE_KEY, []); return {}; },
  models: async () => AI.MODELS
};

chrome.runtime.onMessage.addListener((msg, sender, send) => {
  const h = msg && handlers[msg.type];
  if (!h) return false;
  h(msg, sender).then((data) => send({ ok: true, data }), (err) => send({ ok: false, error: AI.describeError(err) }));
  return true; // async response
});

/* ---------- daily goal, streak badge and reminders ---------- */
const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function daily(state) {
  const goal = (state.settings && state.settings.dailyGoal) || 10, per = {};
  (state.attempts || []).forEach((a) => { const k = dayKey(a.at); per[k] = (per[k] || 0) + 1; });
  const today = per[dayKey(Date.now())] || 0;
  let streak = 0, d = new Date(); d.setHours(12, 0, 0, 0);
  if (today < goal) d.setDate(d.getDate() - 1); // today still counts once the goal is hit
  while ((per[dayKey(d)] || 0) >= goal) { streak++; d.setDate(d.getDate() - 1); }
  return { today, goal, streak };
}
async function updateBadge() {
  const state = await getState();
  if (!state.profile) return chrome.action.setBadgeText({ text: '' });
  const g = daily(state), done = g.today >= g.goal;
  await chrome.action.setBadgeBackgroundColor({ color: done ? '#2fbf7f' : '#f5a623' });
  await chrome.action.setBadgeText({ text: done ? '✓' : g.today + '/' + g.goal });
  await chrome.action.setTitle({ title: 'SkillGate: ' + g.today + ' of ' + g.goal + ' questions today · ' + g.streak + '-day streak' });
}
function scheduleReminder(hour) {
  const t = new Date(); t.setHours(hour, 0, 0, 0); if (t <= new Date()) t.setDate(t.getDate() + 1);
  chrome.alarms.create('sg-remind', { when: t.getTime(), periodInMinutes: 1440 });
}
async function setupAlarms() {
  const state = await getState(), s = state.settings || {};
  chrome.alarms.create('sg-tick', { periodInMinutes: 5 });
  const cur = await chrome.alarms.get('sg-remind'), hour = s.reminderHour == null ? 19 : s.reminderHour;
  if (!cur || new Date(cur.scheduledTime).getHours() !== hour) scheduleReminder(hour);
}
chrome.alarms.onAlarm.addListener(async (a) => {
  const state = await getState();
  if (a.name === 'sg-tick') {
    updateBadge().catch(() => {});
    if (state.profile && state.curriculum) refill((state.settings && state.settings.startLevel) || 3).catch(() => {});
  }
  if (a.name === 'sg-remind' && state.profile && !(state.settings && state.settings.reminders === false)) {
    const g = daily(state);
    if (g.today >= g.goal) return;
    chrome.notifications.create('sg-remind', {
      type: 'basic', iconUrl: 'icons/icon128.png', title: 'SkillGate: ' + (g.goal - g.today) + ' questions to go today',
      message: g.streak ? 'Keep your ' + g.streak + '-day streak alive. Click to practise now.' : 'Hit today\'s goal to start a streak. Click to practise now.',
      priority: 1
    });
  }
});
chrome.notifications.onClicked.addListener((id) => {
  if (id === 'sg-remind') { chrome.tabs.create({ url: chrome.runtime.getURL('practice.html') }); chrome.notifications.clear(id); }
});
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local' || !ch[STATE_KEY]) return;
  updateBadge().catch(() => {});
  const o = ch[STATE_KEY].oldValue, n = ch[STATE_KEY].newValue;
  if (n && n.settings && (!o || !o.settings || o.settings.reminderHour !== n.settings.reminderHour)) scheduleReminder(n.settings.reminderHour == null ? 19 : n.settings.reminderHour);
});
setupAlarms().catch(() => {});
updateBadge().catch(() => {});

// Builds and saves the course for the saved profile (used by Quick start).
async function autoCourse() {
  const state = await getState();
  if (!state.profile) throw new Error('Finish Setup first.');
  if (state.curriculum && state.curriculum.goal === state.profile.goal) return state.curriculum;
  const c = await keepAlive(() => handlers.curriculum({ profile: state.profile }));
  c.goal = state.profile.goal;
  const s2 = await getState(); s2.curriculum = c; await setKey(STATE_KEY, s2);
  refill((s2.settings && s2.settings.startLevel) || 3).catch(() => {});
  return c;
}
handlers.autoCourse = async () => autoCourse();

chrome.runtime.onInstalled.addListener(async (d) => {
  const state = await getState();
  if (d.reason === 'update' && state.profile && state.curriculum) refill((state.settings && state.settings.startLevel) || 3).catch(() => {});
  await syncBlocking(d.reason === 'update').catch(() => {});
});

/* Show the Quick start questions whenever SkillGate starts without a setup: on install, when it is
   turned back on in chrome://extensions, after a reload, or when Chrome starts. Session storage is
   empty at each of those moments, so this runs once per start. */
(async () => {
  if ((await chrome.storage.session.get('sg_started')).sg_started) return;
  await chrome.storage.session.set({ sg_started: true });
  const reopen = await getKey('sg_reopen', null);
  if (reopen) { await chrome.storage.local.remove('sg_reopen'); if (/^(quickstart|onboarding|dashboard)\.html/.test(reopen)) return chrome.tabs.create({ url: chrome.runtime.getURL(reopen) }); }
  const state = await getState();
  if (!state.profile) chrome.tabs.create({ url: chrome.runtime.getURL('quickstart.html') });
})().catch(() => {});
chrome.runtime.onStartup.addListener(() => { syncBlocking().catch(() => {}); });
chrome.permissions.onRemoved.addListener(() => { syncBlocking().catch(() => {}); });
