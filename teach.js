/* SkillGate lesson player. Tells a lesson as seven short scenes, one per teaching method:
   1 inquiry, 2 analogy, 3 visualisation, 4 scaffolding, 5 worked example, 6 Socratic check, 7 recall.
   Used by learn.js on the lock screen, the Practice page and the website. */
(function (global) {
  var SCENES = [
    { id: 'hook', name: 'The puzzle', how: 'Inquiry' },
    { id: 'analogy', name: 'Picture this', how: 'Analogy' },
    { id: 'see', name: 'See it', how: 'Visualise' },
    { id: 'build', name: 'Build it', how: 'Step by step' },
    { id: 'example', name: 'Watch me', how: 'Worked example' },
    { id: 'check', name: 'Your turn', how: 'Check' },
    { id: 'recap', name: 'Say it back', how: 'Recall' }
  ];
  var FIRST_CLOSING = 3; // scenes from here on may still be being written
  var COLORS = ['#5aa9ff', '#f5c451', '#3ddc97', '#ff8f6b', '#b48cff', '#ff6b9a'];

  var SC = global.SGScenes;
  // "9 * 5 = 45." becomes a question: the learner picks the result before seeing it.
  function askOf(text) {
    var m = /^([\s\S]*[\d)%]\s*=\s*)([$£€₹¥]?)(-?\d[\d,]*(?:\.\d+)?)(%?)(?![\d,.]*\d)([\s\S]*)$/.exec(String(text || ''));
    if (!m || /=/.test(m[5])) return null;
    var v = parseFloat(m[3].replace(/,/g, '')), dec = (m[3].split('.')[1] || '').length, unit = Math.pow(10, -dec), sum = 0, opts = [m[3]];
    if (!isFinite(v)) return null;
    var show = function (x) { return x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: /,/.test(m[3]) }); };
    [v * 1.25, v * 0.8, v * 2, v + 2 * unit, v + 3 * unit, v + 5 * unit].forEach(function (x) { var t = show(Math.round(x / unit) * unit); if (opts.length < 3 && opts.indexOf(t) < 0) opts.push(t); });
    for (var i = 0; i < m[0].length; i++) sum += m[0].charCodeAt(i);
    opts.push.apply(opts, opts.splice(0, sum % 3)); // the right answer moves around, but stays put for the same step
    return { pre: m[1], post: m[5], right: m[3], opts: opts.map(function (o) { return { v: o, t: m[2] + o + m[4] }; }), full: m[2] + m[3] + m[4] };
  }
  // "A = B" links become pairs to match. Returns null unless every link has that shape.
  function pairsOf(links) {
    var p = (links || []).map(function (x) { var i = String(x).indexOf(' = '); return i > 0 && [x.slice(0, i), x.slice(i + 3)]; });
    return p.length > 1 && p.length < 6 && p.every(Boolean) ? p : null;
  }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(v) { var a = Math.abs(v); return a >= 1000 ? Math.round(v).toLocaleString('en-US') : a >= 100 ? String(Math.round(v * 10) / 10) : a >= 1 || a === 0 ? String(Math.round(v * 100) / 100) : String(+v.toPrecision(3)); }

  /* ---------------- maths ---------------- */
  // Plain-text maths to readable HTML. Each symbol keeps the same colour everywhere in the lesson.
  function mathHTML(src, colorOf) {
    var out = '', re = /\^\(([^()]*)\)|\^(-?[A-Za-z0-9.]+)|_([A-Za-z0-9]+)|\bsqrt\b|[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)?|\*|[\s\S]/g, m;
    while ((m = re.exec(String(src || '')))) {
      var t = m[0];
      if (t[0] === '^' && t.length > 1) out += '<sup>' + mathHTML(m[1] != null ? m[1] : m[2], colorOf) + '</sup>';
      else if (t === 'sqrt') out += '√';
      else if (t === '*') out += '×';
      else if (/^[A-Za-z]/.test(t)) {
        var c = colorOf && colorOf[t], p = t.split('_');
        out += (c ? '<b style="color:' + c + '">' : '') + esc(p[0]) + (p[1] ? '<sub>' + esc(p[1]) + '</sub>' : '') + (c ? '</b>' : '');
      } else out += esc(t);
    }
    return out;
  }

  // A small, safe formula reader (no eval): numbers, names, + - * / ^ ( ) and a few functions.
  var FN = { sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, log: Math.log, abs: Math.abs, min: Math.min, max: Math.max };
  function compile(src) {
    var s = String(src), toks = s.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[A-Za-z_][A-Za-z0-9_]*|[-+*\/^(),]|\S/gi) || [], i = 0;
    function eat(t) { if (toks[i] === t) { i++; return true; } return false; }
    function need(t) { if (!eat(t)) throw new Error('Expected ' + t); }
    function sum() { var a = product(); for (;;) { if (eat('+')) a = bin(a, product(), function (x, y) { return x + y; }); else if (eat('-')) a = bin(a, product(), function (x, y) { return x - y; }); else return a; } }
    function product() { var a = unary(); for (;;) { if (eat('*')) a = bin(a, unary(), function (x, y) { return x * y; }); else if (eat('/')) a = bin(a, unary(), function (x, y) { return x / y; }); else return a; } }
    function unary() { if (eat('-')) { var a = unary(); return function (v) { return -a(v); }; } eat('+'); return power(); }
    function power() { var a = atom(); return eat('^') ? bin(a, unary(), Math.pow) : a; }
    function bin(a, b, f) { return function (v) { return f(a(v), b(v)); }; }
    function atom() {
      var t = toks[i++];
      if (t == null) throw new Error('Unexpected end');
      if (t === '(') { var e = sum(); need(')'); return e; }
      if (/^[\d.]/.test(t)) { var n = parseFloat(t); return function () { return n; }; }
      if (!/^[A-Za-z_]/.test(t)) throw new Error('Unexpected ' + t);
      if (Object.prototype.hasOwnProperty.call(FN, t) && toks[i] === '(') {
        i++; var args = [sum()]; while (eat(',')) args.push(sum()); need(')');
        return function (v) { return FN[t].apply(null, args.map(function (a) { return a(v); })); };
      }
      return function (v) { if (Object.prototype.hasOwnProperty.call(v, t)) return v[t]; if (t === 'pi') return Math.PI; if (t === 'e') return Math.E; throw new Error('Unknown ' + t); };
    }
    var f = sum(); if (i < toks.length) throw new Error('Unexpected ' + toks[i]);
    return f;
  }

  /* Recalculates every plain sum written in a lesson ("100 * 1.1 = 110") and returns the wrong ones.
     Only judges sums it can read with certainty: numbers and operators, no letters or units. */
  function wrongSums(lesson) {
    var out = [], q = lesson.question || {}, e = lesson.example || {}, texts = [lesson.payoff, e.setup, e.answer, q.solution, (lesson.check || {}).why]
      .concat((lesson.build || []).reduce(function (a, b) { return a.concat([b.say, b.math]); }, []), e.steps || []);
    texts.forEach(function (t) {
      var parts = String(t || '').replace(/[×·]|(?<=\d\s*)x(?=\s*[$£€₹¥]?\d)/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/≈/g, '=').split('=');
      for (var i = 0; i + 1 < parts.length; i++) {
        var L = /(^|[^\d\s$£€₹¥.,()+\-*\/^%])([\d\s$£€₹¥.,()+\-*\/^%]+)$/.exec(parts[i]), R = /^\s*(-?)\s*[$£€₹¥]?\s*(-?\d[\d,]*(?:\.\d+)?)(\s*%)?(?!\d|[.,]\d|\s*%|\s*[*\/^+(]|\s*-\s*\d|\s*(?:k|m|bn|thousand|million|billion|hundred|lakh|crore)\b)/i.exec(parts[i + 1]);
        if (!L || !R) continue;
        var raw = L[2].split(/[.,]\s+/).pop().trim(), x = raw.replace(/[$£€₹¥\s]/g, '').replace(/,(?=\d{3})/g, '').replace(/^[.,]+/, '');
        if (/[A-Za-z_]/.test(L[1]) && !/^\s/.test(L[2])) continue;             // touches a letter: a variable or a function
        if (!/^[-(]?\(*\d/.test(x) || !/\d\)*[-+*\/^]\(*-?\d/.test(x) || /\d\s+\d/.test(raw)) continue; // not a sum
        if (/%/.test(x) && /[+-]/.test(x)) continue;                          // "100 + 10%" is ambiguous
        var said = parseFloat((R[1] + R[2]).replace(/,/g, '')), real;
        try { real = compile(x.replace(/(\d+\.?\d*)%/g, '($1/100)'))({}); } catch (err) { continue; }
        if (!isFinite(real)) continue;
        var dec = (R[2].split('.')[1] || '').length, tol = Math.max(Math.abs(real) * 0.006, 0.51 * Math.pow(10, -dec));
        var ok = function (v) { return Math.abs(v - said) <= tol; };
        if (ok(real) || (R[3] && Math.abs(real * 100 - said) <= Math.max(Math.abs(real) * 0.6, 0.51 * Math.pow(10, -dec)))) continue;
        if (!out.some(function (o) { return o.sum === raw; })) out.push({ sum: raw, said: (R[1] + R[2]) + (R[3] ? '%' : ''), real: fmt(R[3] ? real * 100 : real) + (R[3] ? '%' : '') });
      }
    });
    return out;
  }
  function fixesHTML(L) {
    return L.fixes && L.fixes.length ? '<div class="look">🧮 <b>Sum check:</b> the tutor made a slip here. ' + L.fixes.map(function (x) { return esc(x.sum) + ' is <b>' + esc(x.real) + '</b>, not ' + esc(x.said) + '.'; }).join(' ') + '</div>' : '';
  }

  // Returns a working graph, or null if the tutor's formula or ranges don't hold up.
  function graphOf(x) {
    try {
      if (!x || !x.formula || !x.x || !x.x.symbol || !(x.x.max > x.x.min)) return null;
      var lhs = /^\s*([A-Za-z_]\w*)\s*=(?!=)/.exec(x.formula), rhs = x.formula.replace(/^\s*[A-Za-z_]\w*\s*=(?!=)/, ''), f = compile(rhs);
      var used = rhs.match(/[A-Za-z_]\w*/g) || [];
      var sl = (x.sliders || []).filter(function (s) { return s && s.symbol && s.max > s.min && used.indexOf(s.symbol) > -1; }).slice(0, 4);
      // The tutor sometimes puts the result on the x axis. Use the first real input there instead.
      if (used.indexOf(x.x.symbol) < 0) { if (sl.length < 2) return null; x = Object.assign({}, x, { x: sl.shift(), y_label: x.y_label && !lhs ? x.y_label : x.x.label || x.y_label }); }
      sl = sl.slice(0, 3);
      var names = [x.x.symbol];
      if (!sl.length) return null;
      var vals = {};
      sl.forEach(function (s) { if (names.indexOf(s.symbol) > -1) throw new Error('Repeated symbol'); names.push(s.symbol); vals[s.symbol] = Math.min(s.max, Math.max(s.min, isFinite(s.value) ? s.value : (s.min + s.max) / 2)); });
      var curve = function (v) {
        var pts = [];
        for (var k = 0; k <= 60; k++) { var o = Object.assign({}, v); o[x.x.symbol] = x.x.min + (x.x.max - x.x.min) * k / 60; pts.push([o[x.x.symbol], f(o)]); }
        return pts;
      };
      var base = curve(vals), good = base.filter(function (p) { return isFinite(p[1]); });
      if (good.length < 40 || good.every(function (p) { return p[1] === good[0][1]; })) return null;
      // every slider must change something, otherwise the graph teaches nothing
      sl = sl.filter(function (s) { var a = Object.assign({}, vals), b = Object.assign({}, vals); a[s.symbol] = s.min; b[s.symbol] = s.max; var A = curve(a), B = curve(b); return A.some(function (p, k) { return p[1] !== B[k][1]; }); });
      return sl.length ? { f: f, curve: curve, base: base, vals: vals, sliders: sl, x: x.x, y: x.y_label || '', tryThis: x.try_this || '', formula: x.formula } : null;
    } catch (e) { return null; }
  }
  function niceStep(range) { var raw = range / 100, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p; return +((n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p).toPrecision(3); }
  function drawGraph(g, at) {
    var W = 600, H = 250, L = 56, R = 16, T = 16, B = 34, cur = g.curve(g.vals), ok = function (p) { return isFinite(p[1]); };
    var ys = g.base.concat(cur).filter(ok).map(function (p) { return p[1]; }), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    if (lo > 0 && lo < hi * 0.5) lo = 0; if (hi === lo) { hi += 1; lo -= 1; }
    var X = function (v) { return L + (v - g.x.min) / (g.x.max - g.x.min) * (W - L - R); }, Y = function (v) { return H - B - (v - lo) / (hi - lo) * (H - T - B); };
    var path = function (pts) { var d = '', pen = false; pts.forEach(function (p) { if (!ok(p)) { pen = false; return; } d += (pen ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); pen = true; }); return d; };
    var o = Object.assign({}, g.vals); o[g.x.symbol] = at; var y = g.f(o), grid = '';
    for (var i = 0; i <= 4; i++) {
      var gy = lo + (hi - lo) * i / 4, gx = g.x.min + (g.x.max - g.x.min) * i / 4;
      grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(gy) + '" y2="' + Y(gy) + '" stroke="#1a2634"/><text x="' + (L - 8) + '" y="' + (Y(gy) + 4) + '" text-anchor="end">' + fmt(gy) + '</text><text x="' + X(gx) + '" y="' + (H - 12) + '" text-anchor="middle">' + fmt(gx) + '</text>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" font-size="11.5" fill="#8b9bb0" role="img" aria-label="' + esc(g.y + ' against ' + g.x.label) + '">' + grid +
      '<path d="' + path(g.base) + '" fill="none" stroke="#5a6b80" stroke-width="2" stroke-dasharray="5 5"/><path d="' + path(cur) + '" fill="none" stroke="#3ddc97" stroke-width="3"/>' +
      (isFinite(y) ? '<line x1="' + X(at) + '" x2="' + X(at) + '" y1="' + Y(y) + '" y2="' + (H - B) + '" stroke="#f5c451" stroke-dasharray="3 3"/><circle cx="' + X(at) + '" cy="' + Y(y) + '" r="6" fill="#f5c451"/>' : '') + '</svg>' +
      '<div class="read">When ' + esc(g.x.label || g.x.symbol) + ' is <b>' + fmt(at) + '</b>, ' + esc(g.y || 'the result') + ' is <b>' + (isFinite(y) ? fmt(y) : 'undefined') + '</b></div>';
  }

  /* ---------------- styles ---------------- */
  var CSS = '\
.tnav{display:flex;gap:5px;margin:0 0 16px}\
.tnav button{flex:1;padding:0;height:6px;border:0;border-radius:3px;background:#1f2b3a}.tnav button.on{background:#3ddc97}.tnav button.cur{background:#f5c451}\
.tnav button:hover:not(:disabled){background:#5a6b80}.tnav button:disabled{opacity:1}\
.sc{animation:tin .35s ease both}\
.sc .k{font-size:12px;letter-spacing:.8px;text-transform:uppercase;color:#8b9bb0;margin-bottom:6px}.sc .k b{color:#f5c451}\
.sc p{margin:0 0 14px;font-size:17px;line-height:1.65;color:#e3eaf2;white-space:pre-wrap}\
.sc p.big{font-size:21px;line-height:1.45;color:#fff;font-weight:600}\
.sc p.soft{font-size:15px;color:#b6c3d4}\
.sc .links{display:grid;gap:8px;margin:0 0 14px}.sc .links div{padding:10px 14px;border-left:3px solid #5aa9ff;background:#101d2b;border-radius:6px;font-size:15.5px;color:#dcebff;animation:tin .4s ease both}\
.sc .look{padding:12px 14px;border-left:3px solid #f5c451;background:#1a1810;border-radius:6px;color:#f0e3bb;font-size:15.5px;line-height:1.55;margin:0 0 14px}\
.sc .st{display:grid;grid-template-columns:28px 1fr;gap:12px;margin:0 0 14px;animation:tin .35s ease both}\
.sc .st>i{width:26px;height:26px;border-radius:50%;background:#13243a;border:1px solid #284a73;color:#dcebff;font:600 13px/24px sans-serif;text-align:center}\
.sc .st span{font-size:16.5px;line-height:1.55;color:#e3eaf2}\
.sc .m{margin-top:8px;padding:10px 14px;background:#0b1118;border:1px solid #1f2b3a;border-radius:10px;font:19px/1.5 Cambria,"Times New Roman",serif;color:#f2f6fa;overflow-x:auto}\
.sc .terms{display:flex;flex-wrap:wrap;gap:6px 16px;margin:0 0 16px;font-size:14px;color:#b6c3d4}\
.sc .opts{display:grid;gap:10px;margin-bottom:14px}\
.sc .say{padding:12px 14px;border-radius:10px;margin:0 0 14px;font-size:15.5px;line-height:1.55}.sc .say.y{background:#0f2a1f;border:1px solid #1f5a40;color:#b9f5d9}.sc .say.n{background:#1d1a2e;border:1px solid #453c78;color:#ddd6ff}\
.sc .trap{display:grid;gap:8px;padding:14px;border:1px solid #4a3d1c;background:#1f190e;border-radius:12px;margin:0 0 14px;font-size:15.5px;color:#f2dfb0}.sc .trap b{color:#f5c451}\
.sc .gx{padding:14px;border:1px solid #1f2b3a;border-radius:12px;background:#0b1118;margin:0 0 14px}\
.sc .gx .sl{display:grid;grid-template-columns:minmax(110px,38%) 1fr 74px;gap:10px;align-items:center;font-size:14px;color:#d5dee8;margin-top:10px}.sc .gx .sl b{text-align:right;font-family:ui-monospace,Menlo,Consolas,monospace}\
.sc .gx input[type=range]{width:100%;padding:0;margin:0;border:0;background:none;box-shadow:none;accent-color:#3ddc97}\
.sc .gx .read{font-size:15px;color:#e3eaf2;margin-top:6px}.sc .gx .read b{color:#f5c451}\
.sc .mt{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 14px}.sc .mt>div{display:grid;gap:10px;align-content:start}.sc .mt button{text-align:left;font-size:15px;font-weight:500;line-height:1.4;padding:12px 14px;border-radius:12px;border:1px solid #2c3866;background:#0e1430;color:#dfe5fb;opacity:1}\
.sc .mt button:hover:not(:disabled){border-color:#5fe7ff}.sc .mt .sel{border-color:#5fe7ff;box-shadow:0 0 0 3px #5fe7ff22}.sc .mt .ok{border-color:#1f7a53;background:#0c241b;color:#b9f5d9}.sc .mt .no{border-color:#ff6b5e}\
.sc .blank{display:inline-block;min-width:44px;text-align:center;border-bottom:2px solid #5fe7ff;color:#5fe7ff;font-weight:700}.sc .pick{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.sc .pick button{border-radius:999px;padding:9px 18px;border:1px solid #3a4574;background:#141b38;color:#eceffc}.sc .pick button:hover{border-color:#5fe7ff}\
.sc .yes{color:#5dffa8}.sc .fix{color:#ffbf47}.sc .was{font-size:14px;color:#8b9bb0;margin-top:4px}\
.sc textarea{min-height:84px}\
.sc .again{padding:14px;border:1px solid #284a73;background:#0f1c2c;border-radius:12px;margin:0 0 14px;font-size:15.5px;line-height:1.6;color:#dcebff;white-space:pre-wrap}.sc .again b{display:block;color:#8fc2ff;font-size:12px;letter-spacing:.8px;text-transform:uppercase;margin-bottom:4px}\
.tact{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:18px}.tact .sp{flex:1}.tact .lnk{background:none;border:0;padding:8px 4px;color:#8fb8e8;font-weight:500;font-size:13.5px}\
.sc .vbar .t>div,.sc .vcmp .t>div{animation:tgrow .9s cubic-bezier(.2,.8,.2,1) both;transform-origin:left}\
.sc .vis polyline{stroke-dasharray:1600;animation:tdraw 1.6s ease both}.sc .vpie svg{animation:tspin .8s ease both}\
.sc .vflow>span,.sc .vtl div,.sc .vfx div{animation:tin .5s ease both}\
@keyframes tin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}\
@keyframes tgrow{from{transform:scaleX(0)}to{transform:none}}\
@keyframes tdraw{from{stroke-dashoffset:1600}to{stroke-dashoffset:0}}\
@keyframes tspin{from{opacity:0;transform:rotate(-60deg) scale(.8)}to{opacity:1;transform:none}}\
@media (prefers-reduced-motion:reduce){.sc,.sc *{animation:none !important}}\
';

  /* ---------------- player ---------------- */
  /* o: { el, lesson, send(msg), renderVisual(visual), onQuiz() } */
  function play(o) {
    var el = o.el, L = o.lesson, at = 0, seen = 0, guess = '', said = '', shown = { build: 1, example: 1 }, picked = null, failed = '', graph = null, atX = null, colorOf = {}, helps = {}, stage = {}, asked = {}, match = { left: -1, done: {}, no: -1 };
    prepare();

    function prepare() {
      graph = graphOf(L.explore); if (graph) atX = graph.x.min + (graph.x.max - graph.x.min) / 2;
      (L.terms || []).forEach(function (t, i) { if (t && t.symbol) colorOf[t.symbol] = COLORS[i % COLORS.length]; });
    }
    function waitingFor(i) { return L.partial && i >= FIRST_CLOSING; }
    function $(q) { return el.querySelector(q); }

    var HTML = {
      hook: function () {
        return '<p>' + esc(L.hook.situation) + '</p><p class="big">' + esc(L.hook.question) + '</p>' +
          '<p class="soft">Take a guess first. Being wrong here is useful: it makes the answer stick.</p><textarea data-guess maxlength="300" style="min-height:64px" placeholder="My guess (optional)">' + esc(guess) + '</textarea>';
      },
      analogy: function () {
        var P = pairsOf(L.analogy.links), k = P && Object.keys(match.done).length;
        if (P) return '<p>' + esc(L.analogy.picture) + '</p><div class="k">' + (k === P.length ? 'All matched' : 'Match them up: tap one on the left, then its partner') + '</div><div class="mt"><div>' + P.map(function (p, i) { return '<button data-ml="' + i + '" class="' + (match.done[i] ? 'ok' : match.left === i ? 'sel' : '') + '"' + (match.done[i] ? ' disabled' : '') + '>' + esc(p[0]) + '</button>'; }).join('') + '</div><div>' +
          P.map(function (p, i) { return (i * (P.length === 4 ? 3 : 2) + 1) % P.length; }).map(function (i) { return '<button data-mr="' + i + '" class="' + (match.done[i] ? 'ok' : match.no === i ? 'no' : '') + '"' + (match.done[i] ? ' disabled' : '') + '>' + esc(P[i][1]) + '</button>'; }).join('') + '</div></div>' + (match.no >= 0 ? '<p class="soft">Not that one. Think about what each does in the story.</p>' : '');
        return '<p>' + esc(L.analogy.picture) + '</p>' + (L.analogy.links.length ? '<div class="links">' + L.analogy.links.map(function (x, i) { return '<div style="animation-delay:' + (0.25 + i * 0.3) + 's">' + esc(x) + '</div>'; }).join('') + '</div>' : '');
      },
      see: function () {
        if (scene()) return '<div data-stage></div>';
        return o.renderVisual(L.visual) + (L.notice ? '<div class="look">👁 ' + esc(L.notice) + '</div>' : '');
      },
      build: function () {
        var n = Math.min(shown.build, L.build.length), terms = (L.terms || []).filter(function (t) { return t.symbol; });
        return (terms.length ? '<div class="terms">' + terms.map(function (t) { return '<span>' + mathHTML(t.symbol, colorOf) + ' = ' + esc(t.meaning) + '</span>'; }).join('') + '</div>' : '') +
          L.build.slice(0, n).map(function (b, i) { return '<div class="st"' + (i < n - 1 ? ' style="animation:none"' : '') + '><i>' + (i + 1) + '</i><span>' + esc(b.say) + (b.math ? '<div class="m">' + mathHTML(b.math, colorOf) + '</div>' : '') + '</span></div>'; }).join('') + (graph && n >= L.build.length ? '<div class="k">Now play with it</div>' +
          '<div class="gx"><div data-graph></div><div class="sl"><span>' + esc(graph.x.label || graph.x.symbol) + '</span><input type="range" data-s="x" aria-label="' + esc(graph.x.label || graph.x.symbol) + '"><b></b></div>' +
          graph.sliders.map(function (s, i) { return '<div class="sl"><span>' + esc(s.label || s.symbol) + '</span><input type="range" data-s="' + i + '" aria-label="' + esc(s.label || s.symbol) + '"><b></b></div>'; }).join('') +
          '</div><div class="look">🎛 ' + esc(graph.tryThis || 'Drag the sliders and watch the green curve move away from the dashed one.') + '</div>' : '');
      },
      example: function () {
        var S = L.example.steps, n = Math.min(shown.example, S.length);
        return '<p>' + esc(L.example.setup) + '</p>' + S.slice(0, n).map(function (x, i) {
          var a = ask(i), g = asked[i], h = esc(x);
          if (a) h = esc(a.pre) + (g == null ? '<span class="blank">?</span>' : '<b class="' + (g === a.right ? 'yes' : 'fix') + '">' + esc(a.full) + '</b>') + esc(g == null ? '' : a.post) +
            (g == null ? '<div class="pick">' + a.opts.map(function (p, k) { return '<button data-pk="' + k + '">' + esc(p.t) + '</button>'; }).join('') + '</div>' : g && g !== a.right ? '<div class="was">You picked ' + esc(a.opts.filter(function (p) { return p.v === g; })[0].t) + '</div>' : '');
          return '<div class="st"' + (i < n - 1 ? ' style="animation:none"' : '') + '><i>' + (i + 1) + '</i><span>' + h + '</span></div>'; }).join('') +
          (n >= S.length && !open() && L.example.answer ? '<div class="say y"><b>So:</b> ' + esc(L.example.answer) + '</div>' : '') + (n >= S.length && !open() ? fixesHTML(L) : '');
      },
      check: function () {
        var c = L.check, h = '';
        if (c) {
          h = '<p class="big">' + esc(c.question) + '</p><div class="opts">' + c.options.map(function (x, i) {
            return '<button class="opt' + (picked == null ? '' : i === c.correct_option ? ' right' : i === picked ? ' wrong' : '') + '" data-c="' + i + '"' + (picked == null ? '' : ' disabled style="opacity:1"') + '><b>' + 'ABCDEF'[i] + '</b><span>' + esc(x) + '</span></button>'; }).join('') + '</div>';
          if (picked != null) h += '<div class="say ' + (picked === c.correct_option ? 'y"><b>Yes.</b> ' : 'n"><b>Not quite, and that\'s fine.</b> ') + esc(c.why) + '</div>';
          else h += '<p class="soft">No timer and no score here. Just think.</p>';
        }
        if ((!c || picked != null) && L.trap && L.trap.belief) h += '<div class="trap"><div>⚠ <b>The common trap:</b> ' + esc(L.trap.belief) + '</div><div>✔ <b>What\'s really true:</b> ' + esc(L.trap.truth) + '</div></div>';
        return h;
      },
      recap: function () {
        if (!shown.recap) return '<p class="big">Explain it in your own words, as if to a friend.</p><p class="soft">Whatever you can\'t say yet is exactly what to look at again.</p><textarea data-said maxlength="600" placeholder="It\'s basically… (optional)">' + esc(said) + '</textarea>';
        return (said ? '<p class="soft">You said: “' + esc(said) + '”</p>' : '') + '<div class="k">In one sentence</div><p class="big">' + esc(L.one_line) + '</p>' +
          '<div class="k">Back to the puzzle</div><p class="soft">' + esc(L.hook.question) + (guess ? '\nYou guessed: “' + esc(guess) + '”' : '') + '</p><p>' + esc(L.payoff) + '</p>' +
          (L.key_points.length ? '<div class="k">Remember</div><ul class="kp">' + L.key_points.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul>' : '');
      }
    };

    function scene() { return SC ? SC.find(L) : null; }
    // The sum hidden in step i of the example, if there is one to work out.
    function ask(i) { return L.fixes && L.fixes.length ? null : askOf(L.example.steps[i]); }
    function open() { var i = Math.min(shown.example, L.example.steps.length) - 1; return i >= 0 && asked[i] == null && !!ask(i); }
    // What the main button does next on this scene: reveal more, or move on.
    function more() {
      var id = SCENES[at].id;
      if (id === 'build' && shown.build < L.build.length) return { label: 'And then?', go: function () { shown.build++; } };
      if (id === 'example' && open()) return { label: 'Just show me', quiet: true, go: function () { asked[shown.example - 1] = ''; } };
      if (id === 'example' && shown.example < L.example.steps.length) return { label: 'Next step', go: function () { shown.example++; } };
      if (id === 'check' && L.check && picked == null) return { label: '' };
      if (id === 'recap' && !shown.recap) return { label: 'Compare with the lesson', go: function () { shown.recap = 1; } };
      if (at === SCENES.length - 1) return { label: 'I\'ve got it: quiz me (timed)', quiz: true };
      return { label: { hook: 'Show me', analogy: 'I can picture it', see: scene() && !stage.won ? 'Move on' : 'I see it', build: 'Makes sense', example: 'My turn', check: 'Continue' }[id], go: function () { at++; } };
    }
    function partText() {
      var id = SCENES[at].id;
      return JSON.stringify(id === 'hook' ? L.hook : id === 'analogy' ? L.analogy : id === 'see' ? { visual: L.visual, notice: L.notice } : id === 'build' ? { terms: L.terms, steps: L.build.slice(0, shown.build) } :
        id === 'example' ? L.example : id === 'check' ? { check: L.check, trap: L.trap } : { one_line: L.one_line, payoff: L.payoff });
    }
    function skip(i) { return (i === 2 && L.visual.kind === 'none' && !L.notice) || (i === FIRST_CLOSING && !waitingFor(i) && !L.build.length) || (i === 4 && !waitingFor(i) && !L.example.steps.length && !L.example.setup) || (i === 5 && !waitingFor(i) && !L.check && !(L.trap && L.trap.belief)); }

    function render(focus) {
      while (skip(at) && at < SCENES.length - 1) at++;
      seen = Math.max(seen, at);
      var sc = SCENES[at], wait = waitingFor(at), m = wait ? null : more(), help = helps[sc.id];
      el.innerHTML = '<h2 class="ct">' + (at >= FIRST_CLOSING ? esc(L.concept_title) : 'A new idea') + '</h2><div class="tnav">' + SCENES.map(function (s, i) { return '<button data-go="' + i + '" class="' + (i === at ? 'cur' : i <= seen ? 'on' : '') + '" title="' + esc(s.name) + '" aria-label="' + esc(s.name) + '"' + (i > seen ? ' disabled' : '') + '></button>'; }).join('') + '</div>' +
        '<div class="sc"><div class="k"><b>' + (at + 1) + ' of 7 · ' + sc.name + '</b> · ' + sc.how + '</div>' +
        (!wait ? HTML[sc.id]() : failed ? '<p>The tutor could not write the next part.</p><p class="soft">' + esc(failed) + '</p>' : '<p class="soft"><span class="spin"></span>Your tutor is writing the next part. Look back at the picture while you wait.</p>') +
        (help ? '<div class="again">' + (help.html || '<span class="spin"></span>Finding a simpler way to say it…') + '</div>' : '') + '</div>' +
        '<div class="tact">' + (at ? '<button data-a="back">Back</button>' : '') + (m && m.label ? '<button class="' + (m.quiet ? '' : 'primary') + '" data-a="next">' + esc(m.label) + '</button>' : '') + (wait && failed ? '<button class="primary" data-a="retry">Try again</button>' : '') +
        '<span class="sp"></span>' + (wait || help ? '' : '<button class="lnk" data-a="help">I don\'t get this part</button>') + (L.partial || at === SCENES.length - 1 ? '' : '<button class="lnk" data-a="quiz">Skip to the question</button>') + '</div>';
      wire(m);
      if (focus && $('[data-a="next"]')) $('[data-a="next"]').focus({ preventScroll: true });
    }
    function keep() { var g = $('[data-guess]'), s = $('[data-said]'); if (g) guess = g.value.trim(); if (s) said = s.value.trim(); }
    function wire(m) {
      el.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function () { keep(); at = +b.getAttribute('data-go'); render(true); }); });
      el.querySelectorAll('[data-c]').forEach(function (b) { b.addEventListener('click', function () { picked = +b.getAttribute('data-c'); render(true); }); });
      el.querySelectorAll('[data-a]').forEach(function (b) {
        b.addEventListener('click', function () {
          var a = b.getAttribute('data-a'); keep();
          if (a === 'quiz' || (a === 'next' && m.quiz)) return o.onQuiz();
          if (a === 'help') return help();
          if (a === 'retry') { failed = ''; o.onRetry(); return render(); }
          if (a === 'back') { at--; while (at > 0 && skip(at)) at--; } else m.go();
          render(true);
        });
      });
      el.querySelectorAll('[data-ml]').forEach(function (b) { b.addEventListener('click', function () { match.left = +b.getAttribute('data-ml'); match.no = -1; render(); refocus('[data-mr]:not(:disabled)'); }); });
      el.querySelectorAll('[data-mr]').forEach(function (b) { b.addEventListener('click', function () {
        var r = +b.getAttribute('data-mr');
        if (match.left < 0) match.left = [0, 1, 2, 3, 4].filter(function (i) { return !match.done[i]; })[0];
        if (match.left === r) { match.done[r] = true; match.no = -1; } else match.no = r;
        match.left = -1; render(); refocus('[data-ml]:not(:disabled)'); }); });
      el.querySelectorAll('[data-pk]').forEach(function (b) { b.addEventListener('click', function () { var i = shown.example - 1; asked[i] = ask(i).opts[+b.getAttribute('data-pk')].v; render(true); }); });
      if ($('[data-stage]')) SC.mount($('[data-stage]'), scene(), stage, function () { stage.won = true; var b = $('[data-a="next"]'); if (b) b.textContent = 'I see it'; });
      if ($('[data-graph]')) wireGraph();
    }
    function refocus(q) { var b = $(q) || $('[data-a="next"]'); if (b) b.focus({ preventScroll: true }); }
    function wireGraph() {
      var box = $('[data-graph]');
      function draw() { box.innerHTML = drawGraph(graph, atX); }
      el.querySelectorAll('[data-s]').forEach(function (r) {
        var k = r.getAttribute('data-s'), s = k === 'x' ? graph.x : graph.sliders[+k], out = r.nextElementSibling;
        r.min = s.min; r.max = s.max; r.step = niceStep(s.max - s.min); r.value = k === 'x' ? atX : graph.vals[s.symbol]; out.textContent = fmt(+r.value);
        r.addEventListener('input', function () { if (k === 'x') atX = +r.value; else graph.vals[s.symbol] = +r.value; out.textContent = fmt(+r.value); draw(); });
      });
      draw();
    }
    async function help() {
      var id = SCENES[at].id, part = partText(); helps[id] = {}; render();
      var r = await o.send({ type: 'explain', concept: L.concept_title, part: part, stuck: id === 'check' && picked != null && L.check ? L.check.options[picked] : '' });
      helps[id].html = againHTML(r);
      if (el.isConnected && SCENES[at].id === id && $('.sc')) { keep(); render(); }
    }

    render(true);
    return {
      // The rest of a lesson that was opened early has arrived (or failed).
      update: function (lesson) { keep(); L = lesson; prepare(); failed = ''; render(true); },
      fail: function (msg) { keep(); failed = msg; if (waitingFor(at)) render(); }
    };
  }

  function againHTML(r) { return r && r.ok ? '<b>Another way to see it</b>' + esc(r.data.simpler) + '<b style="margin-top:12px">Tiny example</b>' + esc(r.data.tiny_example) : 'The tutor could not explain this right now. ' + esc(r && r.error); }

  // A short reminder of the lesson, shown under the timed question.
  function summaryHTML(L, renderVisual) {
    var c = {}; (L.terms || []).forEach(function (t, i) { c[t.symbol] = COLORS[i % COLORS.length]; });
    return '<p class="expl">' + esc(L.one_line) + '</p>' + (L.build || []).filter(function (b) { return b.math; }).map(function (b) { return '<div class="ex" style="padding:8px 12px;margin-bottom:8px">' + mathHTML(b.math, c) + '</div>'; }).join('') + renderVisual(L.visual);
  }

  global.SGTeach = { SCENES: SCENES, CSS: CSS, play: play, summaryHTML: summaryHTML, againHTML: againHTML, wrongSums: wrongSums, fixesHTML: fixesHTML, compile: compile, graphOf: graphOf, askOf: askOf, pairsOf: pairsOf, mathHTML: mathHTML };
})(typeof window !== 'undefined' ? window : globalThis);
