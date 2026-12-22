/* SkillGate game layer: combo multipliers, boss questions, daily quests, badges and rank-ups.
   Shared by the AI lessons (learn.js), the question bank (quiz.js) and the Progress page.
   All game state lives in state.game inside the learner's saved progress. */
(function (global) {
  var DAY = 86400000;

  var QUESTS = [
    { id: 'answer5', text: 'Answer 5 questions', goal: 5, xp: 30, test: function (e) { return 1; } },
    { id: 'combo3', text: 'Get 3 right in a row', goal: 3, xp: 40, test: function (e, g) { return e.correct ? 0 : 0; }, combo: true },
    { id: 'nohint3', text: 'Get 3 right with no hints', goal: 3, xp: 35, test: function (e) { return e.correct && !e.hints ? 1 : 0; } },
    { id: 'fast2', text: 'Answer 2 correctly in under a third of the time', goal: 2, xp: 35, test: function (e) { return e.correct && e.fast ? 1 : 0; } },
    { id: 'boss1', text: 'Beat a boss question', goal: 1, xp: 50, test: function (e) { return e.correct && e.boss ? 1 : 0; } },
    { id: 'review1', text: 'Fix a past mistake', goal: 1, xp: 40, test: function (e) { return e.correct && e.review ? 1 : 0; } },
    { id: 'hard2', text: 'Get 2 right at Intermediate level or higher', goal: 2, xp: 40, test: function (e) { return e.correct && e.level >= 3 ? 1 : 0; } },
    { id: 'correct8', text: 'Get 8 questions right', goal: 8, xp: 45, test: function (e) { return e.correct ? 1 : 0; } }
  ];

  var BADGES = [
    { id: 'first', icon: '🎯', name: 'First blood', text: 'Answer your first question correctly.' },
    { id: 'combo5', icon: '🔥', name: 'On fire', text: 'Get 5 right in a row.' },
    { id: 'combo10', icon: '⚡', name: 'Unstoppable', text: 'Get 10 right in a row.' },
    { id: 'boss', icon: '👑', name: 'Boss slayer', text: 'Beat your first boss question.' },
    { id: 'boss10', icon: '🏰', name: 'Boss hunter', text: 'Beat 10 boss questions.' },
    { id: 'speed5', icon: '⏱️', name: 'Speedster', text: 'Answer 5 correctly in under a third of the time.' },
    { id: 'clean10', icon: '🧠', name: 'No help needed', text: 'Get 10 right without hints.' },
    { id: 'quests', icon: '📜', name: 'Quest master', text: 'Finish all 3 daily quests in one day.' },
    { id: 'goal', icon: '✅', name: 'Daily goal', text: 'Hit your daily goal.' },
    { id: 'week', icon: '📅', name: 'Week warrior', text: 'Hit your daily goal 7 days in a row.' },
    { id: 'comeback', icon: '🔁', name: 'Comeback', text: 'Fix 5 past mistakes.' },
    { id: 'unit', icon: '🏅', name: 'Unit mastered', text: 'Reach 80% mastery in a course unit (5+ questions).' },
    { id: 'top', icon: '🚀', name: 'Professional', text: 'Get a Professional question right.' },
    { id: 'xp1000', icon: '💎', name: 'Four figures', text: 'Earn 1,000 XP.' },
    { id: 'hundred', icon: '💯', name: 'Century', text: 'Answer 100 questions.' }
  ];

  function dayKey(t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function game(s) {
    var g = s.game || (s.game = {});
    g.badges = g.badges || {}; g.counts = g.counts || {};
    var today = dayKey(Date.now());
    if (g.questDay !== today) { // three quests a day, picked from the date so they're stable all day
      var pool = QUESTS.slice(), picked = [], h = hash(today);
      while (picked.length < 3) { var i = h % pool.length; picked.push({ id: pool[i].id, progress: 0, done: false }); pool.splice(i, 1); h = Math.floor(h / 7) + 13; }
      g.questDay = today; g.quests = picked; g.questsAwarded = false;
    }
    return g;
  }
  function questDef(id) { for (var i = 0; i < QUESTS.length; i++) if (QUESTS[i].id === id) return QUESTS[i]; return null; }

  function multiplier(streak) { return streak >= 10 ? 3 : streak >= 5 ? 2 : streak >= 3 ? 1.5 : 1; }

  // The next question is a boss question every 5th question of the day.
  function bossNext(s) {
    var today = dayKey(Date.now()), n = (s.attempts || []).filter(function (a) { return dayKey(a.at) === today; }).length;
    return n % 5 === 4;
  }

  /* Apply one answered question. `base` is the XP the core scoring already gave (and added to s.xp).
     Adds the combo / boss bonus, quest rewards and badges. Returns what happened, for the reward screen. */
  function apply(s, ev, base, rankOf) {
    var g = game(s), out = { base: base, bonus: 0, mult: 1, boss: !!ev.boss, quests: [], badges: [], rankUp: null, combo: s.streak };
    var before = rankOf ? rankOf(s.xp - base).title : null;
    if (ev.correct) {
      out.mult = multiplier(s.streak) * (ev.boss ? 2 : 1);
      out.bonus = Math.round(base * out.mult) - base;
      s.xp += out.bonus;
      if (ev.fast) g.counts.fast = (g.counts.fast || 0) + 1;
      if (!ev.hints) g.counts.clean = (g.counts.clean || 0) + 1;
      if (ev.boss) g.counts.boss = (g.counts.boss || 0) + 1;
      if (ev.review) g.counts.fixed = (g.counts.fixed || 0) + 1;
    }
    // quests
    g.quests.forEach(function (q) {
      if (q.done) return;
      var d = questDef(q.id); if (!d) return;
      q.progress = d.combo ? (ev.correct ? Math.max(q.progress, Math.min(s.streak, d.goal)) : q.progress) : q.progress + d.test(ev, g);
      if (q.progress >= d.goal) { q.progress = d.goal; q.done = true; s.xp += d.xp; out.quests.push({ text: d.text, xp: d.xp }); }
    });
    if (!g.questsAwarded && g.quests.every(function (q) { return q.done; })) { g.questsAwarded = true; s.xp += 50; out.quests.push({ text: 'All 3 quests done today', xp: 50 }); }
    // badges
    var n = (s.attempts || []).length, daily = global.QuantGate && global.QuantGate.daily ? global.QuantGate.daily(s) : null;
    function earn(id, cond) { if (cond && !g.badges[id]) { g.badges[id] = Date.now(); var b = BADGES.filter(function (x) { return x.id === id; })[0]; out.badges.push(b); } }
    earn('first', ev.correct);
    earn('combo5', s.streak >= 5);
    earn('combo10', s.streak >= 10);
    earn('boss', ev.correct && ev.boss);
    earn('boss10', (g.counts.boss || 0) >= 10);
    earn('speed5', (g.counts.fast || 0) >= 5);
    earn('clean10', (g.counts.clean || 0) >= 10);
    earn('quests', g.questsAwarded);
    earn('goal', daily && daily.today >= daily.goal);
    earn('week', daily && daily.streak >= 7);
    earn('comeback', (g.counts.fixed || 0) >= 5);
    earn('unit', s.curriculum && (s.curriculum.units || []).some(function (u) { return (u.attempts || 0) >= 5 && (u.mastery || 0) >= 0.8; }));
    earn('top', ev.correct && ev.level >= 5);
    earn('xp1000', s.xp >= 1000);
    earn('hundred', n >= 100);
    if (rankOf) { var after = rankOf(s.xp).title; if (after !== before) out.rankUp = after; }
    out.total = base + out.bonus + out.quests.reduce(function (a, q) { return a + q.xp; }, 0);
    return out;
  }

  var CSS = '\
.gbar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}\
.gchip{font-size:12px;padding:3px 9px;border-radius:999px;border:1px solid #2a3a4e;color:#b6c3d4;background:#0f1620}\
.gchip.fire{border-color:#7a4a12;color:#ffb35c;background:#2a1a08}\
.gchip.boss{border-color:#6b4fd1;color:#cdbdff;background:#1d1538}\
.reward{position:relative;overflow:hidden;margin:0 0 14px;padding:14px;border-radius:12px;border:1px solid #2f5a45;background:linear-gradient(135deg,#0f2a1f,#14213a)}\
.reward .big{font:800 26px ui-monospace,Menlo,Consolas,monospace;color:#7ff0bf}\
.reward .grow{font-size:13.5px;color:#d5dee8;margin-top:6px}\
.reward .grow b{color:#f5c451}\
.reward .gbdg{display:inline-flex;gap:6px;align-items:center;margin:8px 8px 0 0;padding:5px 10px;border-radius:999px;background:#1d2a3d;border:1px solid #3a5068;font-size:13px;animation:gpop .5s ease}\
.reward .rank{margin-top:8px;font-weight:700;color:#f5c451;animation:gpop .6s ease}\
.reward i.cf{position:absolute;top:-10px;width:7px;height:12px;border-radius:2px;opacity:.9;animation:gfall 1.6s ease-in forwards}\
@keyframes gpop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}\
@keyframes gfall{to{transform:translateY(170px) rotate(540deg);opacity:0}}\
.bosswrap{border:1px solid #6b4fd1 !important;box-shadow:0 0 0 3px #6b4fd133}';

  function confetti(n) {
    var cols = ['#3ddc97', '#f5c451', '#5aa9ff', '#ff8f6b', '#b48cff'], h = '';
    for (var i = 0; i < n; i++) h += '<i class="cf" style="left:' + Math.round(Math.random() * 100) + '%;background:' + cols[i % cols.length] + ';animation-delay:' + (Math.random() * 0.4).toFixed(2) + 's"></i>';
    return h;
  }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // The reward box shown after a correct answer.
  function rewardHTML(r) {
    if (!r || (!r.total && !r.badges.length)) return '';
    var party = r.badges.length || r.rankUp || r.quests.length || r.boss;
    var h = '<div class="reward">' + (party ? confetti(24) : '') + '<div class="big">+' + r.total + ' XP</div>';
    if (r.mult > 1) h += '<div class="grow">' + (r.boss ? '👑 Boss beaten' : '🔥 ' + r.combo + ' in a row') + ': <b>×' + r.mult + '</b> (+' + r.bonus + ' bonus)</div>';
    r.quests.forEach(function (q) { h += '<div class="grow">📜 Quest complete: ' + esc(q.text) + ' <b>+' + q.xp + '</b></div>'; });
    r.badges.forEach(function (b) { h += '<span class="gbdg">' + b.icon + ' <b>' + esc(b.name) + '</b> unlocked</span>'; });
    if (r.rankUp) h += '<div class="rank">⬆ Rank up! You are now ' + esc(r.rankUp) + '.</div>';
    return h + '</div>';
  }
  // Small status chips for the question screen.
  function chipsHTML(s, boss) {
    var g = game(s), m = multiplier(s.streak), done = g.quests.filter(function (q) { return q.done; }).length;
    return '<div class="gbar">' + (boss ? '<span class="gchip boss">👑 Boss question · 2× XP · less time</span>' : '') +
      (m > 1 ? '<span class="gchip fire">🔥 ' + s.streak + ' in a row · ×' + m + ' XP</span>' : '<span class="gchip">Get 3 in a row for ×1.5 XP</span>') +
      '<span class="gchip">📜 Quests ' + done + '/3</span></div>';
  }

  global.SGGame = { QUESTS: QUESTS, BADGES: BADGES, game: game, questDef: questDef, multiplier: multiplier, bossNext: bossNext,
                    apply: apply, rewardHTML: rewardHTML, chipsHTML: chipsHTML, CSS: CSS };
})(typeof window !== 'undefined' ? window : globalThis);
