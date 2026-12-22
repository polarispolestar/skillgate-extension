/* SkillGate lesson UI: seven-scene lesson (teach.js) → timed quiz → solution → feedback.
   Falls back to the built-in quant bank (QuantGate.mount) when the AI tutor is not set up or fails. */
(function (global) {
  var QG = global.QuantGate, esc = QG.esc, fmtTime = QG.fmtTime;
  var SECRET_KEY = 'sg_secrets', MEMO_KEY = 'sg_memo';
  var TIME = { mcq: [0, 90, 90, 100, 120, 150], numeric: [0, 150, 150, 165, 180, 240], short: [0, 180, 180, 180, 240, 300] };
  var hasChrome = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage && chrome.storage;

  var CSS = '\
.spin{width:22px;height:22px;border:3px solid #1f2b3a;border-top-color:#3ddc97;border-radius:50%;animation:sp 0.9s linear infinite;display:inline-block;vertical-align:middle;margin-right:10px}\
@keyframes sp{to{transform:rotate(360deg)}}\
.loading{padding:30px 20px;color:#b6c3d4;font-size:15px}\
.muted{color:#8b9bb0;font-size:13px}\
.lad{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:14px 20px 0}.meta:has(+.lad) .chip.lv{display:none}.lad button{background:none;border:0;border-radius:0;padding:0 0 4px;color:#8b9bb0;font-size:12.5px;font-weight:600;text-align:left;overflow:hidden;text-overflow:ellipsis}\
.lad i{display:block;height:5px;border-radius:3px;background:#1f2b3a;margin-bottom:7px}.lad .on i{background:#2a6b8a}.lad .cur{color:#5fe7ff}.lad .cur i{background:#5fe7ff}.lad button:hover:not(:disabled){color:#e6edf3}.lad button:disabled{opacity:.55;cursor:default}\
@media (max-width:520px){.lad{padding:12px 14px 0}.lad{gap:4px}.lad button{font-size:9.5px;text-overflow:clip}}\
h2.ct{font-size:21px;margin:0 0 10px;color:#fff}\
.expl{font-size:15.5px;line-height:1.65;color:#dbe4ee;margin:0 0 14px;white-space:pre-wrap}\
ul.kp{margin:0 0 14px;padding-left:20px}ul.kp li{margin-bottom:6px;color:#d5dee8}\
.ex{padding:12px 14px;background:#121c27;border:1px solid #22324a;border-radius:10px;font-size:14.5px;color:#d5dee8;white-space:pre-wrap;margin-bottom:14px}\
.vis{margin:6px 0 16px;padding:14px;border:1px solid #1f2b3a;border-radius:12px;background:#0b1118}\
.vis .vt{font-weight:600;margin-bottom:10px;color:#e6edf3}.vis .vc{margin-top:10px;font-size:13px;color:#8b9bb0}\
.vbar{display:grid;grid-template-columns:minmax(80px,32%) 1fr 70px;gap:8px;align-items:center;font-size:13px;margin:5px 0}\
.vbar .t{height:14px;background:#1a2430;border-radius:4px;overflow:hidden}.vbar .t>div{height:100%;border-radius:4px;background:#3ddc97}\
.vbar .t>div.neg{background:#ff6b6b}\
.vpie{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.vpie .lg div{font-size:13px;margin:4px 0;display:flex;gap:8px;align-items:center}.vpie .lg i{width:10px;height:10px;border-radius:2px;display:inline-block}\
.vcmp{display:grid;grid-template-columns:minmax(80px,28%) 1fr 64px;gap:4px 8px;align-items:center;font-size:13px}.vcmp .t{height:10px;background:#1a2430;border-radius:3px;overflow:hidden}.vcmp .t>div{height:100%}\
.vcmp .k{grid-column:1/-1;display:flex;gap:14px;font-size:12px;color:#8b9bb0;margin-bottom:4px}.vcmp .k i{width:10px;height:10px;display:inline-block;border-radius:2px;margin-right:5px;vertical-align:-1px}\
.vbs{display:grid;grid-template-columns:1fr 1fr;gap:10px}.vbs .c{border:1px solid #1f2b3a;border-radius:10px;overflow:hidden}.vbs h5{margin:0;padding:7px 10px;font-size:12px;letter-spacing:.6px;text-transform:uppercase;background:#101a26;color:#8b9bb0}\
.vbs .i{display:flex;justify-content:space-between;padding:6px 10px;font-size:13px;border-top:1px solid #141d28}.vbs .i b{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:500}.vbs .sub{background:#0d1520;color:#8b9bb0}.vbs .tot{background:#0f2a1f;color:#7ff0bf}\
.chk{font-size:11.5px;padding:2px 8px;border-radius:999px;border:1px solid #1f5a40;color:#7ff0bf;margin-left:6px}.unv{border-color:#4a3d1c;color:#f5c451}.vbar .n{font-family:ui-monospace,Menlo,Consolas,monospace;text-align:right;color:#b6c3d4}\
.vflow{display:flex;flex-wrap:wrap;align-items:center;gap:8px}\
.vflow .b{padding:10px 12px;border-radius:10px;background:#13243a;border:1px solid #284a73;color:#dcebff;font-size:13.5px;max-width:220px}\
.vflow .a{color:#3ddc97;font-size:18px}\
.vtl{border-left:2px solid #284a73;margin-left:8px;padding-left:16px}\
.vtl div{position:relative;margin:0 0 10px;font-size:14px;color:#d5dee8}\
.vtl div:before{content:"";position:absolute;left:-22px;top:6px;width:10px;height:10px;border-radius:50%;background:#3ddc97}\
table.vtab{border-collapse:collapse;width:100%;font-size:13.5px}\
.vtab th,.vtab td{border:1px solid #22324a;padding:7px 9px;text-align:left;vertical-align:top}\
.vtab th{background:#13243a;color:#dcebff}\
.vfx div{font:15px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#f5e6b8;padding:4px 0}\
.opts{display:grid;gap:10px}\
.opt{display:flex;gap:12px;align-items:flex-start;text-align:left;width:100%;padding:12px 14px;font-weight:500;line-height:1.45}\
.opt b{color:#f5c451;min-width:18px}\
.opt.right{border-color:#1f5a40;background:#0f2a1f}.opt.wrong{border-color:#5a2228;background:#2a1214}\
textarea{width:100%;min-height:120px;font:15px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;padding:12px 14px;border-radius:10px;border:1px solid #2a3a4e;background:#0a1018;color:#e6edf3;outline:none;resize:vertical}\
textarea:focus{border-color:#3ddc97}\
.mist{font-size:14.5px;padding:12px 14px;background:#221a0e;border:1px solid #4a3d1c;border-radius:10px;color:#f2dfb0}\
.fb{margin-top:18px;padding:14px;border:1px dashed #2a3a4e;border-radius:12px}\
.fb .row1{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}\
.fb button{padding:7px 11px;font-size:13px}\
.fb button.on{border-color:#3ddc97;color:#7ff0bf;background:#0f2a1f}\
.fb input{width:100%;font-size:14px;padding:9px 12px}\
.grid2{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}\
details.again summary{cursor:pointer;color:#8fb8e8;font-size:13.5px;margin-top:12px}\
';

  function send(msg, timeoutMs) {
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve({ ok: false, error: 'The tutor took too long to answer. Check your connection and retry.' }); } }, timeoutMs || 100000);
      try {
        chrome.runtime.sendMessage(msg, function (r) {
          if (done) return; done = true; clearTimeout(t);
          if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
          else resolve(r || { ok: false, error: 'No response from the extension.' });
        });
      } catch (e) { done = true; clearTimeout(t); resolve({ ok: false, error: String(e) }); }
    });
  }

  async function context() {
    if (!hasChrome) return null;
    var state = await QG.Store.get();
    var r = await chrome.storage.local.get([SECRET_KEY, MEMO_KEY]);
    return { state: state, secrets: r[SECRET_KEY] || {}, memo: r[MEMO_KEY] || {} };
  }
  function aiUsable(ctx) {
    return ctx && ctx.state.profile && ctx.state.profile.goalType !== 'quant' && (ctx.secrets.apiKey || ctx.secrets.model === 'local') &&
      ctx.state.curriculum && ctx.state.curriculum.units && ctx.state.curriculum.units.length;
  }

  /* ---------------- visuals ---------------- */
  function num(v) { return Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 1000) / 1000); }
  function withUnit(x, u) { return /^[$£€₹¥]$/.test(u || '') ? (x < 0 ? '-' : '') + u + num(Math.abs(x)) : num(x) + (u === '%' ? '%' : u ? ' ' + u : ''); }
  function renderVisual(v) {
    if (!v || v.kind === 'none') return '';
    var body = '';
    if (v.kind === 'bar' && v.labels.length && v.values.length) {
      var n = Math.min(v.labels.length, v.values.length, 12), mx = 0;
      for (var i = 0; i < n; i++) mx = Math.max(mx, Math.abs(v.values[i]));
      for (i = 0; i < n; i++) {
        var w = mx ? Math.abs(v.values[i]) / mx * 100 : 0;
        body += '<div class="vbar"><span>' + esc(v.labels[i]) + '</span><div class="t"><div class="' + (v.values[i] < 0 ? 'neg' : '') + '" style="width:' + Math.max(w, 1) + '%"></div></div><span class="n">' + esc(withUnit(v.values[i], v.series_name)) + '</span></div>';
      }
    } else if (v.kind === 'line' && v.values.length > 1) {
      var vals = v.values.slice(0, 40), W = 600, H = 220, P = 34;
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals); if (lo === hi) { lo -= 1; hi += 1; }
      var pts = vals.map(function (y, k) { return [P + k * (W - 2 * P) / (vals.length - 1), H - P - (y - lo) / (hi - lo) * (H - 2 * P)]; });
      var step = Math.ceil(vals.length / 8), xl = '';
      pts.forEach(function (p, k) { if (k % step === 0 || k === vals.length - 1) xl += '<text x="' + p[0] + '" y="' + (H - 10) + '" font-size="11" fill="#8b9bb0" text-anchor="middle">' + esc(v.labels[k] != null ? v.labels[k] : k) + '</text>'; });
      body = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + esc(v.title) + '">' +
        '<line x1="' + P + '" y1="' + (H - P) + '" x2="' + (W - P) + '" y2="' + (H - P) + '" stroke="#2a3a4e"/>' +
        '<line x1="' + P + '" y1="' + P + '" x2="' + P + '" y2="' + (H - P) + '" stroke="#2a3a4e"/>' +
        '<text x="' + (P - 6) + '" y="' + (P + 4) + '" font-size="11" fill="#8b9bb0" text-anchor="end">' + esc(num(hi)) + '</text>' +
        '<text x="' + (P - 6) + '" y="' + (H - P) + '" font-size="11" fill="#8b9bb0" text-anchor="end">' + esc(num(lo)) + '</text>' +
        (lo < 0 && hi > 0 ? '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + (H - P - (0 - lo) / (hi - lo) * (H - 2 * P)) + '" y2="' + (H - P - (0 - lo) / (hi - lo) * (H - 2 * P)) + '" stroke="#5a6b80" stroke-dasharray="4 4"/><text x="' + (P - 6) + '" y="' + (H - P - (0 - lo) / (hi - lo) * (H - 2 * P) + 4) + '" font-size="11" fill="#8b9bb0" text-anchor="end">0</text>' : '') +
        '<polyline fill="none" stroke="#3ddc97" stroke-width="2.5" points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '"/>' +
        pts.map(function (p, k) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="#3ddc97"><title>' + esc((v.labels[k] || k) + ': ' + num(vals[k])) + '</title></circle>'; }).join('') + xl + '</svg>' +
        (v.series_name ? '<div class="muted">' + esc(v.series_name) + '</div>' : '');
    } else if (v.kind === 'pie' && v.labels.length && v.values.length) {
      var PAL = ['#3ddc97','#5aa9ff','#f5c451','#ff8f6b','#b48cff','#4fd1c5','#ff6b9a','#a3b1c2'], pn = Math.min(v.labels.length, v.values.length, 8), tot = 0, acc = 0, arcs = '', lg = '';
      for (var j = 0; j < pn; j++) tot += Math.max(0, v.values[j]);
      for (j = 0; j < pn && tot > 0; j++) {
        var val = Math.max(0, v.values[j]), a0 = acc / tot * 2 * Math.PI, a1 = (acc + val) / tot * 2 * Math.PI; acc += val;
        var x0 = 80 + 70 * Math.sin(a0), y0 = 80 - 70 * Math.cos(a0), x1 = 80 + 70 * Math.sin(a1), y1 = 80 - 70 * Math.cos(a1);
        arcs += val >= tot ? '<circle cx="80" cy="80" r="70" fill="' + PAL[j] + '"/>' :
          '<path d="M80,80 L' + x0 + ',' + y0 + ' A70,70 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ',1 ' + x1 + ',' + y1 + ' Z" fill="' + PAL[j] + '" stroke="#0b1118" stroke-width="2"/>';
        var pct = v.series_name === '%';
        lg += '<div><i style="background:' + PAL[j] + '"></i>' + esc(v.labels[j]) + ' · <b>' + esc(num(val)) + (pct ? '%' : v.series_name ? ' ' + esc(v.series_name) : '') + '</b>' + (pct ? '' : ' (' + Math.round(val / tot * 100) + '%)') + '</div>';
      }
      if (tot > 0) body = '<div class="vpie"><svg viewBox="0 0 160 160" width="160" height="160" role="img" aria-label="' + esc(v.title) + '">' + arcs + '<circle cx="80" cy="80" r="34" fill="#0b1118"/></svg><div class="lg">' + lg + '</div></div>';
    } else if (v.kind === 'compare' && v.labels.length && v.values.length) {
      var v2 = v.values2 || [], cn = Math.min(v.labels.length, v.values.length, 10), cm = 0;
      for (var q = 0; q < cn; q++) cm = Math.max(cm, Math.abs(v.values[q]), Math.abs(v2[q] || 0));
      body = '<div class="vcmp"><div class="k"><span><i style="background:#5aa9ff"></i>' + esc(v.series_name || 'Before') + '</span><span><i style="background:#3ddc97"></i>' + esc(v.series_name2 || 'After') + '</span></div>';
      for (q = 0; q < cn; q++) {
        var b1 = cm ? Math.abs(v.values[q]) / cm * 100 : 0, b2 = cm ? Math.abs(v2[q] || 0) / cm * 100 : 0;
        body += '<span>' + esc(v.labels[q]) + '</span><div class="t"><div style="width:' + Math.max(b1, 1) + '%;background:#5aa9ff"></div></div><span class="n">' + esc(num(v.values[q])) + '</span>' +
                '<span></span><div class="t"><div style="width:' + Math.max(b2, 1) + '%;background:#3ddc97"></div></div><span class="n">' + esc(v2[q] != null ? num(v2[q]) : '—') + '</span>';
      }
      body += '</div>';
    } else if (v.kind === 'balance' && v.rows.length) {
      var side = { Assets: [], Liabilities: [], Equity: [] }, sum = { Assets: 0, Liabilities: 0, Equity: 0 };
      v.rows.slice(0, 16).forEach(function (r) {
        var sd = /^liab/i.test(r[0]) ? 'Liabilities' : /^(equity|owner|share)/i.test(r[0]) ? 'Equity' : 'Assets', amt = parseFloat(String(r[2] || '').replace(/[^0-9.\-]/g, ''));
        side[sd].push([r[1], r[2]]); if (isFinite(amt)) sum[sd] += amt;
      });
      var it = function (rows) { return rows.map(function (r) { return '<div class="i"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join(''); };
      body = '<div class="vbs"><div class="c"><h5>Assets</h5>' + it(side.Assets) + '<div class="i tot"><span>Total assets</span><b>' + esc(num(sum.Assets)) + '</b></div></div>' +
        '<div class="c"><h5>Liabilities</h5>' + it(side.Liabilities) + '<div class="i sub"><span>Total liabilities</span><b>' + esc(num(sum.Liabilities)) + '</b></div><h5>Equity</h5>' + it(side.Equity) +
        '<div class="i tot"><span>Liabilities + equity</span><b>' + esc(num(sum.Liabilities + sum.Equity)) + '</b></div></div></div>';
    } else if (v.kind === 'flow' && v.steps.length) {
      body = '<div class="vflow">' + v.steps.slice(0, 8).map(function (s) { return '<span class="b">' + esc(s) + '</span>'; }).join('<span class="a">→</span>') + '</div>';
    } else if (v.kind === 'timeline' && v.steps.length) {
      body = '<div class="vtl">' + v.steps.slice(0, 10).map(function (s) { return '<div>' + esc(s) + '</div>'; }).join('') + '</div>';
    } else if (v.kind === 'table' && v.columns.length) {
      body = '<table class="vtab"><tr>' + v.columns.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' +
        v.rows.slice(0, 8).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    } else if (v.kind === 'formula' && v.steps.length) {
      body = '<div class="vfx">' + v.steps.slice(0, 10).map(function (s) { return '<div>' + esc(s) + '</div>'; }).join('') + '</div>';
    }
    if (!body) return '';
    return '<div class="vis">' + (v.title ? '<div class="vt">' + esc(v.title) + '</div>' : '') + body + (v.caption ? '<div class="vc">' + esc(v.caption) + '</div>' : '') + '</div>';
  }

  /* ---------------- recording ---------------- */
  function record(s, item, res) {
    var L = item.lesson, q = L.question, now = Date.now(), level = item.level, gain = 0;
    s.attempts.push({ id: item.id, topic: item.unitTitle, level: level, correct: res.correct, timedOut: !!res.timedOut, timeMs: res.timeMs,
                      hints: res.hints, at: now, ai: true, concept: L.concept_title, unitId: item.unitId });
    if (s.attempts.length > 2000) s.attempts = s.attempts.slice(-2000);
    var u = s.curriculum && (s.curriculum.units || []).find(function (x) { return x.id === item.unitId; });
    if (u) { u.attempts = (u.attempts || 0) + 1; u.correct = (u.correct || 0) + (res.correct ? 1 : 0); u.mastery = u.attempts === 1 ? (res.correct ? 1 : 0) : (u.mastery || 0) * 0.7 + (res.correct ? 0.3 : 0); }
    s.aiMistakes = s.aiMistakes || [];
    if (res.correct) {
      var limit = TIME[q.format][level] * 1000;
      gain = Math.max(2, level * 10 + (res.timeMs < limit * 0.33 ? level * 5 : 0) - res.hints * level * 3) + (item.review ? 5 : 0);
      s.xp += gain; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak);
      if (item.review) s.aiMistakes.forEach(function (m) { if (m.id === item.review) m.reviewed = true; });
    } else {
      s.streak = 0;
      s.aiMistakes.unshift({ id: item.id, concept: L.concept_title, mistake: q.common_mistake || 'answered incorrectly', unitId: item.unitId, at: now, reviewed: false });
      if (s.aiMistakes.length > 40) s.aiMistakes.length = 40;
      s.mistakeLog.unshift({ q: { id: item.id, topic: item.unitTitle, level: level, q: q.prompt + (q.format === 'mcq' ? '\n' + q.options.map(function (o, i) { return 'ABCDEF'[i] + ') ' + o; }).join('\n') : ''),
        display: q.answer_text, solution: q.solution, concept: L.concept_title + ': ' + L.key_points.join(' · '), generated: true },
        answer: res.answerText, timedOut: !!res.timedOut, hints: res.hints, timeMs: res.timeMs, at: now });
      if (s.mistakeLog.length > 200) s.mistakeLog.length = 200;
    }
    return gain;
  }

  /* ---------------- mount ---------------- */
  async function mount(root, opts) {
    var ctx = null;
    try { ctx = await context(); } catch (e) { ctx = null; }
    if (!aiUsable(ctx)) return QG.mount(root, opts);

    var mode = opts.mode || 'practice', site = opts.siteName || 'this site';
    root.innerHTML = '<style>' + QG.CSS + CSS + global.SGTeach.CSS + global.SGScenes.CSS + (global.SGGame ? global.SGGame.CSS : '') + '</style><div class="qg ' + (mode === 'gate' ? 'gate' : '') + '"><div class="card"></div><div class="note"></div></div>';
    var card = root.querySelector('.card'), note = root.querySelector('.note');
    var state, item, level, started, timerId = null, hintsUsed = 0, finished = false, picked = 0, floor = 1; // picked: a level the learner chose by hand

    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
    function header() {
      var rk = QG.rankOf(state.xp);
      return '<div class="top"><div class="brand"><i></i>SkillGate</div><div class="who"><span><b>' + esc(rk.title) + '</b></span><span>' + state.xp +
        ' XP</span><span>Streak <b>' + state.streak + '</b></span></div></div>';
    }
    function footer() {
      var left = mode === 'gate' ? 'Learn, then answer correctly to unlock ' + esc(site) + ' for ' + state.settings.unlockMinutes + ' min. Each unlock gets harder.' : 'Practice mode: answers count toward your progress.';
      return '<div class="foot"><span>' + left + '</span><span><a data-open="dashboard.html">Progress</a> · <a data-open="onboarding.html">Setup</a></span></div>';
    }
    function wire() {
      card.querySelectorAll('[data-open]').forEach(function (a) {
        a.addEventListener('click', function () { var p = a.getAttribute('data-open'); if (opts.onOpen) opts.onOpen(p); else send({ type: 'open', page: p }); });
      });
    }
    function setNote() {
      var p = state.profile, units = state.curriculum.units, idx = units.findIndex(function (u) { return item && u.id === item.unitId; });
      note.innerHTML = '<b>Your course · ' + esc(p.goal) + '</b>' + (item ? 'Unit ' + (idx + 1) + ' of ' + units.length + ': ' + esc(item.unitTitle) : esc(state.curriculum.title)) +
        (ctx.memo.memo ? '<div class="muted" style="margin-top:6px">Tutor is adapting to you: ' + esc(ctx.memo.memo) + '</div>' : '');
    }
    function computeLevel() {
      var base = QG.gateLevel(state) + (ctx.memo.bias || 0) + ((state.prefs && state.prefs.bias) || 0);
      return Math.max(1, Math.min(5, Math.round(base)));
    }

    function offline() { stopTimer(); item = null; QG.mount(root, opts); }

    // Five named steps, beginner to professional. The lock screen only lets you go up.
    function ladderHTML() {
      return '<div class="lad" role="group" aria-label="Question level">' + [1, 2, 3, 4, 5].map(function (n) {
        var off = mode === 'gate' && n < floor;
        return '<button type="button" data-lv="' + n + '" class="' + (n === level ? 'cur' : n < level ? 'on' : '') + '"' + (n === level ? ' aria-current="true"' : '') + (off ? ' disabled title="The lock screen only lets you go up. Lower it on the Progress page."' : '') + '><i></i>' + QG.LEVEL_NAME[n] + '</button>'; }).join('') + '</div>';
    }
    function wireLadder() {
      card.querySelectorAll('[data-lv]').forEach(function (b) {
        b.addEventListener('click', function () {
          var n = +b.getAttribute('data-lv'), L = item.lesson; if (n === level) return;
          picked = n;
          if (!L.byLevel) return load(); // an AI lesson is written for one level, so get another
          level = item.level = n; L.question = L.byLevel[n - 1]; L.difficulty = n;
          var box = card.querySelector('.lad'); box.insertAdjacentHTML('afterend', ladderHTML()); box.remove(); card.querySelector('.chip.lv').textContent = QG.LEVEL_NAME[n]; wireLadder();
          var f = card.querySelector('[data-lv="' + n + '"]'); if (f) f.focus();
        });
      });
    }

    async function load() {
      stopTimer();
      state = await QG.Store.get();
      ctx = await context();
      floor = computeLevel(); level = Math.max(picked, mode === 'gate' ? floor : 0) || floor; item = null; setNote();
      card.innerHTML = header() + '<div class="loading"><span class="spin"></span>Your AI tutor is preparing ' + (/^[AEIOU]/.test(QG.LEVEL_NAME[level]) ? 'an ' : 'a ') + QG.LEVEL_NAME[level] + ' lesson for <b>' + esc(state.profile.goal) +
        '</b>…<div class="muted" style="margin-top:10px">Usually ready instantly; a fresh one takes a few seconds to start.</div><div class="slow"></div></div>' + footer();
      wire();
      var slowT = setTimeout(function () {
        var el = card.querySelector('.slow');
        if (el) { el.innerHTML = '<div class="grid2"><button data-x="off">Answer an offline quant question instead</button></div>'; el.querySelector('[data-x]').addEventListener('click', offline); }
      }, 12000);
      var r = await send({ type: 'lesson', level: level });
      clearTimeout(slowT);
      if (!r.ok) return showError(r.error);
      if (r.data.bank) return offline(); // no checked lesson is ready yet
      item = r.data; level = item.level; setNote(); learn();
      if (item.lesson.pendingCheck) checkWhileReading(item);
    }

    // This lesson was shown before its answer was double-checked. Check it while the learner reads.
    async function checkWhileReading(it) {
      var L = it.lesson, r = await send({ type: 'verify', question: L.question, level: it.level });
      delete L.pendingCheck;
      if (r.ok && r.data.ok) L.verified = true; else L.unverified = true;
      var m = item === it && L.verified && card.querySelector('.meta');
      if (m && !m.querySelector('.chk')) m.insertAdjacentHTML('beforeend', '<span class="chk">✓ double-checked</span>');
      if (item === it && it.wantsQuiz) quiz();
    }

    function showError(msg) {
      card.innerHTML = header() + '<div class="body"><div class="res bad"><span>The tutor could not write a lesson</span></div><p class="sol">' + esc(msg) +
        '</p><div class="actions"><button class="primary" data-x="retry">Retry</button><button data-x="off">Answer an offline question</button><button data-x="setup">Open setup</button></div></div>' + footer();
      wire();
      card.querySelector('[data-x="retry"]').addEventListener('click', load);
      card.querySelector('[data-x="off"]').addEventListener('click', offline);
      card.querySelector('[data-x="setup"]').addEventListener('click', function () { if (opts.onOpen) opts.onOpen('onboarding.html'); else send({ type: 'open', page: 'onboarding.html' }); });
    }

    function meta(extra) {
      return '<div class="meta"><span class="chip lv">' + QG.LEVEL_NAME[level] + '</span><span class="chip">' + esc(item.unitTitle) + '</span>' +
        (item.review ? '<span class="chip rv">Review: you missed this before</span>' : '') +
        (item.lesson.core ? '<span class="chk" title="Written in full and checked, not made up on the spot">✓ core lesson</span>' : item.lesson.verified ? '<span class="chk" title="The tutor solved this question a second time and got the same answer">✓ double-checked</span>' : '') + (extra || '') + '</div>';
    }

    // The lesson itself: seven scenes told by teach.js.
    function learn() {
      var it = item;
      card.innerHTML = header() + meta() + ladderHTML() + '<div class="body"></div>' + footer();
      wire(); wireLadder();
      var player = global.SGTeach.play({ el: card.querySelector('.body'), lesson: it.lesson, send: send, renderVisual: renderVisual, onQuiz: quiz, onRetry: function () { finishWriting(it, player); } });
      if (it.lesson.partial) finishWriting(it, player);
    }
    // Only the opening was ready: fetch the remaining scenes and the question while the learner reads it.
    async function finishWriting(it, player) {
      var r = await send({ type: 'finish', opening: it.lesson, unitTitle: it.unitTitle, level: it.level, format: it.format }, 180000);
      if (item !== it) return;
      if (!r.ok) return player.fail(r.error);
      it.lesson = r.data; player.update(it.lesson);
      if (it.lesson.pendingCheck) checkWhileReading(it);
    }

    // Never ask a question whose answer has not been confirmed.
    function hold(title, body, buttons) {
      card.innerHTML = header() + meta() + '<div class="body"><h3>' + title + '</h3><p class="sol">' + body + '</p><div class="actions">' + buttons + '<button data-x="off">Answer a built-in question</button></div></div>' + footer();
      wire();
      card.querySelector('[data-x="off"]').addEventListener('click', offline);
      var n = card.querySelector('[data-x="next"]'); if (n) n.addEventListener('click', load);
    }
    function quiz() {
      if (item.lesson.pendingCheck) { item.wantsQuiz = true; return hold('<span class="spin"></span>Double-checking your question', 'The tutor is solving it a second time to make sure the answer is right.', ''); }
      if (item.lesson.unverified) return hold('That question was thrown away', 'The tutor could not confirm its own answer, so it will not count against you. Treat the lesson with care too.', '<button class="primary" data-x="next">Next lesson</button>');
      var G = global.SGGame;
      item.boss = !!(G && G.bossNext(state)); // every 5th question: less time, 2x XP
      var q = item.lesson.question, limit = TIME[q.format][level] * 1000 * (item.boss ? 0.75 : 1);
      card.classList.toggle('bosswrap', item.boss);
      hintsUsed = 0; finished = false; started = Date.now();
      var input;
      if (q.format === 'mcq') input = '<div class="opts">' + q.options.map(function (o, i) { return '<button class="opt" data-o="' + i + '"><b>' + 'ABCDEF'[i] + '</b><span>' + esc(o) + '</span></button>'; }).join('') + '</div>';
      else if (q.format === 'numeric') input = '<form autocomplete="off"><input placeholder="Your answer (number, fraction or %)" spellcheck="false"><button class="primary" type="submit">Submit</button></form>';
      else input = '<form autocomplete="off" style="display:block"><textarea placeholder="Write your answer as you would in the exam or interview"></textarea><div class="actions" style="margin-top:10px"><button class="primary" type="submit">Submit for grading</button></div></form>';
      card.innerHTML = header() + meta('<span class="timer">' + fmtTime(limit) + '</span>') + '<div class="bar"><div></div></div>' +
        '<div class="body">' + (G ? G.chipsHTML(state, item.boss) : '') + '<p class="qtext" style="white-space:pre-wrap">' + esc(q.prompt) + '</p>' + input + '<div class="err"></div>' +
        '<div class="hints"><button type="button" data-h="0">Hint 1</button><button type="button" data-h="1" disabled>Hint 2</button></div><div class="hintbox"></div>' +
        '<details class="again"><summary>Look at the lesson again (the clock keeps running)</summary><div style="margin-top:8px">' + global.SGTeach.summaryHTML(item.lesson, renderVisual) + '</div></details></div>' + footer();
      wire();
      var err = card.querySelector('.err');
      if (q.format === 'mcq') {
        card.querySelectorAll('[data-o]').forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-o'); finish(i === q.correct_option, q.options[i], false, null, i); }); });
      } else {
        var f = card.querySelector('form'), field = f.querySelector('input,textarea'); setTimeout(function () { field.focus(); }, 30);
        f.addEventListener('submit', async function (e) {
          e.preventDefault();
          var txt = field.value.trim();
          if (!txt) { err.textContent = 'Type an answer first.'; return; }
          if (q.format === 'numeric') {
            var c = QG.parseAnswer(txt);
            if (!c) { err.textContent = 'Could not read that number. Try 12.5, 3/8 or 20%.'; return; }
            var tol = q.numeric_tolerance > 0 ? q.numeric_tolerance : Math.max(Math.abs(q.numeric_answer) * 0.005, 1e-9);
            finish(c.some(function (v) { return Math.abs(v - q.numeric_answer) <= tol; }), txt, false);
          } else {
            stopTimer(); f.querySelector('button').disabled = true; err.innerHTML = '<span class="spin"></span>Your tutor is grading your answer…';
            var g = await send({ type: 'grade', question: q, answer: txt }, 60000);
            if (g.ok) finish(!!g.data.correct, txt, false, g.data.feedback);
            else selfGrade(txt, g.error);
          }
        });
      }
      card.querySelectorAll('[data-h]').forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-h'); if (i !== hintsUsed) return;
          hintsUsed++; b.disabled = true;
          var nb = card.querySelector('[data-h="' + (i + 1) + '"]'); if (nb) nb.disabled = false;
          card.querySelector('.hintbox').insertAdjacentHTML('beforeend', '<div class="hint"><b>Hint ' + (i + 1) + ':</b> ' + esc(q.hints[i]) + '</div>');
        });
      });
      var timerEl = card.querySelector('.timer'), barEl = card.querySelector('.bar'), fill = barEl.firstChild;
      timerId = setInterval(function () {
        var left = limit - (Date.now() - started);
        timerEl.textContent = fmtTime(left); fill.style.width = Math.max(0, left / limit * 100) + '%';
        var warn = left < 15000; timerEl.classList.toggle('warn', warn); barEl.classList.toggle('warn', warn);
        if (left <= 0) finish(false, '', true);
      }, 200);
    }

    function selfGrade(txt, why) {
      var q = item.lesson.question;
      card.querySelector('.body').innerHTML = '<p class="muted">Automatic grading failed (' + esc(why) + '). Compare honestly with the model answer:</p><h4>Model answer</h4><div class="lesson">' + esc(q.answer_text) +
        '</div><div class="actions"><button class="primary" data-g="1">My answer covered this</button><button data-g="0">I missed key points</button></div>';
      card.querySelectorAll('[data-g]').forEach(function (b) { b.addEventListener('click', function () { finish(b.getAttribute('data-g') === '1', txt, false, 'Self-graded.'); }); });
    }

    async function finish(correct, answerText, timedOut, aiFeedback, picked) {
      if (finished) return; finished = true; stopTimer();
      var q = item.lesson.question, L = item.lesson;
      var lim = TIME[q.format][level] * 1000 * (item.boss ? 0.75 : 1), timeMs = Math.min(Date.now() - started, lim), gain = 0, rew = null, G = global.SGGame;
      state = await QG.Store.update(function (s) {
        gain = record(s, item, { correct: correct, answerText: answerText, timedOut: timedOut, timeMs: timeMs, hints: hintsUsed });
        if (G) rew = G.apply(s, { correct: correct, hints: hintsUsed, fast: timeMs < lim * 0.33, boss: item.boss, review: !!item.review, level: level }, gain, QG.rankOf);
      });
      card.classList.remove('bosswrap');
      var banner = correct
        ? '<div class="res ok"><span>' + (item.boss ? 'Boss beaten' : 'Correct') + '</span><small>' + fmtTime(timeMs) + ' · ' + hintsUsed + ' hint' + (hintsUsed === 1 ? '' : 's') + ' · +' + (rew ? rew.total : gain) + ' XP</small></div>' + (G ? G.rewardHTML(rew) : '')
        : '<div class="res bad"><span>' + (timedOut ? 'Time is up' : 'Not quite') + '</span><small>Saved to your mistakes; your tutor will re-teach it later</small></div>';
      var opts2 = '';
      if (q.format === 'mcq') opts2 = '<div class="opts" style="margin-bottom:14px">' + q.options.map(function (o, i) {
        return '<div class="opt ' + (i === q.correct_option ? 'right' : i === picked ? 'wrong' : '') + '" style="border:1px solid #2a3a4e;border-radius:10px"><b>' + 'ABCDEF'[i] + '</b><span>' + esc(o) + '</span></div>'; }).join('') + '</div>';
      var btns = mode === 'gate' && correct
        ? '<button class="primary" data-x="unlock">Unlock ' + esc(site) + ' · ' + state.settings.unlockMinutes + ' min</button><button data-x="next">Another lesson</button>'
        : '<button class="primary" data-x="next">Next lesson</button><button data-x="off">Offline quant question</button>';
      card.innerHTML = header() + meta() + '<div class="body">' + banner + '<p class="qtext" style="font-size:16px;white-space:pre-wrap">' + esc(q.prompt) + '</p>' + opts2 +
        '<dl class="ans"><dt>Your answer</dt><dd>' + (timedOut ? '(no answer)' : esc(answerText)) + '</dd><dt>Correct answer</dt><dd>' + esc(q.answer_text) + '</dd></dl>' +
        (aiFeedback ? '<h4>Tutor feedback</h4><div class="lesson">' + esc(aiFeedback) + '</div>' : '') +
        '<h4>Solution</h4><div class="sol" style="white-space:pre-wrap">' + esc(q.solution) + '</div>' +
        (L.fixes && L.fixes.length ? '<div class="sc" style="margin-top:10px">' + global.SGTeach.fixesHTML(L) + '</div>' : '') +
        (correct ? '' : '<div class="actions" style="margin:10px 0 0"><button data-x="why">Explain it another way</button></div><div class="whybox"></div>') +
        (q.common_mistake ? '<h4>Common mistake</h4><div class="mist">' + esc(q.common_mistake) + '</div>' : '') +
        '<h4>Remember</h4><div class="lesson">' + esc(L.key_points.join(' · ')) + '</div>' +
        feedbackBox() + '<div class="actions">' + btns + '</div></div>' + footer();
      wire(); wireFeedback(correct);
      var wb = card.querySelector('[data-x="why"]');
      if (wb) wb.addEventListener('click', async function () {
        var box = card.querySelector('.whybox'); wb.disabled = true;
        box.innerHTML = '<div class="sc" style="margin-top:12px"><div class="again"><span class="spin"></span>Finding a simpler way to say it…</div></div>';
        var r = await send({ type: 'explain', concept: L.concept_title, part: 'Question: ' + q.prompt + '\nCorrect answer: ' + q.answer_text + '\nSolution: ' + q.solution, stuck: timedOut ? 'ran out of time' : answerText });
        box.querySelector('.again').innerHTML = global.SGTeach.againHTML(r); if (!r.ok) wb.disabled = false;
      });
      var nb = card.querySelector('[data-x="next"]'), ub = card.querySelector('[data-x="unlock"]'), ob = card.querySelector('[data-x="off"]');
      if (nb) nb.addEventListener('click', load);
      if (ob) ob.addEventListener('click', offline);
      if (ub) ub.addEventListener('click', function () { if (opts.onUnlock) opts.onUnlock(level); });
    }

    var TAGS = ['Too easy', 'Too hard', 'Not relevant to my goal', 'Great visual', 'Confusing', 'More examples please', 'Possible error in lesson'];
    function feedbackBox() {
      return '<div class="fb"><div class="muted" style="margin-bottom:8px">Rate this lesson. Your tutor learns from your ratings and adapts future lessons.</div>' +
        '<div class="row1"><button data-r="up">👍 Helpful</button><button data-r="down">👎 Not helpful</button>' +
        TAGS.map(function (t) { return '<button data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
        '<input placeholder="Optional: tell your tutor what to change" maxlength="300"><div class="actions" style="margin-top:10px"><button data-x="sendfb">Send feedback</button><span class="muted fbok"></span></div></div>';
    }
    function wireFeedback(correct) {
      var rating = null, tags = [];
      card.querySelectorAll('[data-r]').forEach(function (b) {
        b.addEventListener('click', function () { rating = b.getAttribute('data-r'); card.querySelectorAll('[data-r]').forEach(function (x) { x.classList.toggle('on', x === b); }); });
      });
      card.querySelectorAll('[data-t]').forEach(function (b) {
        b.addEventListener('click', function () { var t = b.getAttribute('data-t'), i = tags.indexOf(t); if (i > -1) tags.splice(i, 1); else tags.push(t); b.classList.toggle('on', i < 0); });
      });
      card.querySelector('[data-x="sendfb"]').addEventListener('click', async function () {
        var comment = card.querySelector('.fb input').value.trim();
        if (!rating && !tags.length && !comment) { card.querySelector('.fbok').textContent = 'Pick a rating or a tag first.'; return; }
        await QG.Store.update(function (s) {
          s.feedback = s.feedback || { log: [] };
          s.feedback.log.push({ id: item.id, unit: item.unitTitle, concept: item.lesson.concept_title, format: item.lesson.question.format, visual: item.lesson.visual.kind,
                                level: level, correct: correct, rating: rating, tags: tags, comment: comment, at: Date.now() });
          if (s.feedback.log.length > 300) s.feedback.log = s.feedback.log.slice(-300);
          var recent = s.feedback.log.slice(-6), score = 0;
          recent.forEach(function (f) { if (f.tags.indexOf('Too easy') > -1) score++; if (f.tags.indexOf('Too hard') > -1) score--; });
          s.prefs = s.prefs || {}; s.prefs.bias = score >= 2 ? 1 : score <= -2 ? -1 : 0;
        });
        send({ type: 'feedback' });
        this.disabled = true; card.querySelector('.fbok').textContent = 'Thanks, your tutor will adapt.';
      });
    }

    load();
    return { next: load, destroy: function () { stopTimer(); root.innerHTML = ''; } };
  }

  global.SkillGate = { mount: mount, renderVisual: renderVisual, send: send };
})(typeof window !== 'undefined' ? window : globalThis);
