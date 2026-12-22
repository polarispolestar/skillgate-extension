/* QuantGate quiz engine: storage, levels, question picking, scoring and the quiz UI.
   Used by the Instagram gate (content.js) and the practice page. */
(function (global) {
  var KEY = 'quantgate_state_v1';
  var hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

  var LEVEL_TIME = { 1: 60, 2: 90, 3: 120, 4: 150, 5: 180 }; // seconds per question
  var LEVEL_NAME = { 1: 'Beginner', 2: 'Elementary', 3: 'Intermediate', 4: 'Advanced', 5: 'Professional' };
  // Level names saved by versions before 3.3.
  var OLD_LEVEL = { 'Complete beginner': 'Beginner', 'Some basics': 'Elementary', 'Expert, polishing for the top': 'Professional' };
  var RANKS = [[0, 'Intern'], [150, 'Junior Analyst'], [450, 'Analyst'], [1000, 'Junior Trader'], [2000, 'Trader'],
               [3500, 'Senior Trader'], [6000, 'Quant Researcher'], [10000, 'Portfolio Manager']];

  function defaults() {
    return { settings: { unlockMinutes: 5, sessionGapMinutes: 60, startLevel: 3, financeShare: 0.7 }, unlockUntil: 0, level: 1, lastUnlockAt: 0,
             xp: 0, streak: 0, bestStreak: 0, unlocks: 0, attempts: [], mistakes: {}, mistakeLog: [], seen: {},
             profile: null, curriculum: null, blocked: [], feedback: { log: [] }, aiMistakes: [], prefs: { bias: 0 } };
  }

  function daily(s) {
    var goal = (s.settings && s.settings.dailyGoal) || 10, per = {};
    var key = function (t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
    (s.attempts || []).forEach(function (a) { var k = key(a.at); per[k] = (per[k] || 0) + 1; });
    var today = per[key(Date.now())] || 0, streak = 0, d = new Date(); d.setHours(12, 0, 0, 0);
    if (today < goal) d.setDate(d.getDate() - 1);
    while ((per[key(d)] || 0) >= goal) { streak++; d.setDate(d.getDate() - 1); }
    return { today: today, goal: goal, streak: streak };
  }

  var Store = {
    KEY: KEY,
    get: async function () {
      var raw;
      if (hasChrome) { var r = await chrome.storage.local.get(KEY); raw = r[KEY]; }
      else { try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; } }
      var d = defaults();
      var s = Object.assign(d, raw || {});
      s.settings = Object.assign(defaults().settings, (raw && raw.settings) || {});
      return s;
    },
    set: async function (s) {
      if (hasChrome) { var o = {}; o[KEY] = s; await chrome.storage.local.set(o); }
      else localStorage.setItem(KEY, JSON.stringify(s));
    },
    update: async function (fn) { var s = await Store.get(); var r = fn(s) || s; await Store.set(r); return r; },
    reset: async function (keepSettings) {
      var cur = await Store.get(); var d = defaults(); if (keepSettings) d.settings = cur.settings; await Store.set(d);
    }
  };

  /* ---------- levels & ranks ---------- */
  function levelStats(state) {
    var out = {}; for (var L = 1; L <= 5; L++) out[L] = { n: 0, correct: 0 };
    state.attempts.slice(-300).forEach(function (a) { out[a.level].n++; if (a.correct) out[a.level].correct++; });
    return out;
  }
  // Base level rises as you master levels (>= 70% on at least 5 tries).
  function baseLevel(state) {
    var start = Math.min(5, Math.max(1, state.settings.startLevel || 1));
    var st = levelStats(state), b = start;
    for (var L = start; L <= 4; L++) { var x = st[L]; if (x.n >= 5 && x.correct / x.n >= 0.7) b = L + 1; else break; }
    return b;
  }
  // Each unlock raises the level by one; after a long break it resets to your base level.
  function gateLevel(state) {
    var base = baseLevel(state);
    var gap = (state.settings.unlockMinutes + state.settings.sessionGapMinutes) * 60000;
    if (!state.lastUnlockAt || Date.now() - state.lastUnlockAt > gap) return base;
    return Math.min(5, Math.max(base, state.level));
  }
  function rankOf(xp) {
    var i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
    var cur = RANKS[i], nxt = RANKS[i + 1];
    return { title: cur[1], floor: cur[0], next: nxt ? nxt[1] : null, nextAt: nxt ? nxt[0] : null,
             progress: nxt ? (xp - cur[0]) / (nxt[0] - cur[0]) : 1 };
  }

  /* ---------- picking ---------- */
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function fromGenerator(g) {
    var q = g.make(rnd);
    q.id = 'gen-' + g.key + '-' + Date.now(); q.topic = g.topic; q.level = g.level; q.generated = true;
    return q;
  }
  function pickQuestion(state, level, topic) {
    var now = Date.now();
    var due = Object.keys(state.mistakes).map(function (k) { return state.mistakes[k]; })
      .filter(function (m) { return m.dueAt <= now && m.q.level <= level && (!topic || m.q.topic === topic); })
      .sort(function (a, b) { return a.dueAt - b.dueAt; });
    if (due.length && Math.random() < 0.4) return Object.assign({}, due[0].q, { review: true });

    // Without a chosen topic, lean toward finance (settings.financeShare of the time).
    var fin = !topic && typeof QG_FINANCE_TOPICS !== 'undefined' && Math.random() < (state.settings.financeShare || 0);
    function ok(t) { return topic ? t === topic : (!fin || QG_FINANCE_TOPICS.indexOf(t) > -1); }
    var gens = QG_GENERATORS.filter(function (g) { return g.level === level && ok(g.topic); });
    var pool = QG_QUESTIONS.filter(function (q) { return q.level === level && ok(q.topic); });
    if (!pool.length && topic) { // nothing at this exact level for the topic: take the nearest level
      pool = QG_QUESTIONS.filter(function (q) { return q.topic === topic; })
        .sort(function (a, b) { return Math.abs(a.level - level) - Math.abs(b.level - level); });
      var nearest = pool.length ? Math.abs(pool[0].level - level) : 0;
      pool = pool.filter(function (q) { return Math.abs(q.level - level) === nearest; });
      if (!gens.length) gens = QG_GENERATORS.filter(function (g) { return g.topic === topic; });
    }
    var genChance = topic === 'Mental Math' ? 1 : (level === 1 ? 0.3 : 0.15);
    if (gens.length && (!pool.length || Math.random() < genChance)) return fromGenerator(gens[rnd(0, gens.length - 1)]);
    if (!pool.length) return fromGenerator(QG_GENERATORS[0]);
    pool = pool.slice().sort(function (a, b) { return (state.seen[a.id] || 0) - (state.seen[b.id] || 0); });
    var fresh = pool.slice(0, Math.min(4, pool.length));
    return Object.assign({}, fresh[rnd(0, fresh.length - 1)]);
  }

  /* ---------- answers ---------- */
  function parseAnswer(text) {
    var t = String(text || '').trim().toLowerCase().replace(/[\s,$]/g, '');
    if (!t) return null;
    var pct = false;
    if (t.slice(-1) === '%') { pct = true; t = t.slice(0, -1); }
    function num(x) {
      if (x === 'e') return Math.E;
      if (x === 'pi' || x === 'π') return Math.PI;
      if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/.test(x)) return NaN;
      return parseFloat(x);
    }
    var v;
    if (t.indexOf('/') > -1) { var p = t.split('/'); if (p.length !== 2) return null; v = num(p[0]) / num(p[1]); }
    else v = num(t);
    if (!isFinite(v)) return null;
    return pct ? [v, v / 100] : [v];
  }
  function isCorrect(q, cands) {
    var a = q.answer;
    var tol = q.tol != null ? q.tol : (Number.isInteger(a) ? 1e-6 : Math.max(0.005 * Math.abs(a), 0.0005));
    if (q.unit === '%') cands = cands.concat(cands.map(function (v) { return v * 100; }));
    return cands.some(function (v) { return Math.abs(v - a) <= tol; });
  }
  function snapshot(q) {
    return { id: q.id, topic: q.topic, level: q.level, q: q.q, answer: q.answer, display: q.display, tol: q.tol, unit: q.unit,
             hints: q.hints, solution: q.solution, concept: q.concept, generated: !!q.generated };
  }
  function record(state, q, res) {
    var now = Date.now(), gain = 0;
    state.attempts.push({ id: q.id, topic: q.topic, level: q.level, correct: res.correct, timedOut: !!res.timedOut,
                          timeMs: res.timeMs, hints: res.hints, at: now, review: !!q.review });
    if (state.attempts.length > 2000) state.attempts = state.attempts.slice(-2000);
    if (!q.generated) state.seen[q.id] = now;
    var m = state.mistakes[q.id];
    if (res.correct) {
      var limit = LEVEL_TIME[q.level] * 1000;
      gain = q.level * 10 + (res.timeMs < limit * 0.33 ? q.level * 5 : 0) - res.hints * q.level * 3;
      gain = Math.max(2, gain) + (q.review ? 5 : 0);
      state.xp += gain; state.streak++; state.bestStreak = Math.max(state.bestStreak, state.streak);
      if (m) { // spaced repetition: two clean solves clear a mistake
        m.box = (m.box || 0) + 1;
        if (m.box >= 2) delete state.mistakes[q.id]; else m.dueAt = now + 24 * 3600 * 1000;
      }
    } else {
      state.streak = 0;
      m = m || { q: snapshot(q), count: 0, box: 0 };
      m.count++; m.box = 0; m.lastAnswer = res.answer; m.at = now; m.dueAt = now + 10 * 60000;
      state.mistakes[q.id] = m;
      state.mistakeLog.unshift({ q: snapshot(q), answer: res.answer, timedOut: !!res.timedOut, hints: res.hints,
                                 timeMs: res.timeMs, at: now });
      if (state.mistakeLog.length > 200) state.mistakeLog.length = 200;
    }
    return gain;
  }
  async function unlock(levelUsed) {
    return Store.update(function (s) {
      var now = Date.now();
      s.level = Math.min(5, levelUsed + 1);
      s.lastUnlockAt = now;
      s.unlockUntil = now + s.settings.unlockMinutes * 60000;
      s.unlocks++;
    });
  }

  /* ---------- UI ---------- */
  var CSS = "\
:host{all:initial}\
*{box-sizing:border-box}\
.qg{font:15px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e6edf3;-webkit-font-smoothing:antialiased}\
.qg.gate{position:fixed;inset:0;overflow:auto;background:radial-gradient(1200px 600px at 50% -10%,#16263a 0%,#0a0f16 60%);display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:6vh 16px 40px}\
.qg.gate>*{flex-shrink:0}\
.card{width:100%;max-width:680px;background:#0f1620;border:1px solid #1f2b3a;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.45);overflow:hidden}\
.top{display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid #1f2b3a;background:#0c121a}\
.brand{font-weight:700;letter-spacing:.2px;display:flex;align-items:center;gap:8px}\
.brand i{display:inline-block;width:10px;height:10px;border-radius:3px;background:#3ddc97;box-shadow:0 0 12px #3ddc9788}\
.who{font-size:13px;color:#8b9bb0;display:flex;gap:14px;align-items:center}\
.who b{color:#e6edf3;font-weight:600}\
.ladder{display:flex;gap:4px;padding:14px 20px 0}\
.ladder span{flex:1;height:5px;border-radius:3px;background:#1f2b3a}\
.ladder span.on{background:#3ddc97}\
.ladder span.cur{background:#f5c451}\
.meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 20px 0;font-size:12.5px}\
.chip{padding:3px 9px;border-radius:999px;background:#17212d;border:1px solid #243244;color:#b6c3d4}\
.chip.lv{color:#f5c451;border-color:#4a3d1c;background:#211c10}\
.chip.rv{color:#ff9e7a;border-color:#4d2a1f;background:#22140f}\
.timer{margin-left:auto;font:600 14px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e6edf3}\
.timer.warn{color:#ff6b6b}\
.bar{height:3px;background:#1a2430;margin:10px 20px 0;border-radius:2px;overflow:hidden}\
.bar>div{height:100%;background:#3ddc97;width:100%;transition:width .2s linear}\
.bar.warn>div{background:#ff6b6b}\
.body{padding:18px 20px 20px}\
.qtext{font-size:18px;line-height:1.55;margin:0 0 16px;color:#f2f6fa}\
form{display:flex;gap:10px}\
input{flex:1;font:16px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:12px 14px;border-radius:10px;border:1px solid #2a3a4e;background:#0a1018;color:#e6edf3;outline:none}\
input:focus{border-color:#3ddc97;box-shadow:0 0 0 3px #3ddc9722}\
button{font:600 14px -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;cursor:pointer;border-radius:10px;padding:11px 16px;border:1px solid #2a3a4e;background:#17212d;color:#e6edf3}\
button:hover:not(:disabled){border-color:#3a5068;background:#1c2837}\
button:disabled{opacity:.4;cursor:not-allowed}\
button.primary{background:#3ddc97;border-color:#3ddc97;color:#06120c}\
button.primary:hover:not(:disabled){background:#5ae6a8}\
.fmt{font-size:12px;color:#6f8096;margin-top:8px}\
.err{color:#ff8f8f;font-size:13px;margin-top:8px;min-height:1px}\
.hints{display:flex;gap:8px;margin-top:16px}\
.hints button{font-size:13px;padding:8px 12px}\
.hint{margin-top:10px;padding:10px 12px;border-left:3px solid #f5c451;background:#1a1810;border-radius:6px;color:#e9dcb4;font-size:14px}\
.res{padding:12px 14px;border-radius:10px;margin-bottom:14px;font-weight:600;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}\
.res.ok{background:#0f2a1f;border:1px solid #1f5a40;color:#7ff0bf}\
.res.bad{background:#2a1214;border:1px solid #5a2228;color:#ff9a9a}\
.res small{font-weight:500;opacity:.85}\
.ans{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;font-size:14px;margin-bottom:14px}\
.ans dt{color:#8b9bb0}.ans dd{margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}\
h4{margin:14px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.8px;color:#8b9bb0}\
.sol{font-size:14.5px;color:#d5dee8}\
.lesson{font-size:14.5px;padding:12px 14px;background:#101d2b;border:1px solid #1f3550;border-radius:10px;color:#cfe3f7}\
.actions{display:flex;gap:10px;margin-top:18px;flex-wrap:wrap}\
.foot{padding:12px 20px;border-top:1px solid #1f2b3a;font-size:12.5px;color:#6f8096;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}\
.foot a{color:#8fb8e8;cursor:pointer;text-decoration:none}\
.foot a:hover{text-decoration:underline}\
.note{width:100%;max-width:680px;margin-top:14px;padding:14px 18px;border-radius:14px;background:#0f1620;border:1px solid #1f2b3a;font-size:14px;color:#cfd9e4}\
.note b{display:block;font-size:11.5px;text-transform:uppercase;letter-spacing:.8px;color:#f5c451;margin-bottom:4px}\
";

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtTime(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  /* opts: { mode: 'gate'|'practice', onUnlock(level), onOpen(page), getLevel(), getTopic() } */
  function mount(root, opts) {
    var mode = opts.mode || 'practice', site = opts.siteName || 'Instagram';
    root.innerHTML = '<style>' + CSS + (global.SGGame ? global.SGGame.CSS : '') + '</style><div class="qg ' + (mode === 'gate' ? 'gate' : '') + '"><div class="card"></div>' +
      (mode === 'gate' ? '<div class="note"></div>' : '') + '</div>';
    var card = root.querySelector('.card'), note = root.querySelector('.note');
    function deskNote() {
      if (!note) return;
      var names = (typeof QG_FINANCE_TOPICS !== 'undefined' ? QG_FINANCE_TOPICS : Object.keys(QG_TOPICS));
      var t = names[Math.floor(Math.random() * names.length)], ns = QG_TOPICS[t].notes;
      note.innerHTML = '<b>Desk note · ' + esc(t) + '</b>' + esc(ns[Math.floor(Math.random() * ns.length)]);
    }
    var state, q, level, started, timerId = null, hintsUsed = 0, finished = false;

    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

    function header() {
      var rk = rankOf(state.xp), ladder = '';
      for (var L = 1; L <= 5; L++) ladder += '<span class="' + (L < level ? 'on' : L === level ? 'cur' : '') + '"></span>';
      return '<div class="top"><div class="brand"><i></i>SkillGate</div><div class="who"><span><b>' + esc(rk.title) +
        '</b></span><span>' + state.xp + ' XP</span><span>Streak <b>' + state.streak + '</b></span></div></div>' +
        '<div class="ladder" title="Difficulty ladder">' + ladder + '</div>';
    }
    function footer() {
      var left = mode === 'gate'
        ? 'Solve to unlock ' + site + ' for ' + state.settings.unlockMinutes + ' min. Each unlock makes the next question harder.'
        : 'Practice mode: answers still count toward your progress.';
      return '<div class="foot"><span>' + left + '</span><span><a data-open="dashboard.html">Progress &amp; mistakes</a>' +
        (mode === 'gate' ? ' · <a data-open="practice.html">Practice</a>' : '') + '</span></div>';
    }
    function wireFooter() {
      card.querySelectorAll('[data-open]').forEach(function (a) {
        a.addEventListener('click', function () { if (opts.onOpen) opts.onOpen(a.getAttribute('data-open')); else location.href = a.getAttribute('data-open'); });
      });
    }

    async function next() {
      stopTimer();
      state = await Store.get();
      level = opts.getLevel ? opts.getLevel(state) : gateLevel(state);
      var G = global.SGGame, boss = !!(G && G.bossNext(state)); // every 5th question: one level harder, less time, 2x XP
      q = Object.assign({}, pickQuestion(state, Math.min(5, level + (boss ? 1 : 0)), opts.getTopic ? opts.getTopic() : null), { boss: boss });
      level = q.level;
      hintsUsed = 0; finished = false; started = Date.now(); deskNote();
      var limit = LEVEL_TIME[level] * 1000 * (boss ? 0.75 : 1);
      card.classList.toggle('bosswrap', boss);
      card.innerHTML = header() +
        '<div class="meta"><span class="chip lv">Level ' + level + ' · ' + LEVEL_NAME[level] + '</span><span class="chip">' + esc(q.topic) + '</span>' +
        (q.review ? '<span class="chip rv">Review: you missed this before</span>' : '') +
        '<span class="timer">' + fmtTime(limit) + '</span></div><div class="bar"><div></div></div>' +
        '<div class="body">' + (G ? G.chipsHTML(state, boss) : '') + '<p class="qtext">' + esc(q.q) + '</p>' +
        '<form autocomplete="off"><input placeholder="Your answer, e.g. 1/6, 0.25, 12.5 or 20%" spellcheck="false"><button class="primary" type="submit">Submit</button></form>' +
        '<div class="err"></div>' +
        '<div class="hints"><button type="button" data-h="0">Hint 1</button><button type="button" data-h="1" disabled>Hint 2</button></div><div class="hintbox"></div></div>' +
        footer();
      wireFooter();
      var input = card.querySelector('input'), err = card.querySelector('.err');
      setTimeout(function () { input.focus(); }, 30);
      card.querySelector('form').addEventListener('submit', function (e) {
        e.preventDefault();
        var c = parseAnswer(input.value);
        if (!c) { err.textContent = 'Could not read that. Use a number, a fraction like 3/8, or a percent like 12%.'; return; }
        finish(isCorrect(q, c), input.value.trim(), false);
      });
      card.querySelectorAll('[data-h]').forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-h'); if (i !== hintsUsed) return;
          hintsUsed++; b.disabled = true;
          var nb = card.querySelector('[data-h="' + (i + 1) + '"]'); if (nb) nb.disabled = false;
          card.querySelector('.hintbox').insertAdjacentHTML('beforeend', '<div class="hint"><b>Hint ' + (i + 1) + ':</b> ' + esc(q.hints[i]) + '</div>');
          input.focus();
        });
      });
      var timerEl = card.querySelector('.timer'), barEl = card.querySelector('.bar'), fill = barEl.firstChild;
      timerId = setInterval(function () {
        var left = limit - (Date.now() - started);
        timerEl.textContent = fmtTime(left);
        fill.style.width = Math.max(0, left / limit * 100) + '%';
        var warn = left < 15000; timerEl.classList.toggle('warn', warn); barEl.classList.toggle('warn', warn);
        if (left <= 0) finish(false, '', true);
      }, 200);
    }

    async function finish(correct, answer, timedOut) {
      if (finished) return; finished = true; stopTimer();
      var lim = LEVEL_TIME[level] * 1000 * (q.boss ? 0.75 : 1), timeMs = Math.min(Date.now() - started, lim), gain = 0, rew = null, G = global.SGGame;
      state = await Store.update(function (s) {
        gain = record(s, q, { correct: correct, answer: answer, timedOut: timedOut, timeMs: timeMs, hints: hintsUsed });
        if (G) rew = G.apply(s, { correct: correct, hints: hintsUsed, fast: timeMs < lim * 0.33, boss: q.boss, review: !!q.review, level: level }, gain, rankOf);
      });
      card.classList.remove('bosswrap');
      var banner = correct
        ? '<div class="res ok"><span>' + (q.boss ? 'Boss beaten' : 'Correct') + '</span><small>' + fmtTime(timeMs) + ' · ' + hintsUsed + ' hint' + (hintsUsed === 1 ? '' : 's') + ' · +' + (rew ? rew.total : gain) + ' XP</small></div>' + (G ? G.rewardHTML(rew) : '')
        : '<div class="res bad"><span>' + (timedOut ? 'Time is up' : 'Not quite') + '</span><small>Saved to your mistakes · it will come back for review</small></div>';
      var btn;
      if (mode === 'gate' && correct) btn = '<button class="primary" data-act="unlock">Unlock ' + site + ' · ' + state.settings.unlockMinutes + ' min</button><button data-act="next">One more question</button>';
      else if (mode === 'gate') btn = '<button class="primary" data-act="next">Next question</button>';
      else btn = '<button class="primary" data-act="next">Next question</button>';
      card.innerHTML = header() +
        '<div class="meta"><span class="chip lv">Level ' + level + ' · ' + LEVEL_NAME[level] + '</span><span class="chip">' + esc(q.topic) + '</span></div>' +
        '<div class="body">' + banner + '<p class="qtext" style="font-size:16px">' + esc(q.q) + '</p>' +
        '<dl class="ans"><dt>Your answer</dt><dd>' + (timedOut ? '(no answer)' : esc(answer)) + '</dd><dt>Correct answer</dt><dd>' + esc(q.display) + '</dd></dl>' +
        '<h4>Solution</h4><div class="sol">' + esc(q.solution) + '</div>' +
        '<h4>Lesson</h4><div class="lesson">' + esc(q.concept) + '</div>' +
        '<div class="actions">' + btn + '</div></div>' + footer();
      wireFooter();
      var nb = card.querySelector('[data-act="next"]'), ub = card.querySelector('[data-act="unlock"]');
      if (nb) nb.addEventListener('click', next);
      if (ub) { ub.addEventListener('click', function () { if (opts.onUnlock) opts.onUnlock(level); }); setTimeout(function () { ub.focus(); }, 30); }
      else if (nb) setTimeout(function () { nb.focus(); }, 30);
    }

    next();
    return { next: next, destroy: function () { stopTimer(); root.innerHTML = ''; } };
  }

  global.QuantGate = { daily: daily,
    Store: Store, mount: mount, unlock: unlock, gateLevel: gateLevel, baseLevel: baseLevel, levelStats: levelStats,
    rankOf: rankOf, parseAnswer: parseAnswer, isCorrect: isCorrect, pickQuestion: pickQuestion,
    LEVEL_TIME: LEVEL_TIME, LEVEL_NAME: LEVEL_NAME, OLD_LEVEL: OLD_LEVEL, RANKS: RANKS, CSS: CSS, esc: esc, fmtTime: fmtTime
  };
})(typeof window !== 'undefined' ? window : globalThis);
