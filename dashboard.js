(async function () {
  var QG = window.QuantGate;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    return Math.round(h / 24) + ' d ago';
  }
  function colorFor(acc, n) { if (!n) return '#2a3a4e'; return acc >= 75 ? '#3ddc97' : acc >= 50 ? '#f5c451' : '#ff6b6b'; }
  function tagFor(acc, n) {
    if (n < 3) return '<span class="tag">new</span>';
    return acc >= 75 ? '<span class="tag strong">strong</span>' : acc >= 50 ? '<span class="tag dev">developing</span>' : '<span class="tag weak">weak</span>';
  }

  var s = await QG.Store.get();
  var A = s.attempts, n = A.length, correct = A.filter(function (a) { return a.correct; }).length;

  // Goal, course, coach, adaptation (AI tutor)
  var store = await chrome.storage.local.get(['sg_secrets', 'sg_memo', 'sg_coach', 'sg_status', 'sg_queue', 'sg_speed']);
  var prof = s.profile, cur = s.curriculum, memo = store.sg_memo || {}, aiOn = !!(prof && prof.goalType !== 'quant' && store.sg_secrets && (store.sg_secrets.apiKey || store.sg_secrets.model === 'local'));
  $('goalPanel').innerHTML = prof
    ? '<h2>Training for: ' + esc(prof.goal) + '</h2><p class="sub" style="margin:0 0 10px">' + esc([prof.level, prof.region, prof.language, prof.deadline ? 'target ' + prof.deadline : ''].filter(Boolean).join(' · ')) +
      (window.SG_WEB ? '.</p>' : '. Locked sites: ' + esc((s.blocked || []).join(', ') || 'none') + '.</p>') + '<a class="btn" href="quickstart.html">' + (window.SG_WEB ? 'Change goal' : 'Change goal or sites') + '</a> <a class="btn primary" href="practice.html">Take a lesson now</a>'
    : '<h2>Finish setup</h2><p class="sub">Pick your goal and the sites to lock.</p><a class="btn primary" href="quickstart.html">Open setup</a>';
  if (aiOn) {
    var stt = store.sg_status || {}, ready = (store.sg_queue || []).length;
    var line = ready + ' lesson' + (ready === 1 ? '' : 's') + ' ready. ' +
      (stt.step === 'refill failed' ? 'Last problem (' + ago(stt.at) + '): ' + stt.error :
       stt.step && stt.step !== 'refill ok' && Date.now() - stt.at < 10 * 60000 ? 'Tutor is ' + stt.step + '…' : '') +
      (store.sg_speed ? ' Last lesson took ' + Math.round(store.sg_speed.ms / 1000) + ' s to write.' : '');
    $('goalPanel').insertAdjacentHTML('beforeend', '<p class="empty" style="margin:12px 0 0" id="tutorStatus">' + esc(line) + '</p>');
  }
  if (cur && cur.units) {
    $('course').innerHTML = '<p class="empty" style="margin:0 0 10px">' + esc(cur.title) + '</p>' + cur.units.map(function (u, i) {
      var acc = Math.round((u.mastery || 0) * 100);
      var st = u.attempts >= 5 && u.mastery >= 0.8 ? 3 : u.attempts >= 3 && u.mastery >= 0.6 ? 2 : u.attempts && u.mastery > 0 ? 1 : 0;
      return '<div class="row" style="grid-template-columns:1fr 120px 80px"><div><span class="stars" title="' + st + ' of 3 stars">' + '★★★'.slice(0, st) + '☆☆☆'.slice(0, 3 - st) + '</span>' + (i + 1) + '. ' + esc(u.title) + '</div><div class="track"><div style="width:' + (u.attempts ? Math.max(acc, 3) : 0) + '%;background:' + colorFor(acc, u.attempts) + '"></div></div><div class="num">' + (u.attempts ? acc + '% · ' + u.attempts : 'not started') + '</div></div>';
    }).join('');
  } else $('course').innerHTML = '<p class="empty">' + (prof && prof.goalType === 'quant' ? 'You are using the built-in quant bank (see topics below).' : 'No course yet. Build one in Setup.') + '</p>';
  function drawCoach(r) {
    if (!r) { $('coach').innerHTML = '<p class="empty">Get a personalised progress report and 7-day plan from your AI coach.</p>'; }
    else $('coach').innerHTML = '<p><b>' + esc(r.headline) + '</b></p><p class="empty" style="margin:0">Generated ' + ago(r.at) + '</p>' +
      '<h2 style="margin-top:12px">Strengths</h2><ul class="notes">' + r.strengths.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<h2>Work on</h2><ul class="notes">' + r.weaknesses.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<h2>Next 7 days</h2><ul class="notes">' + r.next_7_days.map(function (x) { return '<li><b>' + esc(x.day) + ':</b> ' + esc(x.focus) + ' · ' + esc(x.task) + '</li>'; }).join('') + '</ul>' +
      '<div class="lesson">' + esc(r.tip) + '</div>';
    if (aiOn) {
      $('coach').insertAdjacentHTML('beforeend', '<div style="margin-top:12px"><button class="btn primary" id="coachBtn">' + (r ? 'Refresh report' : 'Get my coach report') + '</button> <span class="empty" id="coachSt"></span></div>');
      $('coachBtn').addEventListener('click', function () {
        this.disabled = true; $('coachSt').textContent = 'Your coach is reviewing your data…';
        chrome.runtime.sendMessage({ type: 'coach' }, function (res) {
          if (res && res.ok) drawCoach(res.data); else { $('coachSt').textContent = (res && res.error) || 'Failed.'; $('coachBtn').disabled = false; }
        });
      });
    }
  }
  drawCoach(store.sg_coach);

  // Game: today's quests and badges
  var G = window.SGGame;
  if (G) {
    var gm = G.game(s);
    $('quests').innerHTML = gm.quests.map(function (q) {
      var d = G.questDef(q.id), pct = Math.round(q.progress / d.goal * 100);
      return '<div class="row" style="grid-template-columns:1fr 110px 84px"><div>' + (q.done ? '✅ ' : '📜 ') + esc(d.text) + '</div><div class="track"><div style="width:' + Math.max(pct, 3) + '%;background:' + (q.done ? '#3ddc97' : '#f5c451') + '"></div></div><div class="num">' + q.progress + '/' + d.goal + ' · +' + d.xp + '</div></div>';
    }).join('') + '<p class="empty" style="margin-top:10px">Finish all 3 for a +50 XP bonus. New quests every day. Every 5th question is a 👑 boss question worth 2× XP. Get 3, 5 or 10 in a row for ×1.5, ×2 or ×3 XP.</p>';
    var earned = Object.keys(gm.badges).length;
    $('bcount').textContent = earned + ' / ' + G.BADGES.length;
    $('badges').innerHTML = '<div class="bgrid">' + G.BADGES.map(function (b) {
      var on = gm.badges[b.id];
      return '<div class="bdg2' + (on ? ' on' : '') + '" title="' + esc(b.text) + '"><span>' + (on ? b.icon : '🔒') + '</span><b>' + esc(b.name) + '</b><small>' + esc(b.text) + '</small></div>';
    }).join('') + '</div>';
  }
  var fb = (s.feedback && s.feedback.log) || [];
  var ups = fb.filter(function (f) { return f.rating === 'up'; }).length, downs = fb.filter(function (f) { return f.rating === 'down'; }).length;
  var tagCount = {}; fb.forEach(function (f) { (f.tags || []).forEach(function (t) { tagCount[t] = (tagCount[t] || 0) + 1; }); });
  $('adapt').innerHTML = '<p class="empty" style="margin:0 0 8px">' + fb.length + ' ratings · 👍 ' + ups + ' · 👎 ' + downs +
    (Object.keys(tagCount).length ? ' · ' + Object.keys(tagCount).map(function (t) { return esc(t) + ' ×' + tagCount[t]; }).join(', ') : '') + '</p>' +
    (memo.memo ? '<div class="lesson">' + esc(memo.memo) + '</div><p class="empty">Difficulty adjustment: ' + (memo.bias > 0 ? 'harder' : memo.bias < 0 ? 'easier' : 'none') + '</p>'
               : '<p class="empty">Rate lessons after you answer them. After 5 ratings your tutor writes a memo about how you like to learn and uses it for every new lesson.</p>');

  // Rank
  var rk = QG.rankOf(s.xp);
  $('rankTitle').textContent = rk.title;
  $('rankBar').style.width = Math.round(rk.progress * 100) + '%';
  $('rankNext').textContent = rk.next ? s.xp + ' / ' + rk.nextAt + ' XP → ' + rk.next : s.xp + ' XP · top rank';

  // KPIs
  var avgT = n ? A.reduce(function (t, a) { return t + a.timeMs; }, 0) / n / 1000 : 0;
  var hints = n ? A.reduce(function (t, a) { return t + a.hints; }, 0) / n : 0;
  var kpis = [
    [n, 'Questions answered'], [pct(correct, n) + '%', 'Accuracy'], [s.streak + ' / ' + s.bestStreak, 'Streak / best'],
    [avgT.toFixed(0) + 's', 'Avg time per question'], [hints.toFixed(2), 'Hints per question'], [s.unlocks, 'Unlocks earned'], [QG.daily(s).today + ' / ' + QG.daily(s).goal, 'Questions today'], [QG.daily(s).streak + 'd', 'Daily-goal streak']
  ];
  if (window.SG_WEB) kpis = kpis.filter(function (k) { return k[1] !== 'Unlocks earned'; });
  $('kpis').innerHTML = kpis.map(function (k) { return '<div class="panel kpi"><div class="v">' + k[0] + '</div><div class="l">' + k[1] + '</div></div>'; }).join('');

  // Topics
  var topics = Object.keys(QG_TOPICS), tstat = {};
  topics.forEach(function (t) { tstat[t] = { n: 0, c: 0, hints: 0, time: 0 }; });
  A.forEach(function (a) { var t = tstat[a.topic]; if (!t) return; t.n++; if (a.correct) t.c++; t.hints += a.hints; t.time += a.timeMs; });
  $('topics').innerHTML = topics.map(function (t) {
    var x = tstat[t], acc = pct(x.c, x.n);
    return '<div class="row"><div>' + esc(t) + '</div><div class="track"><div style="width:' + (x.n ? Math.max(acc, 3) : 0) + '%;background:' + colorFor(acc, x.n) + '"></div></div><div class="num">' + (x.n ? acc + '% · ' + x.n : '—') + '</div></div>';
  }).join('');

  // Levels
  var ls = QG.levelStats(s), base = QG.baseLevel(s), gl = QG.gateLevel(s);
  var lv = '';
  for (var L = 1; L <= 5; L++) {
    var x = ls[L], acc = pct(x.correct, x.n);
    lv += '<div class="row"><div>L' + L + ' · ' + QG.LEVEL_NAME[L] + '</div><div class="track"><div style="width:' + (x.n ? Math.max(acc, 3) : 0) + '%;background:' + colorFor(acc, x.n) + '"></div></div><div class="num">' + (x.n ? acc + '% · ' + x.n : '—') + '</div></div>';
  }
  $('levels').innerHTML = lv;
  $('levelNote').textContent = 'Starting level: ' + QG.LEVEL_NAME[base] + '. Next question: ' + QG.LEVEL_NAME[gl] +
    '. Score 70% or more on 5+ questions at a level to start higher. Change the starting level in Settings below.';

  // Focus recommendation
  var ranked = topics.map(function (t) { var x = tstat[t]; return { t: t, n: x.n, acc: x.n ? x.c / x.n : -1 }; })
    .sort(function (a, b) { return (a.n >= 3 ? a.acc : 0.6) - (b.n >= 3 ? b.acc : 0.6) || a.n - b.n; });
  var f = ranked[0], dueCount = Object.keys(s.mistakes).length;
  var why = f.n >= 3 ? 'your accuracy here is ' + Math.round(f.acc * 100) + '% over ' + f.n + ' questions'
                     : 'you have barely practised it yet';
  $('focus').innerHTML = '<h2>Focus next: ' + esc(f.t) + '</h2><p class="sub" style="margin:0 0 10px">Because ' + why + '. ' +
    dueCount + ' missed question' + (dueCount === 1 ? '' : 's') + ' in your review queue.</p>' +
    '<ul class="notes">' + QG_TOPICS[f.t].notes.slice(0, 3).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
    '<a class="btn primary" href="practice.html?topic=' + encodeURIComponent(f.t) + '">Practise ' + esc(f.t) + '</a>';

  // Days
  var days = [], dayMs = 86400000, today = new Date(); today.setHours(0, 0, 0, 0);
  for (var i = 13; i >= 0; i--) {
    var start = today.getTime() - i * dayMs, end = start + dayMs;
    days.push({ d: new Date(start), n: A.filter(function (a) { return a.at >= start && a.at < end; }).length });
  }
  var mx = Math.max.apply(null, days.map(function (d) { return d.n; }).concat([1]));
  $('days').innerHTML = days.map(function (d) {
    return '<div title="' + d.n + ' questions"><span class="b" style="height:' + (d.n / mx * 70) + 'px;' + (d.n ? '' : 'background:#1f2b3a') + '"></span><span class="d">' + d.d.getDate() + '</span></div>';
  }).join('');

  // Habits
  var timeouts = A.filter(function (a) { return a.timedOut; }).length;
  var noHint = A.filter(function (a) { return a.hints === 0; }), noHintAcc = pct(noHint.filter(function (a) { return a.correct; }).length, noHint.length);
  var withHint = A.filter(function (a) { return a.hints > 0; }), withHintAcc = pct(withHint.filter(function (a) { return a.correct; }).length, withHint.length);
  var slowest = topics.filter(function (t) { return tstat[t].n; }).sort(function (a, b) { return tstat[b].time / tstat[b].n - tstat[a].time / tstat[a].n; })[0];
  var hl = [];
  if (!n) hl.push(window.SG_WEB ? 'No questions answered yet. Open Learn to start.' : 'No questions answered yet. Open a locked site or the Practice page to start.');
  else {
    hl.push('Timed out on <b>' + timeouts + '</b> of ' + n + ' questions (' + pct(timeouts, n) + '%).' + (pct(timeouts, n) > 15 ? ' Commit to an estimate earlier: interviewers prefer a reasoned answer to silence.' : ''));
    hl.push('Accuracy without hints: <b>' + noHintAcc + '%</b> (' + noHint.length + ') · with hints: <b>' + withHintAcc + '%</b> (' + withHint.length + ').');
    if (slowest) hl.push('Slowest topic: <b>' + esc(slowest) + '</b> at ' + Math.round(tstat[slowest].time / tstat[slowest].n / 1000) + 's per question.');
    var mm = tstat['Mental Math'];
    if (mm.n >= 3 && mm.time / mm.n > 25000) hl.push('Mental math averages over 25s. Aim for under 15s; drill it in Practice.');
  }
  $('habits').innerHTML = '<ul class="notes">' + hl.map(function (h) { return '<li>' + h + '</li>'; }).join('') + '</ul>';

  // Mistakes
  var sel = $('mTopic');
  topics.forEach(function (t) { var o = document.createElement('option'); o.value = t; o.textContent = t; sel.appendChild(o); });
  function renderMistakes() {
    var t = sel.value, list = s.mistakeLog.filter(function (m) { return !t || m.q.topic === t; });
    $('mCount').textContent = list.length + ' logged';
    if (!list.length) { $('mistakes').innerHTML = '<p class="empty">No mistakes logged' + (t ? ' for this topic' : '') + '. They will show up here with full solutions.</p>'; return; }
    $('mistakes').innerHTML = list.slice(0, 60).map(function (m) {
      var inQueue = s.mistakes[m.q.id] ? '<span class="tag weak">in review</span>' : '<span class="tag strong">cleared</span>';
      return '<details class="mistake"><summary><span class="q">' + esc(m.q.q) + '</span><span class="tag">L' + m.q.level + ' · ' + esc(m.q.topic) + '</span>' + (m.q.generated ? '' : inQueue) +
        '<span class="when">' + ago(m.at) + '</span></summary><div class="det"><dl><dt>Your answer</dt><dd>' + (m.timedOut ? '(timed out)' : esc(m.answer)) +
        '</dd><dt>Correct</dt><dd>' + esc(m.q.display) + '</dd><dt>Hints used</dt><dd>' + m.hints + '</dd></dl><div><b>Solution.</b> ' + esc(m.q.solution) +
        '</div><div class="lesson">' + esc(m.q.concept) + '</div></div></details>';
    }).join('');
  }
  sel.addEventListener('change', renderMistakes);
  renderMistakes();

  // Study guide: weakest topics first
  $('guide').innerHTML = ranked.map(function (r) {
    var x = tstat[r.t], acc = pct(x.c, x.n);
    return '<div class="topicnote"><h3>' + esc(r.t) + tagFor(acc, x.n) + '</h3><p>' + esc(QG_TOPICS[r.t].blurb) + '</p><ul class="notes">' +
      QG_TOPICS[r.t].notes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
  }).join('');

  // Settings
  $('unlockMin').value = s.settings.unlockMinutes;
  if (window.SG_WEB) { $('remind').parentNode.style.display = 'none'; $('unlockMin').parentNode.style.display = 'none'; }
  $('dailyGoal').value = s.settings.dailyGoal || 10;
  $('remind').value = s.settings.reminders === false ? 'off' : String(s.settings.reminderHour == null ? 19 : s.settings.reminderHour);
  $('startLevel').value = String(s.settings.startLevel);
  $('finShare').value = String(s.settings.financeShare);
  $('save').addEventListener('click', async function () {
    var v = Math.max(1, Math.min(60, parseInt($('unlockMin').value, 10) || 5));
    var sl = +$('startLevel').value, fs = +$('finShare').value;
    var dgv = Math.max(1, Math.min(100, parseInt($('dailyGoal').value, 10) || 10)), rm = $('remind').value;
    await QG.Store.update(function (st) {
      st.settings.unlockMinutes = v; st.settings.startLevel = sl; st.settings.financeShare = fs; st.settings.dailyGoal = dgv;
      st.settings.reminders = rm !== 'off'; if (rm !== 'off') st.settings.reminderHour = +rm;
    });
    $('unlockMin').value = v; $('saved').textContent = 'Saved.';
  });
  $('reset').addEventListener('click', async function () {
    if (!confirm('Erase all QuantGate progress, XP and mistakes? This cannot be undone.')) return;
    await QG.Store.reset(true); location.reload();
  });
})();
