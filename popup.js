(async function () {
  var QG = window.QuantGate, s = await QG.Store.get();
  var n = s.attempts.length, c = s.attempts.filter(function (a) { return a.correct; }).length;
  function tick() {
    var left = s.unlockUntil - Date.now(), el = document.getElementById('status');
    if (left > 0) { var t = Math.ceil(left / 1000); el.textContent = 'Unlocked ' + Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); el.style.color = '#3ddc97'; }
    else { el.textContent = 'Locked'; el.style.color = '#ff8f8f'; }
  }
  tick(); setInterval(tick, 1000);
  var dg = QG.daily(s);
  document.getElementById('today').textContent = dg.today + ' / ' + dg.goal + ' questions' + (dg.today >= dg.goal ? ' ✓' : '');
  document.getElementById('dstreak').textContent = dg.streak + (dg.streak === 1 ? ' day' : ' days');
  if (window.SGGame) {
    var gm = SGGame.game(s);
    document.getElementById('quests').textContent = gm.quests.filter(function (q) { return q.done; }).length + ' / 3 done';
    document.getElementById('badges').textContent = Object.keys(gm.badges).length + ' / ' + SGGame.BADGES.length;
  }
  document.getElementById('rank').textContent = QG.rankOf(s.xp).title;
  document.getElementById('xp').textContent = s.xp;
  document.getElementById('acc').textContent = n ? Math.round(c / n * 100) + '% of ' + n : '—';
  var gl = QG.gateLevel(s);
  document.getElementById('lvl').textContent = gl + ' · ' + QG.LEVEL_NAME[gl];
  document.getElementById('rev').textContent = Object.keys(s.mistakes).length + (s.aiMistakes || []).filter(function (m) { return !m.reviewed; }).length;
  document.getElementById('goal').textContent = s.profile ? s.profile.goal + ' · ' + (s.blocked || []).length + ' sites locked' : 'Not set up yet';
})();
