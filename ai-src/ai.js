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

/* A small model can get stuck repeating itself, so cap every list and string it may write.
   Only for the on-device model: the Claude API does not accept these limits. */
const MAX_ITEMS = { units: 16, next_7_days: 7, subtopics: 6, labels: 12, values: 12, values2: 12, rows: 6, columns: 4, steps: 6, build: 5, terms: 4, links: 3, key_points: 3, hints: 2, options: 4, sliders: 3 };
const MAX_CHARS = { math: 90, symbol: 14, label: 40, formula: 80, title: 90, concept_title: 60, series_name: 20, series_name2: 20, kind: 0, format: 0, solution: 600, working: 700, answer_text: 500, memo: 600 };
function bounded(s, key) {
  if (s.type === 'object') return { ...s, properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, bounded(v, k)])) };
  if (s.type === 'array') return { ...s, items: bounded(s.items, s.items.type === 'string' ? 'item' : key), maxItems: s.maxItems || MAX_ITEMS[key] || 6 };
  if (s.type === 'string' && !s.enum) return { ...s, maxLength: MAX_CHARS[key] || (key === 'item' ? 160 : 360) };
  return s;
}

/* One structured call: returns parsed JSON that matches `schema`. */
async function structured({ apiKey, model, system, user, schema, effort }) {
  if (model === LOCAL_MODEL) {
    if (!localEngine) throw new Error('Free on-device AI is not set up.');
    return localEngine({ system, user, schema: bounded(schema) });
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

const N = { type: 'number' };
const VISUAL = {
  kind: { type: 'string', enum: ['bar', 'line', 'pie', 'compare', 'balance', 'flow', 'timeline', 'table', 'formula', 'none'] },
  title: S, caption: S, labels: SA, values: { type: 'array', items: N }, values2: { type: 'array', items: N },
  series_name: S, series_name2: S, steps: SA, columns: SA, rows: { type: 'array', items: SA }
};
const EXPLORE = obj({
  formula: S, y_label: S, x: obj({ symbol: S, label: S, min: N, max: N }),
  sliders: { type: 'array', items: obj({ symbol: S, label: S, min: N, max: N, value: N }) }, try_this: S
});
/* A lesson is told in 7 scenes, one per teaching method. The first three open the lesson... */
const OPENING = {
  concept_title: S,
  hook: obj({ situation: S, question: S }),                   // 1 inquiry
  analogy: obj({ picture: S, links: SA }),                    // 2 analogy
  visual: obj(VISUAL), notice: S                              // 3 visualisation
};
/* ...and the last four finish it. */
const CLOSING = {
  terms: { type: 'array', items: obj({ symbol: S, meaning: S }) },
  build: { type: 'array', items: obj({ say: S, math: S }) },  // 4 scaffolding, ending in a graph to play with
  explore: EXPLORE,
  example: obj({ setup: S, steps: SA, answer: S }),           // 5 worked example
  check: obj({ question: S, options: SA, why: S, correct_option: { type: 'integer' } }), // 6 Socratic check
  trap: obj({ belief: S, truth: S }),
  one_line: S, payoff: S, key_points: SA                      // 7 recall
};
const LESSON_SCHEMA = obj({
  ...OPENING, ...CLOSING,
  question: obj({
    format: { type: 'string', enum: ['mcq', 'numeric', 'short'] },
    prompt: S, options: SA,
    correct_option: { type: 'integer' },
    numeric_answer: N,
    numeric_tolerance: N,
    answer_text: S, hints: SA, solution: S, common_mistake: S
  }),
  difficulty: { type: 'integer' }
});
const EXPLAIN_SCHEMA = obj({ simpler: S, tiny_example: S });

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

Each lesson teaches ONE concept so well that a motivated beginner could have discovered it themselves. Show why it must be true before naming or stating it. Never use a term or symbol before explaining it in everyday words. Every sentence follows from the one before. Talk to the learner as "you": warm, curious, precise, no filler and no hype. Tell the lesson in 7 scenes that form one continuous story, reusing the same situation and numbers:
1. hook (inquiry): situation = a concrete, surprising scenario, 2 or 3 sentences. question = the puzzle it raises, which the learner can guess at but not yet answer. Do not reveal the answer or name the concept.
2. analogy: picture = an everyday scene that works the same way, 2 to 4 sentences. links = 2 or 3 lines mapping it to the real idea, like "The bucket = your savings". Say where the analogy breaks if that could mislead.
3. visual + notice: the one visual that makes the idea click. notice = 1 or 2 sentences telling the eye where to look and what that means.
4. build: 3 to 6 tiny steps that derive the idea from things the learner already knows. say = one thought in plain words, including WHY this step is allowed. math = the matching line of maths, or "" if none. terms = every symbol used in math with its plain meaning. explore = an interactive graph of the formula you just built, when there is one (see the rules below).
5. example: setup = the numbers. steps = one small move per line with the reason. answer = the result and what it means in real life.
6. check: a quick question that tests understanding, not memory, with 3 options and why explaining the right choice. trap = the belief most learners wrongly hold, then the truth and how to tell them apart.
7. one_line: the whole idea in one plain sentence a 12-year-old could repeat. payoff: answer the opening puzzle using the idea. key_points: 3 crisp takeaways.
Then question: one realistic question in the style of the learner's target, with hints, solution and common mistake. It must need only what the lesson taught.

Write maths in plain text: ^ for powers, * for times, / for divide, sqrt( ).

Accuracy matters more than anything. Only state facts you are confident are correct, and re-check every number in the example, solution and answer before finishing.

Match the real format, syllabus and level of the learner's target. Examples: NEET/JEE/UPSC prelims style MCQs with 4 options; USMLE/PLAB clinical vignettes; SAT/ACT/GRE/GMAT item styles; Gaokao and CBSE board-exam styles; CFA vignettes; case interviews for consulting; mental math, probability and markets for quant trading; coding-interview reasoning and system design trade-offs for software roles; STAR-method behavioural prompts where relevant. Use the learner's region and language.

For "become like" goals (for example Warren Buffett or Bill Gates), teach the publicly documented principles, methods and decisions associated with that person through applied scenarios. Never claim to be them and never invent quotes. Medical, legal and financial content is educational, not personal advice.

Explore rules: formula = an expression for y using only x.symbol and the slider symbols, numbers, + - * / ^ ( ) and sqrt, exp, ln, abs, min, max; write every multiplication as *. Example: formula "P*(1+r/100)^t", x = {symbol "t", label "Years", min 0, max 30}, sliders P (100 to 1000, value 500) and r (0 to 15, value 7). 1 to 3 sliders with single-word symbols. try_this = one experiment to do and what to watch for. If no formula fits, leave formula, y_label and try_this empty, sliders [] and x with empty strings and zeros.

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
const LOCAL_TUTOR_SYSTEM = `You are the best teacher in the world. You teach ONE concept as a short story, so a beginner feels they discovered it. Show why it is true before you name it. Use everyday words. Explain every term before you use it. One thought per sentence. Speak to the learner as "you". Reuse the same situation and numbers all the way through.
Be brief. Accuracy matters most: only state facts you are sure of, and re-check every number. No markdown. Write maths in plain text with * / ^ and sqrt( ).
For "become like" goals, teach the person's public principles. Never claim to be them and never invent quotes. Content is educational, not personal advice.
Difficulty 1 = fundamentals, 3 = typical real exam or interview question, 5 = hardest real questions.`;
const LOCAL_OPENING = `Write the OPENING of the lesson.
- hook: situation = a concrete scenario with real numbers and a surprising result (under 40 words). question = why that surprise happens. The situation may give starting numbers, but do not state any result you had to calculate. The surprise must be true. Never ask for a definition. Do not give the answer.
  Good: "A test for a rare illness is right 99% of the time. You test positive." / "Why are you probably still healthy?" (an example of the style only: never copy its topic)
  Bad: "What is conditional probability?"
- analogy: picture = ONE everyday scene that works the same way (under 45 words). links = 2 or 3 lines, each naming a thing from that same scene, like "The snowball = your money".
- visual: the one picture that makes it click. Include only the fields its kind needs:
  bar, line, pie: labels + values (same length, 2 to 8), series_name = unit. One label per value, for example labels ["Mon","Tue"], values [12,15].
  compare: labels, values, values2, series_name, series_name2 (before vs after).
  balance: columns ["Side","Item","Amount"], rows with Side "Assets", "Liabilities" or "Equity"; assets = liabilities + equity.
  flow: steps = 3 to 6 short boxes. timeline: steps like "When — what happened". formula: steps = equation lines.
  table: columns + rows (max 5 rows). none: if no visual helps.
  Amounts and values must be plain numbers that agree with the hook.
- notice: what to look at in the visual and what it means (under 30 words).
Pick examples that fit this lesson's concept. Do not reuse the snowball or Ana and Ben.`;
const LOCAL_CLOSING = `Here is the opening of the lesson. Write the REST, continuing the same story and numbers.
Use small round numbers so every sum is easy to get exactly right. Write sums as "40 * 3 = 120".
- terms: each symbol you use in build, with its plain meaning (max 4).
- build: 3 to 5 tiny steps that work the idea out from things the learner already knows. say = one thought with the reason (under 28 words). math = the matching line of maths, or "".
- explore: include ONLY if build ends in a formula. formula = the right-hand side only, using x.symbol and the slider symbols, for example "P*(1+r/100)^t" with x symbol "t" and sliders "P" and "r". x is an INPUT that appears in the formula, never the result. Write every multiplication as *. y_label = what the formula gives. try_this = one experiment to do.
- example: setup (under 30 words), steps = 2 to 4 short moves, each with its reason, answer = result and what it means.
- check: a quick question testing understanding, 3 options, why = the reasoning (under 30 words), then correct_option as a 0-based index.
- trap: belief = what most people wrongly think. truth = what is really true.
- one_line: the idea in one sentence a 12-year-old could repeat. payoff: the answer to the opening puzzle (under 40 words). key_points: exactly 3, under 12 words each.
- question: one realistic question that needs only what this lesson taught. hints: exactly 2, under 20 words each, never giving the answer. solution: step by step, under 60 words. common_mistake: under 20 words.`;
const LOCAL_FORMAT = {
  mcq: 'Multiple choice: exactly 4 options based on real mistakes. Work out the solution first, then set correct_option to the 0-based index of the right option.',
  numeric: 'Numeric: work out the solution first, then set numeric_answer, an absolute numeric_tolerance for rounding, and answer_text with units.',
  short: 'Open question: answer_text is a model answer under 60 words with the points a grader should look for.'
};
function localClosingSchema(format) {
  const extra = format === 'mcq' ? { options: { type: 'array', items: S, minItems: 4, maxItems: 4 }, solution: S, correct_option: { type: 'integer' } }
    : format === 'numeric' ? { solution: S, numeric_answer: N, numeric_tolerance: N, answer_text: S }
      : { answer_text: S, solution: S };
  const o = obj({ ...CLOSING, question: obj({ prompt: S, ...extra, hints: SA, common_mistake: S }) });
  return { ...o, required: o.required.filter((k) => k !== 'explore') };
}
const LOCAL_OPENING_SCHEMA = { ...obj({ ...OPENING, visual: { ...obj(VISUAL), required: ['kind', 'title'] } }), required: ['concept_title', 'hook', 'analogy', 'visual', 'notice'] };

/* Free tutor, part 1: scenes 1 to 3. Short, so a learner who is waiting can start reading quickly. */
export async function openLesson(args) {
  const l = await structured({ model: args.model, system: LOCAL_TUTOR_SYSTEM, user: lessonRequest(args) + '\n\n' + LOCAL_OPENING, schema: LOCAL_OPENING_SCHEMA });
  const visualOk = visualHolds(l.visual || {});
  const open = sanitizeOpening(l);
  return { ...open, difficulty: args.level, partial: true, ...(visualOk ? {} : { badVisual: true }) };
}
/* Free tutor, part 2: scenes 4 to 7 and the timed question. */
export async function closeLesson({ model, profile, unitTitle, level, format, opening }) {
  const o = { concept_title: opening.concept_title, hook: opening.hook, analogy: opening.analogy, notice: opening.notice };
  const l = await structured({ model, system: LOCAL_TUTOR_SYSTEM, schema: localClosingSchema(format),
    user: profileText(profile) + '\nUnit: ' + unitTitle + '\nTarget difficulty: ' + level + ' of 5 (1 is a complete beginner, 5 is a working professional)\n\n' + LOCAL_CLOSING + '\n- ' + LOCAL_FORMAT[format] + '\n\nOpening:\n' + JSON.stringify(o) });
  const q = l.question, options = q.options || [];
  const { partial, badVisual, ...open } = opening;
  return sanitizeLesson({ ...open, ...l,
    question: { options, correct_option: 0, numeric_answer: 0, numeric_tolerance: 0, ...q, format, answer_text: q.answer_text || options[q.correct_option] || '' } });
}

/* "I don't get it yet": says one part of a lesson again, more simply. */
export async function explainSimpler({ apiKey, model, profile, concept, part, stuck }) {
  const system = 'You are a patient, brilliant teacher. A learner did not understand part of a lesson. Explain that part again in a DIFFERENT way: shorter sentences, everyday words, no jargon, one idea at a time, and find the hidden step they are probably missing. simpler: under 90 words. tiny_example: the smallest possible example with easy numbers, under 45 words. Be accurate. No markdown. Write in the learner\'s language.';
  const user = 'Learner: ' + profile.level + ', goal: ' + profile.goal + '\nLanguage: ' + (profile.language || 'English') + '\nConcept: ' + concept + '\nPart they are stuck on:\n' + part + (stuck ? '\nWhat they answered or said: ' + stuck : '');
  return structured({ apiKey, model, system, user, schema: EXPLAIN_SCHEMA, effort: 'low' });
}

function lessonRequest({ profile, unit, level, format, recentTitles, mistakes, memo, review, focus }) {
  return profileText(profile) + `

Unit: ${unit.title}
Subtopics: ${(unit.subtopics || []).join('; ')}
Unit mastery so far: ${Math.round((unit.mastery || 0) * 100)}% over ${unit.attempts || 0} questions
Target difficulty: ${level} of 5 (1 is a complete beginner, 5 is a working professional)
Preferred question format: ${format}
Do not repeat these recent concepts: ${(recentTitles || []).join(' | ') || 'none'}
Recent mistakes to address: ${(mistakes || []).map((m) => m.concept + ' — ' + m.mistake).join(' | ') || 'none'}
What we have learned about this learner's preferences from their feedback: ${memo || 'nothing yet'}
${review ? 'This is a REVIEW lesson. Re-teach this concept the learner got wrong, from a fresh angle, with a new question: ' + review : focus ? 'Teach exactly this topic, and name it in concept_title: ' + focus : 'Pick the next most useful concept in this unit for this learner.'}`;
}

/* Claude writes the whole lesson in one go. */
export async function writeLesson(args) {
  const lesson = await structured({ apiKey: args.apiKey, model: args.model, system: TUTOR_SYSTEM, user: lessonRequest(args), schema: LESSON_SCHEMA, effort: 'medium' });
  return sanitizeLesson(lesson);
}

const text = (x) => (typeof x === 'string' ? x : '');
const list = (x, n) => (Array.isArray(x) ? x : []).filter(Boolean).slice(0, n);
// Small models sometimes add markdown emphasis. Strip it without touching maths like P*(1+r).
function plain(x) {
  if (typeof x === 'string') return x.replace(/(^|[\s("“])(\*{1,2}|_{1,2})(?=\S)([^*_\n]*?[^\s*_])\2(?=$|[\s.,;:!?)"”])/g, '$1$3').replace(/`/g, '');
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)]));
  return x;
}
// Would this visual teach something true? Catches missing data and balance sheets that don't balance.
export function visualHolds(v) {
  const n = (a) => (a || []).length, nums = (a) => (a || []).every((x) => Number.isFinite(x));
  if (v.kind === 'bar' || v.kind === 'line' || v.kind === 'pie') return n(v.values) >= 2 && n(v.labels) === n(v.values) && nums(v.values) && (v.kind !== 'pie' || v.values.every((x) => x > 0));
  if (v.kind === 'compare') return n(v.labels) >= 1 && n(v.values) === n(v.labels) && n(v.values2) === n(v.labels);
  if (v.kind === 'flow' || v.kind === 'timeline') return n(v.steps) >= 2;
  if (v.kind === 'formula') return n(v.steps) >= 1;
  if (v.kind === 'table') return n(v.columns) >= 2 && n(v.rows) >= 1 && v.rows.every((r) => r.length === v.columns.length);
  if (v.kind === 'balance') {
    let assets = 0, claims = 0;
    for (const r of v.rows || []) {
      const a = String(r[2] == null ? '' : r[2]).replace(/[$£€₹¥,\s]/g, '');
      if (!/^-?\d+(\.\d+)?$/.test(a)) return false;
      if (/^asset/i.test(r[0])) assets += +a; else claims += +a;
    }
    return assets > 0 && Math.abs(assets - claims) <= assets * 0.005;
  }
  return true;
}
function sanitizeOpening(raw) {
  const l = Object.assign(raw, plain(raw));
  l.hook = { situation: text(l.hook && l.hook.situation), question: text(l.hook && l.hook.question) };
  l.analogy = { picture: text(l.analogy && l.analogy.picture), links: list(l.analogy && l.analogy.links, 4) };
  l.visual = { kind: 'none', title: '', caption: '', labels: [], values: [], values2: [], series_name: '', series_name2: '', steps: [], columns: [], rows: [], ...l.visual };
  l.notice = text(l.notice);
  if (!visualHolds(l.visual)) { l.visual.kind = 'none'; l.notice = ''; } // no picture beats a wrong one
  return l;
}
function sanitizeLesson(l) {
  sanitizeOpening(l);
  if (!l.explore || !l.explore.formula) l.explore = null; // the lesson screen also checks that the formula really works
  l.terms = list(l.terms, 6); l.build = list(l.build, 7);
  l.example = { setup: text(l.example && l.example.setup), steps: list(l.example && l.example.steps, 7), answer: text(l.example && l.example.answer) };
  const c = l.check;
  if (!c || !Array.isArray(c.options) || c.options.length < 2 || !(c.correct_option >= 0 && c.correct_option < c.options.length)) l.check = null;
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
