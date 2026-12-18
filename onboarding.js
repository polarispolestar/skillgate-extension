(async function () {
  // Loaded from disk even when Chrome still runs an older SkillGate: reload it so the new version starts.
  // Pages load from disk, but Chrome may still run an older SkillGate: reload it, then reopen this page.
  var onDisk = window.SG_WEB ? null : await fetch('manifest.json').then(function (r) { return r.json(); }).catch(function () { return null; });
  if (onDisk && onDisk.version !== chrome.runtime.getManifest().version) {
    document.body.innerHTML = '<p style="font:16px system-ui;color:#e6edf3;padding:40px">Updating SkillGate…</p>';
    await chrome.storage.local.set({ sg_reopen: location.pathname.slice(1) + location.search });
    chrome.runtime.reload(); return;
  }
  var AUTO = /[?&]auto=1/.test(location.search);
  var QG = window.QuantGate, esc = QG.esc;
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), back = $('back'), next = $('next');

  function send(msg) {
    return new Promise(function (resolve) {
      chrome.runtime.sendMessage(msg, function (r) {
        if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
        else resolve(r || { ok: false, error: 'No response' });
      });
    });
  }

  var state = await QG.Store.get();
  var secrets = (await chrome.storage.local.get('sg_secrets')).sg_secrets || {};
  var p = state.profile || {};
  var d = {
    goalType: p.goalType || '', goal: p.goal || '', region: p.region || 'Global', level: p.level || 'Some basics',
    deadline: p.deadline || '', minutesPerDay: p.minutesPerDay || 30, language: p.language || 'English',
    styles: p.styles || ['Visual diagrams', 'Worked examples'], notes: p.notes || '',
    blocked: state.blocked && state.blocked.length ? state.blocked.slice() : ['instagram.com', 'youtube.com', 'linkedin.com'],
    unlockMinutes: state.settings.unlockMinutes, startLevel: state.settings.startLevel || 3,
    apiKey: secrets.apiKey || '', model: secrets.model || (secrets.apiKey ? 'claude-opus-5-5' : 'local'), localReady: false,
    curriculum: state.curriculum && state.curriculum.goal === p.goal ? state.curriculum : null
  };
  var groupFilter = null, step = 0;

  function steps() {
    var all = d.goalType === 'quant' ? ['Goal type', 'Your goal', 'About you', 'Sites to block'] : ['Goal type', 'Your goal', 'About you', 'Sites to block', 'AI tutor', 'Your course'];
    return window.SG_WEB ? all.filter(function (x) { return x !== 'Sites to block'; }) : all; // the website has nothing to lock
  }
  function renderSteps() {
    $('steps').innerHTML = steps().map(function (s, i) { return '<button data-s="' + i + '" class="' + (i === step ? 'on' : i < step ? 'done' : '') + '">' + (i + 1) + '. ' + s + '</button>'; }).join('');
    $('steps').querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-s'); if (i < step || canAdvanceTo(i)) go(i); }); });
  }
  function canAdvanceTo(i) { for (var k = 0; k < i; k++) if (validate(k)) return false; return true; }
  function go(i) { step = i; render(); window.scrollTo(0, 0); }

  function validate(k) {
    var name = steps()[k];
    if (name === 'Goal type' && !d.goalType) return 'Pick what you are training for.';
    if (name === 'Your goal' && !d.goal.trim()) return 'Pick a goal from the list or type your own.';
    if (name === 'Sites to block' && !d.blocked.length) return 'Choose at least one site to block.';
    if (name === 'AI tutor' && d.model === 'local' && !d.localReady) return 'Click "Turn on free AI" and wait until it says ready, or pick Claude.';
    if (name === 'AI tutor' && d.model !== 'local' && !d.apiKey.trim()) return 'Paste your Anthropic API key, or pick the free option.';
    if (name === 'Your course' && !d.curriculum) return 'Build your course first.';
    return null;
  }

  /* ---------- steps ---------- */
  function stepType() {
    stage.innerHTML = '<h2>What are you training for?</h2><div class="cards">' + Object.keys(SG_CATALOG).map(function (k) {
      var c = SG_CATALOG[k]; return '<button class="card ' + (d.goalType === k ? 'on' : '') + '" data-k="' + k + '"><b>' + esc(c.label) + '</b><span>' + esc(c.blurb) + '</span></button>';
    }).join('') + '</div>';
    stage.querySelectorAll('[data-k]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-k');
        if (k !== d.goalType) { d.goalType = k; d.goal = k === 'quant' ? SG_CATALOG.quant.groups['Built-in'][0] : ''; d.curriculum = null; groupFilter = null; }
        go(1);
      });
    });
  }

  function stepGoal() {
    var cat = SG_CATALOG[d.goalType], groups = Object.keys(cat.groups);
    stage.innerHTML = '<h2>' + esc(cat.label) + ': pick your exact goal</h2>' +
      (d.goal ? '<div class="picked">Selected: <b>' + esc(d.goal) + '</b></div>' : '') +
      '<input class="search" id="q" placeholder="Search, e.g. NEET, USMLE, Quant Trader, Warren Buffett, Python…">' +
      '<div class="chips" id="g"><button data-g="" class="' + (!groupFilter ? 'on' : '') + '">All</button>' + groups.map(function (g) { return '<button data-g="' + esc(g) + '" class="' + (groupFilter === g ? 'on' : '') + '">' + esc(g) + '</button>'; }).join('') + '</div>' +
      '<div class="list" id="list"></div>' +
      '<div class="full" style="margin-top:14px"><label class="note2">Not listed? Type your goal as specifically as you can (exam + subject, or role + company type):</label><input id="custom" style="width:100%;margin-top:6px" placeholder="e.g. AIIMS Nursing Officer exam, Goldman Sachs IB summer analyst, Kaggle competitions"></div>';
    var q = $('q'), list = $('list'), custom = $('custom');
    if (d.goal && !groups.some(function (g) { return cat.groups[g].indexOf(d.goal) > -1; })) custom.value = d.goal;
    function draw() {
      var term = q.value.trim().toLowerCase(), html = '';
      groups.forEach(function (g) {
        if (groupFilter && g !== groupFilter) return;
        var items = cat.groups[g].filter(function (x) { return !term || x.toLowerCase().indexOf(term) > -1 || g.toLowerCase().indexOf(term) > -1; });
        if (!items.length) return;
        html += '<h5>' + esc(g) + '</h5>' + items.map(function (x) { return '<button data-v="' + esc(x) + '" data-group="' + esc(g) + '" class="' + (x === d.goal ? 'on' : '') + '">' + esc(x) + '</button>'; }).join('');
      });
      list.innerHTML = html || '<p class="empty" style="padding:12px">No matches. Type it in the box below instead.</p>';
      list.querySelectorAll('[data-v]').forEach(function (b) {
        b.addEventListener('click', function () {
          setGoal(b.getAttribute('data-v'));
          var g = b.getAttribute('data-group'); var regionGuess = SG_REGIONS.find(function (r) { return g.indexOf(r) > -1; }); if (regionGuess) d.region = regionGuess;
          custom.value = ''; stepGoal();
        });
      });
    }
    function setGoal(v) { if (v !== d.goal) { d.goal = v; d.curriculum = null; } }
    q.addEventListener('input', draw);
    custom.addEventListener('input', function () { setGoal(custom.value.trim()); });
    $('g').querySelectorAll('[data-g]').forEach(function (b) { b.addEventListener('click', function () { groupFilter = b.getAttribute('data-g') || null; stepGoal(); }); });
    draw();
  }

  function stepAbout() {
    var levels = ['Complete beginner', 'Some basics', 'Intermediate', 'Advanced', 'Expert, polishing for the top'];
    var styles = ['Visual diagrams', 'Worked examples', 'Real-world cases', 'Analogies', 'Rigorous proofs', 'Exam shortcuts & tricks', 'Memory aids (mnemonics)'];
    stage.innerHTML = '<h2>Tell your tutor about you</h2><p class="note2">Goal: <b>' + esc(d.goal) + '</b></p><div class="form">' +
      '<label>Your current level<select id="lv">' + levels.map(function (l) { return '<option' + (l === d.level ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></label>' +
      '<label>Region / exam board<select id="rg">' + SG_REGIONS.map(function (r) { return '<option' + (r === d.region ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>' +
      '<label>Exam or interview date (optional)<input type="date" id="dl" value="' + esc(d.deadline) + '"></label>' +
      '<label>Minutes per day you want to learn<input type="number" id="mpd" min="5" max="600" value="' + d.minutesPerDay + '"></label>' +
      '<label>Language for lessons<select id="lang">' + SG_LANGUAGES.map(function (l) { return '<option' + (l === d.language ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></label>' +
      '<label>Starting difficulty<select id="sl">' + [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '"' + (n === d.startLevel ? ' selected' : '') + '>' + n + ' · ' + QG.LEVEL_NAME[n] + '</option>'; }).join('') + '</select></label>' +
      '<div class="wide"><div class="note2" style="margin-bottom:6px">How do you learn best?</div><div class="checks">' + styles.map(function (s) {
        return '<label><input type="checkbox" value="' + esc(s) + '"' + (d.styles.indexOf(s) > -1 ? ' checked' : '') + '>' + esc(s) + '</label>'; }).join('') + '</div></div>' +
      '<label class="wide">Anything your tutor should know? (weak areas, target score, company, etc.)<textarea id="notes" placeholder="e.g. Weak in organic chemistry; aiming for 650+ in NEET. Or: interviewing at Jane Street in March, struggle with mental math under pressure.">' + esc(d.notes) + '</textarea></label></div>';
    function sync() {
      var old = JSON.stringify([d.level, d.region, d.language]);
      d.level = $('lv').value; d.region = $('rg').value; d.deadline = $('dl').value; d.minutesPerDay = +$('mpd').value || 30;
      d.language = $('lang').value; d.startLevel = +$('sl').value; d.notes = $('notes').value.trim();
      d.styles = Array.prototype.map.call(stage.querySelectorAll('.checks input:checked'), function (x) { return x.value; });
      if (old !== JSON.stringify([d.level, d.region, d.language])) d.curriculum = null;
    }
    stage.querySelectorAll('input,select,textarea').forEach(function (el) { el.addEventListener('change', sync); el.addEventListener('input', sync); });
  }

  function stepSites() {
    var known = SG_SITES.map(function (s) { return s[0]; }), extra = d.blocked.filter(function (x) { return known.indexOf(x) < 0; });
    stage.innerHTML = '<h2>Which sites should be locked?</h2><p class="note2">Chrome will ask you once to allow SkillGate on these sites. That permission is only used to show the lesson screen there.</p>' +
      '<div class="sites">' + SG_SITES.map(function (s) { return '<label><input type="checkbox" value="' + s[0] + '"' + (d.blocked.indexOf(s[0]) > -1 ? ' checked' : '') + '>' + esc(s[1]) + '</label>'; }).join('') +
      extra.map(function (x) { return '<label><input type="checkbox" value="' + esc(x) + '" checked>' + esc(x) + '</label>'; }).join('') + '</div>' +
      '<div class="filters" style="margin-top:14px"><input id="dom" placeholder="Add another site, e.g. news.ycombinator.com" style="flex:1;font:inherit;background:#0a1018;color:#e6edf3;border:1px solid #2a3a4e;border-radius:8px;padding:9px 11px"><button class="btn" id="add">Add site</button></div>' +
      '<div class="filters"><label>Unlock time after a correct answer (minutes) <input type="number" id="um" min="1" max="60" value="' + d.unlockMinutes + '" style="width:80px"></label></div><div class="status bad" id="err"></div>';
    function sync() { d.blocked = Array.prototype.map.call(stage.querySelectorAll('.sites input:checked'), function (x) { return x.value; }); d.unlockMinutes = Math.max(1, Math.min(60, +$('um').value || 5)); }
    stage.querySelectorAll('.sites input, #um').forEach(function (el) { el.addEventListener('change', sync); });
    $('add').addEventListener('click', function () {
      var v = $('dom').value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v)) { $('err').textContent = 'That does not look like a website address.'; return; }
      sync(); if (d.blocked.indexOf(v) < 0) d.blocked.push(v); stepSites();
    });
  }

  function stepAI() {
    var local = d.model === 'local';
    stage.innerHTML = '<h2>Choose your AI tutor</h2>' +
      '<p class="note2">The tutor writes lessons, questions and visuals for <b>' + esc(d.goal) + '</b>, grades written answers, and adapts to your feedback.</p>' +
      '<div class="cards">' +
      '<button class="card' + (local ? ' on' : '') + '" data-m="local"><b>Free: Chrome\'s built-in AI</b><span>Runs on your computer. No account, no key, no cost, works offline. Simpler lessons and more mistakes than Claude, and it writes in English, Spanish, Japanese, German or French only. Needs about 22 GB free disk space and 16 GB RAM or a graphics card with more than 4 GB.</span></button>' +
      '<button class="card' + (!local ? ' on' : '') + '" data-m="claude"><b>Claude (best quality)</b><span>Much more accurate for exams and interviews. Needs your own Anthropic API key, billed per use (about $0.02–0.05 per lesson).</span></button>' +
      '</div><div id="aiBox" style="margin-top:14px"></div>';
    stage.querySelectorAll('[data-m]').forEach(function (b) {
      b.addEventListener('click', function () {
        d.model = b.getAttribute('data-m') === 'local' ? 'local' : (d.model !== 'local' ? d.model : 'claude-opus-5-5');
        stepAI();
      });
    });
    var box = $('aiBox');
    if (local) {
      box.innerHTML = '<div class="filters"><button class="btn primary" id="enable">Turn on free AI</button><span class="status" id="st"></span></div>' +
        '<p class="note2">The first time, Chrome downloads its AI model (a few GB, once). Keep this tab open until it says ready. If your computer can\'t run it, pick Claude above or go back and choose "Quant finance (works offline)".</p>';
      var st = $('st');
      SGLocal.status().then(function (a) {
        if (a === 'available') { d.localReady = true; st.className = 'status ok'; st.textContent = 'Ready. Your free tutor is on.'; stage.querySelectorAll('p.status.bad').forEach(function (x) { x.remove(); }); $('enable').textContent = 'Test again'; if (AUTO) autoFinish(st); }
        else if (a === 'unsupported') { st.className = 'status bad'; st.textContent = 'This Chrome is too old for built-in AI. Update Chrome (menu → Help → About Google Chrome).'; }
        else if (a === 'unavailable') { st.className = 'status bad'; st.textContent = 'Chrome says this computer can\'t run its built-in AI (not enough disk space, memory or graphics). Pick Claude instead.'; }
        else { st.textContent = a === 'downloading' ? 'Model is downloading… click the button to follow it.' : 'Click "Turn on free AI" to download the model (Chrome needs this one click).'; if (AUTO) $('enable').style.boxShadow = '0 0 0 4px #3ddc9755'; }
      });
      $('enable').addEventListener('click', async function () {
        var btn = this; btn.disabled = true; st.className = 'status'; st.innerHTML = '<span class="spin"></span>Starting…';
        try {
          await SGLocal.enable(function (f) { st.innerHTML = '<span class="spin"></span>Downloading model… ' + Math.round(f * 100) + '%'; });
          st.innerHTML = '<span class="spin"></span>Checking the tutor…';
          var r = await send({ type: 'testKey', model: 'local' });
          if (!r.ok) throw new Error(r.error);
          d.localReady = true; st.className = 'status ok'; st.textContent = 'Ready. Your free tutor is on.'; stage.querySelectorAll('p.status.bad').forEach(function (x) { x.remove(); });
          if (AUTO) await autoFinish(st);
        } catch (e) {
          st.className = 'status bad'; st.textContent = 'Could not start the free AI: ' + ((e && e.message) || e) + '. Pick Claude instead.';
        }
        btn.disabled = false;
      });
      return;
    }
    box.innerHTML = '<p class="note2">Create a key in the <a href="https://platform.claude.com/" target="_blank" rel="noopener">Claude Console</a> (a Console account is separate from a claude.ai subscription; Pro doesn\'t include API credits). The key is stored only in this browser\'s extension storage and is sent only to Anthropic.</p>' +
      '<div class="form"><label class="wide">Anthropic API key<input type="password" id="key" autocomplete="off" placeholder="sk-ant-…" value="' + esc(d.apiKey) + '"></label>' +
      '<label class="wide">Model<select id="model"><option value="claude-opus-5-5">Claude Opus 5.5 (best quality, recommended)</option><option value="claude-sonnet-5-5">Claude Sonnet 5.5 (faster, about half the cost)</option><option value="claude-haiku-5-5">Claude Haiku 5.5 (fastest, cheapest)</option></select></label></div>' +
      '<div class="filters" style="margin-top:12px"><button class="btn" id="test">Test connection</button><span class="status" id="st"></span></div>';
    $('model').value = d.model;
    $('key').addEventListener('input', function () { d.apiKey = this.value.trim(); });
    $('model').addEventListener('change', function () { d.model = this.value; });
    $('test').addEventListener('click', async function () {
      var st = $('st'); if (!d.apiKey) { st.className = 'status bad'; st.textContent = 'Paste a key first.'; return; }
      st.className = 'status'; st.innerHTML = '<span class="spin"></span>Testing…';
      var r = await send({ type: 'testKey', apiKey: d.apiKey, model: d.model });
      st.className = 'status ' + (r.ok ? 'ok' : 'bad'); st.textContent = r.ok ? 'Connected. Your tutor is ready.' : r.error;
    });
  }
  async function autoFinish(st) {
    st.className = 'status'; st.innerHTML = '<span class="spin"></span>Your tutor is writing your course (can take a minute or two)…';
    var r = await send({ type: 'autoCourse' });
    if (!r.ok) { st.className = 'status bad'; st.textContent = 'Course failed: ' + r.error + ' Click the button to try again.'; return; }
    send({ type: 'syncBlocking' });
    stage.innerHTML = '<h2>You\'re all set</h2><p>Course: <b>' + esc(r.data.title) + '</b> (' + r.data.units.length + ' units).</p>' +
      (window.SG_WEB ? '<p>Your first lessons are being written now.</p>' : '<p>Your sites are now locked. Open one and your first lesson appears.</p>') +
      '<p><a class="btn primary" href="dashboard.html">See my course and progress</a></p>';
    back.style.display = 'none'; next.style.display = 'none';
  }

  function stepCourse() {
    var c = d.curriculum;
    stage.innerHTML = '<h2>Your course</h2><p class="note2">Your tutor designs a full syllabus for <b>' + esc(d.goal) + '</b>, then teaches it one concept per unlock, revisiting weak spots.</p>' +
      '<div class="filters"><button class="btn primary" id="build">' + (c ? 'Rebuild course' : 'Build my course') + '</button><span class="status" id="st"></span></div>' +
      (c ? '<h3 style="margin:18px 0 4px">' + esc(c.title) + '</h3><p class="note2">' + esc(c.summary) + '</p><ol class="units">' + c.units.map(function (u) {
        return '<li><b>' + esc(u.title) + '</b><div class="why">' + esc(u.why) + '</div><div class="subs">' + esc((u.subtopics || []).join(' · ')) + '</div></li>'; }).join('') + '</ol>' : '');
    $('build').addEventListener('click', async function () {
      var st = $('st'); this.disabled = true;
      st.className = 'status'; st.innerHTML = '<span class="spin"></span>Designing your syllabus (about 30–60 seconds)…';
      await chrome.storage.local.set({ sg_secrets: { apiKey: d.apiKey, model: d.model } });
      var r = await send({ type: 'curriculum', profile: profile() });
      this.disabled = false;
      if (!r.ok) { st.className = 'status bad'; st.textContent = r.error; return; }
      d.curriculum = r.data; d.curriculum.goal = d.goal; stepCourse();
    });
  }

  function profile() {
    return { goalType: d.goalType, goal: d.goal, region: d.region, level: d.level, deadline: d.deadline, minutesPerDay: d.minutesPerDay,
             language: d.language, styles: d.styles, notes: d.notes };
  }

  function finish() {
    var origins = d.blocked.map(function (x) { return '*://*.' + x + '/*'; });
    // Must be called straight from the click so Chrome shows its permission prompt.
    chrome.permissions.request({ origins: origins }).then(async function (granted) {
      var prevCurr = state.curriculum && state.curriculum.id;
      await QG.Store.update(function (s) {
        s.profile = profile(); s.blocked = d.blocked.slice();
        s.settings.unlockMinutes = d.unlockMinutes; s.settings.startLevel = d.startLevel;
        if (d.goalType !== 'quant') s.curriculum = d.curriculum;
      });
      if (d.goalType !== 'quant') {
        await chrome.storage.local.set({ sg_secrets: { apiKey: d.apiKey, model: d.model } });
        if (!d.curriculum || d.curriculum.id !== prevCurr) await send({ type: 'clearQueue' });
        send({ type: 'prefetch', level: d.startLevel });
      }
      var r = await send({ type: 'syncBlocking' });
      var info = r.ok ? r.data : { registered: 0, missing: d.blocked.length };
      stage.innerHTML = '<h2>You\'re set</h2>' +
        (granted ? '' : '<p class="status bad">Chrome permission was not granted, so blocking is off. Click Finish again and choose Allow.</p>') +
        (window.SG_WEB ? '' : '<p>Locked sites: <b>' + esc(d.blocked.join(', ')) + '</b> (' + info.registered + ' active' + (info.missing ? ', ' + info.missing + ' still need permission' : '') + ').</p>') +
        '<p>Goal: <b>' + esc(d.goal) + '</b>. ' + (d.goalType === 'quant' ? 'Questions come from the built-in quant bank.' : 'Your tutor is preparing your first lessons now.') + '</p>' +
        (window.SG_WEB ? '' : '<p class="note2">Open any locked site to start. Already-open tabs were reloaded.</p>') +
        '<div class="filters"><a class="btn primary" href="practice.html">Try a lesson now</a><a class="btn" href="dashboard.html">Progress</a></div>';
      back.style.display = 'none'; next.style.display = 'none';
      if (granted) { step = steps().length; renderSteps(); }
    });
  }

  function render() {
    renderSteps();
    var name = steps()[step];
    ({ 'Goal type': stepType, 'Your goal': stepGoal, 'About you': stepAbout, 'Sites to block': stepSites, 'AI tutor': stepAI, 'Your course': stepCourse })[name]();
    back.style.display = step === 0 ? 'none' : ''; next.style.display = '';
    next.textContent = step === steps().length - 1 ? 'Finish & start blocking' : 'Next';
  }

  back.addEventListener('click', function () { if (step > 0) go(step - 1); });
  next.addEventListener('click', function () {
    var err = validate(step);
    if (err) { var e = stage.querySelector('.status.bad') || stage.appendChild(Object.assign(document.createElement('p'), { className: 'status bad' })); e.textContent = err; return; }
    if (step === steps().length - 1) finish(); else go(step + 1);
  });
  if (state.profile) step = 0;
  if (AUTO && steps().indexOf('AI tutor') >= 0) step = steps().indexOf('AI tutor');
  render();
})();
