/* Runs on every site you chose to block: covers the page with a lesson + question until it is solved.
   One correct answer unlocks all blocked sites for the unlock period. */
(function () {
  if (window.top !== window) return;
  var QG = window.QuantGate;
  var host = location.hostname.replace(/^www\./, '');
  var NAMES = { 'instagram.com': 'Instagram', 'youtube.com': 'YouTube', 'linkedin.com': 'LinkedIn', 'tiktok.com': 'TikTok', 'x.com': 'X', 'twitter.com': 'Twitter',
    'facebook.com': 'Facebook', 'reddit.com': 'Reddit', 'netflix.com': 'Netflix', 'web.whatsapp.com': 'WhatsApp', 'snapchat.com': 'Snapchat', 'pinterest.com': 'Pinterest' };
  var SITE = NAMES[host] || Object.keys(NAMES).reduce(function (n, d) { return n || (host.slice(-d.length - 1) === '.' + d ? NAMES[d] : null); }, null) || host;
  var Learn = window.SkillGate || QG;
  var gate = null, gateShadow = null, guard = null, pill = null, pillTimer = null, relock = null, unlockUntil = 0;

  function stop(e) { e.stopPropagation(); }

  function silenceMedia() {
    document.querySelectorAll('video,audio').forEach(function (v) { try { v.pause(); v.muted = true; } catch (e) {} });
  }

  function showGate() {
    removePill();
    if (gate) return;
    gate = document.createElement('div');
    gate.setAttribute('style', 'all:initial;position:fixed;inset:0;z-index:2147483647;display:block;');
    gateShadow = gate.attachShadow({ mode: 'open' });
    // Keep Instagram's keyboard shortcuts and scrolling away from the quiz.
    ['keydown', 'keyup', 'keypress', 'wheel', 'touchmove', 'paste'].forEach(function (t) { gate.addEventListener(t, stop); });
    document.documentElement.appendChild(gate);
    document.documentElement.style.setProperty('overflow', 'hidden', 'important');
    guard = setInterval(function () {
      if (gate && !gate.isConnected) document.documentElement.appendChild(gate);
      silenceMedia();
    }, 400);
    Learn.mount(gateShadow, {
      mode: 'gate',
      siteName: SITE,
      onUnlock: async function (level) { await QG.unlock(level); evaluate(); },
      onOpen: function (page) { chrome.runtime.sendMessage({ type: 'open', page: page }); }
    });
  }

  function hideGate() {
    if (!gate) return;
    clearInterval(guard); guard = null;
    gate.remove(); gate = gateShadow = null;
    document.documentElement.style.removeProperty('overflow');
  }

  function showPill(until) {
    if (!pill) {
      pill = document.createElement('div');
      pill.setAttribute('style', 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647;');
      var sh = pill.attachShadow({ mode: 'open' });
      sh.innerHTML = '<style>div{font:600 12.5px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#0f1620;color:#e6edf3;border:1px solid #1f2b3a;border-radius:999px;padding:7px 12px;box-shadow:0 6px 20px rgba(0,0,0,.35);display:flex;gap:8px;align-items:center}i{width:8px;height:8px;border-radius:50%;background:#3ddc97}b{font-family:ui-monospace,Menlo,Consolas,monospace}div.low i{background:#ff6b6b}</style><div><i></i>SkillGate · ' + SITE + ' unlocked <b>0:00</b></div>';
      (document.body || document.documentElement).appendChild(pill);
    }
    var box = pill.shadowRoot.querySelector('div'), b = pill.shadowRoot.querySelector('b');
    clearInterval(pillTimer);
    function tick() {
      var s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      b.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
      box.classList.toggle('low', s <= 30);
      if (s <= 0) evaluate();
    }
    tick(); pillTimer = setInterval(tick, 1000);
  }

  function removePill() { clearInterval(pillTimer); pillTimer = null; if (pill) { pill.remove(); pill = null; } }

  async function evaluate() {
    var s = await QG.Store.get();
    unlockUntil = s.unlockUntil;
    clearTimeout(relock);
    if (Date.now() < unlockUntil) {
      hideGate(); showPill(unlockUntil);
      relock = setTimeout(evaluate, unlockUntil - Date.now() + 100);
    } else {
      showGate();
    }
  }

  // Unlocking in one tab unlocks all Instagram tabs.
  chrome.storage.onChanged.addListener(function (changes, area) {
    var c = changes[QG.Store.KEY];
    if (area !== 'local' || !c) return;
    var o = c.oldValue && c.oldValue.unlockUntil, n = c.newValue && c.newValue.unlockUntil;
    if (o !== n) evaluate();
  });
  // Background tabs throttle timers, so re-check when the tab comes back.
  document.addEventListener('visibilitychange', function () { if (!document.hidden) evaluate(); });
  setInterval(function () { if (!gate && Date.now() >= unlockUntil) evaluate(); }, 3000);

  showGate(); // cover immediately, then decide
  evaluate();
})();
