/* Quick start: the 3 setup questions, opened when SkillGate is installed or enabled.
   One click on "Start learning" asks Chrome for the site permissions, downloads the free
   on-device AI model, saves the answers and builds the course. */
(async function () {
  // Pages load from disk, but Chrome may still run an older SkillGate: reload it, then reopen this page.
  var onDisk = window.SG_WEB ? null : await fetch('manifest.json').then(function (r) { return r.json(); }).catch(function () { return null; });
  if (onDisk && onDisk.version !== chrome.runtime.getManifest().version) {
    document.body.innerHTML = '<p style="font:16px system-ui;color:#e6edf3;padding:40px">Updating SkillGate…</p>';
    var then = new URLSearchParams(location.search).get('then');
    await chrome.storage.local.set({ sg_reopen: then === 'dashboard.html' ? then : location.pathname.slice(1) + location.search });
    chrome.runtime.reload(); return;
  }
  var QG = window.QuantGate, esc = QG.esc;
  var $ = function (id) { return document.getElementById(id); };

  var GOALS = [
    { label: 'Quant trader interview', blurb: 'Probability, mental math, markets, options, brainteasers.', type: 'job', goal: 'Quant Trader' },
    { label: 'Become the next Buffett', blurb: 'Value investing, moats, financial statements, capital allocation.', type: 'mentor', goal: 'Warren Buffett – value investing & capital allocation' },
    { label: 'Asset management / stocks', blurb: 'Portfolio management, valuation, risk: buy-side interview prep.', type: 'job', goal: 'Asset Management Analyst' },
    { label: 'Investment banking', blurb: 'Accounting, valuation, DCF, M&A, LBO technicals.', type: 'job', goal: 'Investment Banking Analyst' }
  ];
  var SITES = [
    { label: 'Instagram', domains: ['instagram.com'] }, { label: 'YouTube', domains: ['youtube.com'] },
    { label: 'LinkedIn', domains: ['linkedin.com'] }, { label: 'TikTok', domains: ['tiktok.com'] },
    { label: 'X / Twitter', domains: ['x.com', 'twitter.com'] }, { label: 'Reddit', domains: ['reddit.com'] },
    { label: 'Facebook', domains: ['facebook.com'] }, { label: 'Snapchat', domains: ['snapchat.com'] }
  ];
  var LEVELS = [
    { label: 'Beginner', blurb: 'New to this. One small step at a time.', start: 1 },
    { label: 'Elementary', blurb: 'Know a few basics, want practice.', start: 2 },
    { label: 'Intermediate', blurb: 'Comfortable with most topics.', start: 3 },
    { label: 'Advanced', blurb: 'Final-round interview level.', start: 4 },
    { label: 'Professional', blurb: 'What people on the desk work out.', start: 5 }
  ];

  var state = await QG.Store.get();
  var hasKey = !!(((await chrome.storage.local.get('sg_secrets')).sg_secrets || {}).apiKey);
  var p = state.profile || {};
  var pick = {
    goal: GOALS.findIndex(function (g) { return g.goal === p.goal; }),
    sites: {}, level: Math.max(0, LEVELS.findIndex(function (l) { return l.label === (QG.OLD_LEVEL[p.level] || p.level); }))
  };
  if (pick.goal < 0 && p.goal) $('goalOther').value = p.goal;
  (state.blocked && state.blocked.length ? state.blocked : ['instagram.com', 'youtube.com', 'linkedin.com']).forEach(function (d) {
    SITES.forEach(function (s, i) { if (s.domains.indexOf(d) >= 0) pick.sites[i] = true; });
  });

  function opt(o, on, i, key) {
    return '<button class="opt' + (on ? ' on' : '') + '" data-' + key + '="' + i + '"><span class="tick">✓</span><b>' + esc(o.label) + '</b>' + (o.blurb ? '<span>' + esc(o.blurb) + '</span>' : '') + '</button>';
  }
  function render() {
    $('goal').innerHTML = GOALS.map(function (g, i) { return opt(g, pick.goal === i, i, 'g'); }).join('');
    $('sites').innerHTML = SITES.map(function (s, i) { return opt(s, !!pick.sites[i], i, 's'); }).join('');
    $('level').innerHTML = LEVELS.map(function (l, i) { return opt(l, pick.level === i, i, 'l'); }).join('');
    document.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { pick.goal = +b.dataset.g; $('goalOther').value = ''; render(); }; });
    document.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.s; pick.sites[i] = !pick.sites[i]; render(); }; });
    document.querySelectorAll('[data-l]').forEach(function (b) { b.onclick = function () { pick.level = +b.dataset.l; render(); }; });
  }
  var WEB = !!window.SG_WEB; // website version: nothing to lock, just learn
  if (WEB) {
    $('sitesPanel').style.display = 'none';
    $('levelQ').textContent = '2. What is your current level?';
    $('qsSub').textContent = 'Answer 2 questions. Your free AI tutor builds a course for you, then teaches one idea at a time with a chart and a timed question.';
  }
  $('goalOther').addEventListener('input', function () { if (this.value.trim()) { pick.goal = -1; render(); } });
  render();

  function send(msg) {
    return new Promise(function (resolve) {
      chrome.runtime.sendMessage(msg, function (r) {
        if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
        else resolve(r || { ok: false, error: 'No response' });
      });
    });
  }
  function status(html, cls) { var st = $('st'); st.className = 'status ' + (cls || ''); st.innerHTML = html; }

  $('start').addEventListener('click', function () {
    var other = $('goalOther').value.trim();
    var g = other ? { type: 'skill', goal: other } : GOALS[pick.goal];
    var domains = [];
    Object.keys(pick.sites).forEach(function (i) { if (pick.sites[i]) domains = domains.concat(SITES[i].domains); });
    if (!g) return status('Pick what you want to train for (question 1).', 'bad');
    if (!domains.length && !WEB) return status('Pick at least one site to lock (question 2).', 'bad');
    var btn = this; btn.disabled = true;

    // Both need this click, so start them before anything is awaited.
    var permP = chrome.permissions.request({ origins: domains.map(function (d) { return '*://*.' + d + '/*'; }) });
    var modelP = hasKey ? Promise.resolve() : SGLocal.enable(function (f) { status('<span class="spin"></span>Downloading the free AI model… ' + Math.round(f * 100) + '%'); });
    status('<span class="spin"></span>Starting…');

    (async function () {
      var granted = await permP.catch(function () { return false; });
      var lv = LEVELS[pick.level];
      var s = await QG.Store.get();
      s.profile = { goalType: g.type, goal: g.goal, region: (s.profile && s.profile.region) || 'Global', level: lv.label, deadline: '', minutesPerDay: 30,
                    language: 'English', styles: ['Visual diagrams', 'Worked examples'], notes: '' };
      s.blocked = domains;
      s.settings.startLevel = lv.start;
      if (s.curriculum && s.curriculum.goal !== g.goal) s.curriculum = null;
      await QG.Store.set(s);
      if (!hasKey) await chrome.storage.local.set({ sg_secrets: { model: 'local' } });
      await send({ type: 'clearQueue' });
      await send({ type: 'syncBlocking' });
      if (!granted && !WEB) { btn.disabled = false; return status('Chrome needs your permission to lock those sites. Click "Start learning" again and choose Allow.', 'bad'); }

      try { await modelP; }
      catch (e) {
        btn.disabled = false;
        return status((WEB ? 'Your answers are saved, but the free AI could not start in this browser: ' : 'Your sites are locked, but Chrome\'s free AI could not start: ') + esc((e && e.message) || e) +
          '. Until then you get built-in finance questions. To use Claude instead, open <a href="onboarding.html">Full setup</a>.', 'bad');
      }
      status('<span class="spin"></span>Your tutor is writing your course for <b>' + esc(g.goal) + '</b>. This can take a minute or two…');
      var r = await send({ type: 'autoCourse' });
      if (!r.ok) { btn.disabled = false; return status('Course failed: ' + esc(r.error) + ' Click "Start learning" to try again.', 'bad'); }
      var names = SITES.filter(function (x, i) { return pick.sites[i]; }).map(function (x) { return x.label; }).join(', ');
      status('<b>You\'re all set.</b> Course: ' + esc(r.data.title) + ' (' + r.data.units.length + ' units). ' +
        (WEB ? '<a class="btn primary" href="practice.html" style="margin-left:6px">Start my first lesson</a> <a href="dashboard.html">See my course</a>'
             : esc(names) + ' ' + (domains.length > 1 ? 'are' : 'is') + ' now locked. Open one and your first lesson appears. <a href="dashboard.html">See my course</a>'), 'ok');
      btn.textContent = 'Update my answers'; btn.disabled = false;
    })();
  });
})();
