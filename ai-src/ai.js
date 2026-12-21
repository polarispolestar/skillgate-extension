/* SkillGate AI tutor. Bundled into ai.bundle.js (see ai-src/BUILD.md).
   All calls go through the official Anthropic SDK from the extension's background worker,
   so the API key never touches the web pages you visit. */
import Anthropic from '@anthropic-ai/sdk';

export const MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5 (best quality, recommended)' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5 (faster, about half the cost)' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5 (fastest, cheapest)' }
];
export const LOCAL_MODEL = 'local'; // Chrome's built-in on-device model (free)
let localEngine = null;
export function setLocalEngine(fn) { localEngine = fn; }

const FALLBACK_MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5']; // server-side refusal fallbacks

function makeClient(apiKey) {
  // Running inside a Chrome extension service worker: the key is the user's own and stays in extension storage.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, timeout: 120000, maxRetries: 2 });
}

/* One structured call: returns parsed JSON that matches `schema`. */
async function structured({ apiKey, model, system, user, schema, effort }) {
  if (model === LOCAL_MODEL) {
    if (!localEngine) throw new Error('Free on-device AI is not set up.');
    return localEngine({ system, user, schema });
  }
  const client = makeClient(apiKey);
  const params = {
    model,
    max_tokens: 16000,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
    output_config: { effort: effort || 'medium', format: { type: 'json_schema', schema } }
  };
  const res = FALLBACK_MODELS.includes(model)
    ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
    : await client.messages.create(params);
  if (res.stop_reason === 'refusal') {
    const cat = res.stop_details && res.stop_details.category;
    throw new Error('The AI declined to write this lesson' + (cat ? ' (' + cat + ')' : '') + '. Try a different topic or goal wording.');
  }
  if (res.stop_reason === 'max_tokens') throw new Error('The AI response was cut off. Please retry.');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

export function describeError(err) {
  if (err instanceof Anthropic.AuthenticationError) return 'Your API key was rejected. Check it in Setup → AI tutor.';
  if (err instanceof Anthropic.PermissionDeniedError) return 'This API key cannot use the selected model. Pick another model in Setup.';
  if (err instanceof Anthropic.NotFoundError) return 'Model not found for this key. Pick another model in Setup.';
  if (err instanceof Anthropic.RateLimitError) return 'Rate limited by the API. Wait a minute and retry.';
  if (err instanceof Anthropic.BadRequestError) {
    if (/credit balance/i.test(err.message)) return 'Your Anthropic account is out of API credits. Add credits under Billing in the Claude Console.';
    return 'The API rejected the request: ' + err.message;
  }
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach the AI service. Check your internet connection.';
  if (err instanceof Anthropic.APIError) return 'AI service error (' + err.status + '): ' + err.message;
  return (err && err.message) || String(err);
}

/* ---------------- schemas (strict JSON) ---------------- */
const S = { type: 'string' };
const SA = { type: 'array', items: { type: 'string' } };
function obj(props) { return { type: 'object', additionalProperties: false, required: Object.keys(props), properties: props }; }

const LESSON_SCHEMA = obj({
  concept_title: S,
  explanation: S,
  key_points: SA,
  example: S,
  visual: obj({
    kind: { type: 'string', enum: ['bar', 'line', 'pie', 'compare', 'balance', 'flow', 'timeline', 'table', 'formula', 'none'] },
    title: S, caption: S, labels: SA,
    values: { type: 'array', items: { type: 'number' } },
    values2: { type: 'array', items: { type: 'number' } },
    series_name: S, series_name2: S, steps: SA, columns: SA,
    rows: { type: 'array', items: SA }
  }),
  question: obj({
    format: { type: 'string', enum: ['mcq', 'numeric', 'short'] },
    prompt: S, options: SA,
    correct_option: { type: 'integer' },
    numeric_answer: { type: 'number' },
    numeric_tolerance: { type: 'number' },
    answer_text: S, hints: SA, solution: S, common_mistake: S
  }),
  difficulty: { type: 'integer' }
});

const CURRICULUM_SCHEMA = obj({
  title: S, summary: S,
  units: { type: 'array', items: obj({ title: S, why: S, subtopics: SA }) }
});
const GRADE_SCHEMA = obj({ correct: { type: 'boolean' }, score: { type: 'number' }, feedback: S });
const COACH_SCHEMA = obj({
  headline: S, strengths: SA, weaknesses: SA,
  next_7_days: { type: 'array', items: obj({ day: S, focus: S, task: S }) },
  tip: S
});
const MEMO_SCHEMA = obj({ memo: S, difficulty_bias: { type: 'integer' } });

/* ---------------- prompts ---------------- */
const TUTOR_SYSTEM = `You are an expert tutor inside a browser extension. It blocks distracting websites until the learner reads a short lesson and answers one question correctly, so every lesson must be short, focused and genuinely useful for the learner's stated goal.

Each lesson teaches ONE concept:
- explanation: under 150 words, plain text (no markdown), clear and concrete.
- key_points: 3 to 5 crisp takeaways.
- example: one worked example or real scenario.
- visual: the single visual that best clarifies the concept.
- question: one realistic question in the style of the learner's target, then hints, solution and common mistake.

Accuracy matters more than anything. Only state facts you are confident are correct, and re-check every number in the example, solution and answer before finishing.

Match the real format, syllabus and level of the learner's target. Examples: NEET/JEE/UPSC prelims style MCQs with 4 options; USMLE/PLAB clinical vignettes; SAT/ACT/GRE/GMAT item styles; Gaokao and CBSE board-exam styles; CFA vignettes; case interviews for consulting; mental math, probability and markets for quant trading; coding-interview reasoning and system design trade-offs for software roles; STAR-method behavioural prompts where relevant. Use the learner's region and language.

For "become like" goals (for example Warren Buffett or Bill Gates), teach the publicly documented principles, methods and decisions associated with that person through applied scenarios. Never claim to be them and never invent quotes. Medical, legal and financial content is educational, not personal advice.

Visual rules (fill unused fields with empty strings or empty arrays):
- bar: compare quantities. labels + values (same length, max 10), series_name = unit.
- line: trend or function. labels = x points, values = y values (max 20). Also use it for option or trade payoff diagrams: labels = prices, values = profit/loss (negatives allowed).
- pie: parts of a whole (portfolio weights, revenue mix, cost breakdown). labels + values (2 to 8 slices), series_name = unit.
- compare: before vs after, or A vs B (e.g. a portfolio before and after rebalancing). labels = items, values = first set, values2 = second set, series_name = name of the first set, series_name2 = name of the second.
- balance: a small balance sheet. columns = ["Side", "Item", "Amount"]; rows like ["Assets", "Cash", "50"], with Side exactly "Assets", "Liabilities" or "Equity". Assets must equal liabilities plus equity.
- flow: a process or cause-and-effect chain. steps = 3 to 7 short boxes in order.
- timeline: ordered events. steps formatted "When — what happened".
- table: comparisons. columns + rows (each row same length as columns, max 6 rows).
- formula: equations. steps = lines like "E = mc²" or "m = mass".
- none: only if no visual helps.

Question rules:
- mcq: exactly 4 options, correct_option is the 0-based index, distractors reflect real mistakes. Put the correct option text in answer_text.
- numeric: numeric_answer and an absolute numeric_tolerance suitable for rounding. answer_text states the answer with units.
- short: open answer (explain, define, behavioural, design). answer_text is a model answer with the key points a grader should look for.
- hints: exactly 2. Hint 1 nudges; hint 2 nearly gives the method without the final answer.
- solution: step by step. common_mistake: the most frequent wrong reasoning.
- difficulty: integer 1 to 5. 1 = fundamentals, 3 = typical real exam or interview question, 5 = hardest real questions (top-percentile exam items, final-round interviews).`;

function profileText(p) {
  return [
    'Goal type: ' + p.goalType,
    'Goal: ' + p.goal,
    p.region ? 'Region: ' + p.region : '',
    'Current level: ' + p.level,
    p.deadline ? 'Target date: ' + p.deadline : '',
    p.minutesPerDay ? 'Time available: ' + p.minutesPerDay + ' min/day' : '',
    'Language for all text: ' + (p.language || 'English'),
    p.styles && p.styles.length ? 'Preferred learning styles: ' + p.styles.join(', ') : '',
    p.notes ? 'Learner notes: ' + p.notes : ''
  ].filter(Boolean).join('\n');
}

export async function planCurriculum({ apiKey, model, profile }) {
  const system = 'You are a curriculum designer for an adaptive micro-learning app. Design a complete, correctly ordered syllabus for the learner\'s exact goal, following the real official syllabus or the real interview loop where one exists. Write in the learner\'s language.';
  const user = profileText(profile) + `

Create 10 to 16 units that take this learner from their current level to their goal. Order them so earlier units are prerequisites for later ones. Each unit: a short title, one sentence on why it matters for the goal, and 3 to 6 specific subtopics that can each be taught in a 3-minute lesson.`;
  return structured({ apiKey, model, system, user, schema: CURRICULUM_SCHEMA, effort: 'high' });
}

/* The on-device model's speed depends mostly on how much it has to write, so it gets shorter
   instructions and a schema with only the fields this question format needs. */
const LOCAL_TUTOR_SYSTEM = `You are an expert tutor. Write one short lesson that teaches ONE concept for the learner's goal, then one realistic question about it.
Be brief. Accuracy matters most: only state facts you are sure of, and re-check every number. Plain text, no markdown.
- explanation: under 80 words. key_points: exactly 3, under 12 words each. example: under 45 words.
- visual: the one visual that best explains the concept. Include only the fields its kind needs:
  bar, line, pie: labels + values (same length, 2 to 8), series_name = unit. line also suits payoff diagrams.
  compare: labels, values, values2, series_name, series_name2 (before vs after).
  balance: columns ["Side","Item","Amount"], rows with Side "Assets", "Liabilities" or "Equity"; assets = liabilities + equity.
  flow: steps = 3 to 6 short boxes. timeline: steps like "When — what happened". formula: steps = equation lines.
  table: columns + rows (max 5 rows). none: if no visual helps.
- question hints: exactly 2, under 20 words each, never giving the answer. solution: step by step, under 60 words. common_mistake: under 20 words.
- difficulty 1 = fundamentals, 3 = typical real exam or interview question, 5 = hardest real questions.
For "become like" goals, teach the person's public principles. Never claim to be them and never invent quotes. Content is educational, not personal advice.`;
const LOCAL_FORMAT = {
  mcq: 'Multiple choice: exactly 4 options based on real mistakes. Work out the solution first, then set correct_option to the 0-based index of the right option.',
  numeric: 'Numeric: work out the solution first, then set numeric_answer, an absolute numeric_tolerance for rounding, and answer_text with units.',
  short: 'Open question: answer_text is a model answer under 60 words with the points a grader should look for.'
};
function localLessonSchema(format) {
  const v = LESSON_SCHEMA.properties.visual;
  const extra = format === 'mcq' ? { options: { type: 'array', items: S, minItems: 4, maxItems: 4 }, solution: S, correct_option: { type: 'integer' } }
    : format === 'numeric' ? { solution: S, numeric_answer: { type: 'number' }, numeric_tolerance: { type: 'number' }, answer_text: S }
      : { answer_text: S, solution: S };
  return obj({ concept_title: S, explanation: S, key_points: SA, example: S,
    visual: { ...v, required: ['kind', 'title'] }, question: obj({ prompt: S, ...extra, hints: SA, common_mistake: S }) });
}
function fillLocalLesson(l, format, level) {
  const q = l.question, options = q.options || [];
  return { ...l, difficulty: level,
    visual: { kind: 'none', title: '', caption: '', labels: [], values: [], values2: [], series_name: '', series_name2: '', steps: [], columns: [], rows: [], ...l.visual },
    question: { options, correct_option: 0, numeric_answer: 0, numeric_tolerance: 0, ...q, format, answer_text: q.answer_text || options[q.correct_option] || '' } };
}

export async function writeLesson({ apiKey, model, profile, unit, level, format, recentTitles, mistakes, memo, review }) {
  const user = profileText(profile) + `

Unit: ${unit.title}
Subtopics: ${(unit.subtopics || []).join('; ')}
Unit mastery so far: ${Math.round((unit.mastery || 0) * 100)}% over ${unit.attempts || 0} questions
Target difficulty: ${level} of 5
Preferred question format: ${format}
Do not repeat these recent concepts: ${(recentTitles || []).join(' | ') || 'none'}
Recent mistakes to address: ${(mistakes || []).map((m) => m.concept + ' — ' + m.mistake).join(' | ') || 'none'}
What we have learned about this learner's preferences from their feedback: ${memo || 'nothing yet'}
${review ? 'This is a REVIEW lesson. Re-teach this concept the learner got wrong, from a fresh angle, with a new question: ' + review : 'Pick the next most useful concept in this unit for this learner.'}`;
  if (model === LOCAL_MODEL) {
    const l = await structured({ model, system: LOCAL_TUTOR_SYSTEM, user: user + '\n' + LOCAL_FORMAT[format], schema: localLessonSchema(format) });
    return sanitizeLesson(fillLocalLesson(l, format, level));
  }
  const lesson = await structured({ apiKey, model, system: TUTOR_SYSTEM, user, schema: LESSON_SCHEMA, effort: 'medium' });
  return sanitizeLesson(lesson);
}

function sanitizeLesson(l) {
  const q = l.question;
  if (q.format === 'mcq') {
    q.options = (q.options || []).slice(0, 6);
    if (q.options.length < 2 || q.correct_option < 0 || q.correct_option >= q.options.length) q.format = 'short';
  }
  if (q.format === 'numeric' && !isFinite(q.numeric_answer)) q.format = 'short';
  if (!(q.numeric_tolerance >= 0)) q.numeric_tolerance = 0;
  q.hints = (q.hints || []).slice(0, 2);
  while (q.hints.length < 2) q.hints.push('Re-read the key points of the lesson above.');
  l.key_points = (l.key_points || []).slice(0, 6);
  l.difficulty = Math.min(5, Math.max(1, l.difficulty || 3));
  return l;
}

const VERIFY_SCHEMA = obj({ working: S, chosen_option: { type: 'integer' }, numeric_answer: { type: 'number' } });

/* Independent re-solve of a generated question, used to catch wrong answer keys before the learner sees them. */
export async function verifyQuestion({ apiKey, model, profile, question }) {
  const mcq = question.format === 'mcq';
  const system = 'You are a careful examiner checking a practice question. Solve it yourself, step by step, without assuming any answer is correct. Write your working first (under 80 words), then your final answer. ' +
    (mcq ? 'Put the 0-based index of the correct option in chosen_option and 0 in numeric_answer.' : 'Put the final number in numeric_answer (no units) and 0 in chosen_option.');
  const user = 'Subject: ' + profile.goal + '\nQuestion: ' + question.prompt +
    (mcq ? '\nOptions:\n' + question.options.map((o, i) => i + ': ' + o).join('\n') : '\nGive a single number as the answer.');
  return structured({ apiKey, model, system, user, schema: VERIFY_SCHEMA, effort: 'medium' });
}

export async function gradeAnswer({ apiKey, model, profile, question, answer }) {
  const system = 'You grade a learner\'s answer to a practice question. Be fair but rigorous, as a real examiner or interviewer would be. Mark correct only if the answer captures the essential points of the model answer (wording can differ). Give 1-3 sentences of feedback in the learner\'s language, starting with what was right or missing.';
  const user = 'Learner goal: ' + profile.goal + '\nQuestion: ' + question.prompt + '\nModel answer: ' + question.answer_text + '\nLearner answer: ' + answer;
  return structured({ apiKey, model, system, user, schema: GRADE_SCHEMA, effort: 'low' });
}

export async function coachReport({ apiKey, model, profile, stats }) {
  const system = 'You are a supportive but honest learning coach. Using the learner\'s goal and real performance data, write a short progress report and a concrete 7-day plan. Be specific to the data; do not invent numbers. Write in the learner\'s language.';
  const user = profileText(profile) + '\n\nPerformance data (JSON):\n' + JSON.stringify(stats);
  return structured({ apiKey, model, system, user, schema: COACH_SCHEMA, effort: 'medium' });
}

export async function updatePreferenceMemo({ apiKey, model, profile, feedback, previousMemo }) {
  const system = 'You maintain a short memo about how a learner likes to be taught, based on their ratings of past lessons. The memo is given to the lesson writer, so make it actionable (format, depth, visuals, difficulty, topics to emphasise or avoid). Under 80 words. Also return difficulty_bias: -1 if they find lessons too hard, +1 if too easy, else 0.';
  const user = 'Goal: ' + profile.goal + '\nPrevious memo: ' + (previousMemo || 'none') + '\nRecent feedback (JSON):\n' + JSON.stringify(feedback);
  return structured({ apiKey, model, system, user, schema: MEMO_SCHEMA, effort: 'low' });
}

export async function testKey({ apiKey, model }) {
  if (model === LOCAL_MODEL) {
    await structured({ model, system: 'You check that you are working.', user: 'Return ok = true.', schema: obj({ ok: { type: 'boolean' } }) });
    return;
  }
  const client = makeClient(apiKey);
  await client.messages.create({ model, max_tokens: 64, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with the word OK.' }] });
  return true;
}
