/* SkillGate playable scenes: a picture the learner moves, with small missions to complete.
   One for each written lesson, plus a "guess the last bar" scene for lessons the AI writes.
   Used by teach.js in the "See it" part of a lesson. */
(function (global) {
  var CYAN = '#5fe7ff', PINK = '#ff5fb4', AMBER = '#ffbf47', GREEN = '#5dffa8', VIOLET = '#a88bff', RED = '#ff6b5e', WHITE = '#eceffc', SOFT = '#a5aecd', LINE = '#3a4574', BAND = '#10152a';
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v, d) { return (+v).toLocaleString('en-US', { maximumFractionDigits: d == null ? 0 : d }); }
  function usd(v, d) { var a = Math.abs(v); return (v < -0.004 ? '-$' : '$') + (d === 2 && a % 1 > 0.004 ? a.toFixed(2) : n(a, d)); }
  function pct(v, d) { return (v > 0 ? '+' : '') + n(v, d == null ? 1 : d) + '%'; }
  function times(k, f) { for (var i = 0; i < k; i++) f(i); }

  /* ---------------- drawing kit ---------------- */
  function kit(ctx, W, H, still) {
    var eased = {}, g = { W: W, H: H, small: W < 500, L: W < 500 ? 44 : 64, R: W < 500 ? W - 16 : W - 30, T: 34, B: H - 38, busy: false, step: 0.16 };
    // A value that glides to its target instead of jumping.
    g.ez = function (k, v) {
      if (still || !(k in eased)) return (eased[k] = v);
      var d = v - eased[k];
      if (Math.abs(d) < Math.max(Math.abs(v), 1) * 0.002) return (eased[k] = v);
      g.busy = true; return (eased[k] += d * g.step);
    };
    g.text = function (s, x, y, size, color, align, bold) {
      ctx.font = (bold ? '650 ' : '500 ') + size + 'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = align || 'center'; ctx.fillStyle = color || SOFT; ctx.fillText(s, x, y);
    };
    g.glow = function (c, k) { ctx.shadowColor = c; ctx.shadowBlur = k; };
    g.rect = function (x, y, w, h, c, r) {
      if (h < 0) { y += h; h = -h; } if (w <= 0 || h < 0.5) return;
      g.glow(c, 14); ctx.fillStyle = c; ctx.globalAlpha = 0.88; ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r == null ? 6 : r, h / 2, w / 2)); ctx.fill(); ctx.globalAlpha = 1; g.glow('transparent', 0);
    };
    g.dot = function (x, y, r, c, a) { if (r > 3) g.glow(c, 12); ctx.globalAlpha = a == null ? 1 : a; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; g.glow('transparent', 0); };
    g.line = function (pts, c, w, dash) {
      ctx.strokeStyle = c; ctx.lineWidth = w || 2; ctx.lineJoin = 'round'; ctx.setLineDash(dash ? [6, 6] : []); if (w > 2) g.glow(c, 10);
      ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); g.glow('transparent', 0);
    };
    // Bars standing on a floor, or hanging below it when negative.
    g.bars = function (list, max, o) {
      o = o || {}; var top = g.T + 18, span = g.B - top, low = o.min || 0, y = function (v) { return top + span * (max - v) / (max - low); }, slot = (W - 40) / list.length, w = Math.min(slot * 0.56, 110);
      g.line([[20, y(0)], [W - 20, y(0)]], LINE, 1.5);
      if (o.ref != null) { g.line([[20, y(o.ref)], [W - 20, y(o.ref)]], SOFT, 1.5, true); }
      list.forEach(function (b, i) {
        var v = g.ez('bar' + i, b.v), x = 20 + slot * i + (slot - w) / 2;
        g.rect(x, y(v), w, y(0) - y(v), b.c);
        g.text(b.s, x + w / 2, v < 0 ? y(v) + 19 : y(v) - 9, g.small ? 14 : 17, WHITE, 'center', true);
        g.text(b.l, x + w / 2, H - 14, g.small ? 11.5 : 14);
      });
    };
    g.plot = function (o) {
      var X = function (v) { return g.L + (v - o.x0) / (o.x1 - o.x0) * (g.R - g.L); }, Y = function (v) { return g.B - (v - o.y0) / (o.y1 - o.y0) * (g.B - g.T); };
      times(5, function (i) { var v = o.y0 + (o.y1 - o.y0) * i / 4; g.line([[g.L, Y(v)], [g.R, Y(v)]], i ? '#1a2140' : LINE, 1); g.text((o.fy || n)(v), g.L - 7, Y(v) + 4, 11.5, SOFT, 'right'); });
      times(5, function (i) { var v = o.x0 + (o.x1 - o.x0) * i / 4; g.text((o.fx || n)(v), X(v) + (i === 4 ? 10 : 0), H - 18, 11.5, SOFT, i === 4 ? 'right' : 'center'); });
      if (o.y0 < 0 && o.y1 > 0) g.line([[g.L, Y(0)], [g.R, Y(0)]], LINE, 1.5);
      ctx.save(); ctx.beginPath(); ctx.rect(g.L, g.T - 6, g.R - g.L + 8, g.B - g.T + 12); ctx.clip();
      (o.curves || []).forEach(function (c) { var pts = c.pts ? c.pts.map(function (p) { return [X(p[0]), Y(p[1])]; }) : []; if (c.f) times(121, function (i) { var v = o.x0 + (o.x1 - o.x0) * i / 120; if (c.to == null || v <= c.to) pts.push([X(v), Y(c.f(v))]); }); if (pts.length > 1) g.line(pts, c.c, c.w || 3, c.dash); });
      ctx.restore();
      (o.dots || []).forEach(function (d) { var x = X(d.x), y = Y(d.y); g.line([[x, y], [x, g.B]], LINE, 1, true); g.dot(x, y, 7, d.c); if (d.s) g.text(d.s, Math.max(g.L + 40, Math.min(g.R - 40, x)), y - 14 < g.T ? y + 24 : y - 14, g.small ? 13 : 15, WHITE, 'center', true); });
      return { X: X, Y: Y };
    };
    g.head = function (s, c) { g.text(s, W / 2, 21, g.small ? 14 : 17, c || WHITE, 'center', true); };
    g.grid = function (count, cols, x, y, w, h, look) { // look(i) -> [colour, alpha]
      var rows = Math.ceil(count / cols), sx = w / cols, sy = h / rows, r = Math.min(sx, sy) * 0.33;
      times(count, function (i) { var a = look(i); g.dot(x + sx * (i % cols + 0.5), y + sy * (Math.floor(i / cols) + 0.5), r, a[0], a[1]); });
    };
    return g;
  }

  /* ---------------- the scenes ----------------
     s: start values. slide: [name, label, min, max, step, format]. push: [label, action].
     goals: [what to do, is it done?, what it shows]. drag: the slider you can also move on the picture. */
  function yr(v) { return n(v) + (v === 1 ? ' year' : ' years'); }
  function pc(v) { return n(v, 1) + '%'; }
  function bond(r, t) { var p = 0; r /= 100; for (var i = 1; i <= t; i++) p += 50 / Math.pow(1 + r, i); return p + 1000 / Math.pow(1 + r, t); }
  function run(x) { return 100 * Math.pow(1 + x / 100, 6) * Math.pow(1 - x / 100, 4); }

  var SCENES = {
    equity: {
      s: { g: 0, D: 240 }, drag: 'g',
      slide: [['g', 'House price change', -30, 30, 1, pct], ['D', 'Loan', 0, 280, 10, function (v) { return usd(v * 1000); }]],
      goals: [
        ['Raise the house price by 10%.', function (s) { return s.g === 10; }, 'The loan did not move. The whole $30,000 landed in your part, so it grew from $60,000 to $90,000.'],
        ['Now find the fall that leaves you with nothing.', function (s) { return s.D === 240 && s.g === -20; }, 'A 20% fall in the house is a 100% loss for you. The lender still gets every dollar.'],
        ['Stay at that price, but cut the loan to $100,000 or less.', function (s) { return s.D <= 100 && s.g === -20; }, 'Same crash, and you still own most of the house. Less debt, calmer nights.']],
      draw: function (g, s) {
        var H = g.ez('h', 300 * (1 + s.g / 100)), D = g.ez('d', s.D), you = H - D, start = 300 - s.D, k = (g.B - g.T - 6) / 400, w = g.small ? 110 : 170, x = g.W / 2 - w - 10, lent = Math.min(D, H);
        g.rect(x, g.B - lent * k, w, lent * k, VIOLET, 4); if (you > 0) g.rect(x, g.B - H * k, w, you * k - 3, GREEN, 4);
        if (lent > 40) g.text('Loan', x + w / 2, g.B - lent * k / 2 + 5, 15, '#0a0f20', 'center', true);
        g.line([[x - 14, g.B - 300 * k], [x + w + 14, g.B - 300 * k]], SOFT, 1.5, true);
        g.text('House: ' + usd(H * 1000), x + w / 2, g.H - 14, 14); var tx = x + w + 32;
        g.text('Yours', tx, 120, 15, SOFT, 'left'); g.text(usd(you * 1000), tx, 150, g.small ? 22 : 28, you > 0 ? GREEN : RED, 'left', true);
        g.text(start > 0 ? pct((you - start) / start * 100, 0) + ' for you' : '', tx, 176, 15, SOFT, 'left');
      }
    },
    compound: {
      s: { t: 0, r: 7 }, drag: 't', slide: [['t', 'Years', 0, 40, 1, yr], ['r', 'Growth each year', 1, 12, 1, pc]],
      goals: [
        ['Roll the snowball forward 10 years.', function (s) { return s.t === 10; }, 'About $1,967. Ten years nearly doubled it.'],
        ['How long until it reaches $8,000? Keep growth at 7%.', function (s) { return s.r === 7 && s.t >= 31; }, 'Year 31. The first $1,000 of growth took over 10 years. The last $1,000 took about two.'],
        ['Raise growth to 10% and go to year 40.', function (s) { return s.r === 10 && s.t === 40; }, 'Only 3 points more growth, but about three times the money.']],
      draw: function (g, s) {
        var f = function (t) { return 1000 * Math.pow(1 + s.r / 100, t); }, t = g.ez('t', s.t), top = g.ez('m', Math.max(16000, f(40) * 1.06));
        g.head(usd(f(s.t)) + ' after ' + yr(s.t));
        var p = g.plot({ x0: 0, x1: 40, y0: 0, y1: top, fy: function (v) { return '$' + n(v / 1000) + 'k'; }, curves: [{ f: f, c: LINE, w: 2 }, { f: f, c: CYAN, to: t }] });
        g.dot(p.X(t), p.Y(f(t)), 6 + Math.min(g.small ? 9 : 18, Math.sqrt(f(t) / 90)), WHITE, 0.92);
      }
    },
    losses: {
      s: { d: 0, u: 0 }, slide: [['d', 'First, lose', 0, 80, 10, pc], ['u', 'Then, gain', 0, 400, 10, pc]],
      goals: [
        ['Lose 50%, then gain 50%.', function (s) { return s.d === 50 && s.u === 50; }, 'You are at $75, not $100. The gain was measured from a smaller pile.'],
        ['Now find the gain that brings you back to $100.', function (s) { return s.d === 50 && s.u === 100; }, 'Losing half needs a gain of 100%.'],
        ['Lose 80% instead. What gets you back this time?', function (s) { return s.d === 80 && s.u === 400; }, 'A gain of 400%. Holes get much harder to climb out of as they get deeper.']],
      draw: function (g, s) { var a = 100 * (1 - s.d / 100), b = a * (1 + s.u / 100); g.bars([{ l: 'Start', v: 100, s: '$100', c: VIOLET }, { l: 'After the loss', v: a, s: usd(a, 1), c: RED }, { l: 'After the gain', v: b, s: usd(b, 1), c: b > 99.9 ? GREEN : AMBER }], Math.max(130, b * 1.1), { ref: 100 }); }
    },
    'present-value': {
      s: { t: 1, r: 8 }, drag: 't', slide: [['t', 'Years you wait', 0, 30, 1, yr], ['r', 'What money can earn', 0, 15, 1, pc]],
      goals: [
        ['Push the $1,000 payment 30 years away.', function (s) { return s.r === 8 && s.t === 30; }, 'It is worth about $99 today. Waiting 30 years cost 90% of its value.'],
        ['Set the rate to 0%.', function (s) { return s.r === 0 && s.t > 0; }, 'If money cannot grow, waiting costs nothing. The rate is the whole reason.'],
        ['Wait 10 years. Which rate cuts the value in half?', function (s) { return s.t === 10 && s.r === 7; }, 'About 7%. The same rate that doubles money in 10 years halves it going backward.']],
      draw: function (g, s) {
        var f = function (t) { return 1000 / Math.pow(1 + s.r / 100, t); }, t = g.ez('t', s.t), y = 178, x0 = 60, x1 = g.W - 60, x = x0 + (x1 - x0) * t / 30, v = g.ez('v', f(s.t));
        g.head('$1,000 in ' + yr(s.t) + ' = ' + usd(f(s.t)) + ' today'); g.line([[x0, y], [x1, y]], LINE, 3); g.text('Today', x0, g.H - 14, 14); g.text('30 years', x1, g.H - 14, 14);
        if (x - x0 > 2) g.line([[x, y], [x0, y]], AMBER, 3, true); g.dot(x, y, 34, VIOLET, 0.45); g.text('$1,000', x, y - 44, 15, VIOLET, 'center', true);
        g.dot(x0, y, Math.max(3, 34 * Math.sqrt(v / 1000)), GREEN); g.text(usd(v), x0, y + 58, 18, GREEN, 'center', true);
      }
    },
    inflation: {
      s: { n: 0, i: 0, t: 1 }, slide: [['n', 'Interest you earn', 0, 10, 1, pc], ['i', 'Prices rise', 0, 10, 1, pc], ['t', 'Time', 1, 30, 1, yr]],
      goals: [
        ['Earn 3% while prices rise 5%, for one year.', function (s) { return s.n === 3 && s.i === 5 && s.t === 1; }, 'Your balance went up, but two baskets went dark. You can buy less.'],
        ['Make your interest match the price rises.', function (s) { return s.n === s.i && s.n > 0; }, 'You are standing still. Every dollar you earned only kept up with prices.'],
        ['Keep cash that earns 0% with prices up 5%. When can it buy less than half?', function (s) { return s.n === 0 && s.i === 5 && s.t >= 15; }, 'After 15 years. Nobody took a single dollar from you.']],
      draw: function (g, s) {
        var real = 100 * Math.pow((1 + s.n / 100) / (1 + s.i / 100), s.t), lit = Math.round(real); g.head('Your $100 is now ' + usd(100 * Math.pow(1 + s.n / 100, s.t), 0) + '. It buys ' + n(real) + ' baskets.');
        g.grid(Math.max(100, Math.min(lit, 200)), 20, 20, 42, g.W - 40, g.H - 74, function (i) { return i < Math.min(lit, 100) ? [GREEN, 1] : i < lit ? [CYAN, 1] : [RED, 0.25]; });
        g.text('Each light is one basket you could buy at the start', g.W / 2, g.H - 10, g.small ? 12 : 13.5);
      }
    },
    diversification: {
      s: { w: 0 }, drag: 'w', slide: [['w', 'Money in the umbrella shop', 0, 100, 5, pc]],
      goals: [
        ['Put everything into umbrellas.', function (s) { return s.w === 100; }, 'Still a wild ride, just with the good and bad years swapped.'],
        ['Now find the mix with no bad years at all.', function (s) { return s.w === 50; }, 'Half and half earns 10% every year. The average never changed. Only the bumps went away.']],
      draw: function (g, s) {
        var w = g.ez('w', s.w) / 100, sky = [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1], slot = (g.W - 40) / 12, zero = g.T + 178, k = 4.1; g.head('Average: 10% a year. Worst year: ' + pct(Math.min(30 - 40 * s.w / 100, -10 + 40 * s.w / 100), 0));
        g.line([[20, zero], [g.W - 20, zero]], LINE, 1.5);
        sky.forEach(function (sun, i) { var v = sun ? 30 - 40 * w : -10 + 40 * w, x = 20 + slot * i; g.rect(x + slot * 0.18, zero - v * k, slot * 0.64, v * k, v >= 0 ? GREEN : RED, 4); g.dot(x + slot / 2, g.H - 18, g.small ? 6 : 8, sun ? AMBER : '#4d7dff', 0.9); });
      }
    },
    pe: {
      s: { P: 100, N: 5 }, slide: [['P', 'Price of one share', 20, 400, 20, usd], ['N', 'Profit per share each year', 2, 30, 1, usd]],
      goals: [
        ['Build share B: it costs $200 and earns $20 a year.', function (s) { return s.P === 200 && s.N === 20; }, 'Ten blocks. You pay for 10 years of its profit.'],
        ['Leave the price alone and halve the profit.', function (s) { return s.P === 200 && s.N === 10; }, 'Now 20 blocks. The price tag is the same, but the share is twice as expensive.'],
        ['Make a $400 share cheaper than 15 years of profit.', function (s) { return s.P === 400 && s.P / s.N < 15; }, 'A big price tag can still be cheap. It depends on what you get for it.']],
      draw: function (g, s) {
        var r = s.P / s.N, cols = g.small ? 14 : 25, w = (g.W - 40) / cols, show = Math.min(r, 200), h = Math.min(w, 200 / Math.ceil(show / cols)); g.head('P/E = ' + usd(s.P) + ' / ' + usd(s.N) + ' = ' + n(r, 1), r < 15 ? GREEN : r > 30 ? RED : AMBER);
        times(Math.ceil(show), function (i) { var part = Math.min(1, show - i); g.rect(20 + w * (i % cols) + 2, 46 + h * Math.floor(i / cols) + 2, (w - 4) * part, h - 4, r < 15 ? GREEN : r > 30 ? RED : AMBER, 4); });
        g.text('Each block is one year of profit you pay for', g.W / 2, g.H - 12, 13.5);
      }
    },
    bonds: {
      s: { r: 5, t: 1 }, drag: 'r', slide: [['r', 'Rate on new bonds', 0, 12, 1, pc], ['t', 'Years until yours pays back', 1, 30, 1, yr]],
      goals: [
        ['New bonds start paying 8%. Move the rate there.', function (s) { return s.r === 8 && s.t === 1; }, 'Your $1,000 bond now sells for about $972. Its payments never changed.'],
        ['Make your bond worth more than $1,000.', function (s) { return s.r < 5; }, 'When new bonds pay less than your 5%, everyone wants yours.'],
        ['Now stretch it to 30 years and go back to 8%.', function (s) { return s.r === 8 && s.t === 30; }, 'About $662. The same rate change hurts a long bond far more than a short one.']],
      draw: function (g, s) {
        var p = bond(s.r, s.t), a = g.ez('a', Math.max(-0.36, Math.min(0.36, (1000 - p) / 1000))), cx = g.W / 2, cy = 168, R = g.small ? 120 : 220, dx = Math.cos(a) * R, dy = Math.sin(a) * R; g.head('Your bond sells for ' + usd(p));
        g.line([[cx, cy], [cx - 28, g.B + 6], [cx + 28, g.B + 6], [cx, cy]], LINE, 3); g.line([[cx - dx, cy - dy], [cx + dx, cy + dy]], WHITE, 5);
        g.dot(cx - dx, cy - dy - 26, 22, AMBER); g.text(pc(s.r), cx - dx, cy - dy - 21, 13, '#0a0f20', 'center', true); g.text('Rate', cx - dx, cy - dy + 24, 14);
        g.dot(cx + dx, cy + dy - 26, 22, p >= 1000 ? GREEN : PINK); g.text('Price', cx + dx, cy + dy + 24, 14);
      }
    },
    fees: {
      s: { t: 0, f: 0 }, drag: 't', slide: [['t', 'Years', 0, 40, 1, yr], ['f', 'Yearly fee', 0, 3, 0.5, pc]],
      goals: [
        ['Set the fee to 1% and look at year 5.', function (s) { return s.f === 1 && s.t === 5; }, 'You can hardly see a gap. That is why fees feel harmless.'],
        ['Same fee. Go to year 40.', function (s) { return s.f === 1 && s.t === 40; }, 'About $47,000 is gone. That is more than four times what you put in.'],
        ['Which fee eats more than half your money by year 40?', function (s) { return s.t === 40 && s.f >= 2; }, 'Just 2% a year does it.']],
      draw: function (g, s) {
        var a = function (t) { return 10000 * Math.pow(1.07, t); }, b = function (t) { return 10000 * Math.pow(1.07 - s.f / 100, t); }, t = g.ez('t', s.t); g.head('Lost to fees: ' + usd(a(s.t) - b(s.t)), s.f ? PINK : WHITE);
        g.plot({ x0: 0, x1: 40, y0: 0, y1: 160000, fy: function (v) { return '$' + n(v / 1000) + 'k'; }, curves: [{ f: a, c: LINE, w: 2 }, { f: a, c: GREEN, to: t }, { f: b, c: PINK, to: t }], dots: [{ x: t, y: a(t), c: GREEN }, { x: t, y: b(t), c: PINK }] });
      }
    },
    beta: {
      s: { m: 0, b: 1, a: 0 }, slide: [['m', 'The market (the tide)', -20, 20, 5, pct], ['b', 'Beta', 0, 2, 0.5, function (v) { return n(v, 1); }], ['a', 'Alpha', -5, 5, 1, pct]],
      goals: [
        ['Make 15% with no alpha: market up 10%, beta 1.5.', function (s) { return s.m === 10 && s.b === 1.5 && s.a === 0; }, 'No skill needed. The tide lifted a stronger lever.'],
        ['Keep that boat. Now the market falls 20%.', function (s) { return s.m === -20 && s.b === 1.5 && s.a === 0; }, 'Down 30%. The lever works in both directions.'],
        ['Make money while the market is down 20%.', function (s) { return s.m === -20 && s.a + s.b * s.m > 0; }, 'You had to stop following the tide and add something of your own. That is alpha.']],
      draw: function (g, s) {
        var f = s.a + s.b * s.m, k = 2.3, mid = 160, m = g.ez('m', s.m), v = g.ez('f', f), x1 = g.W * 0.3, x2 = g.W * 0.7; g.head('Market ' + pct(s.m, 0) + '   Your fund ' + pct(f, 1), f > 0 ? GREEN : f < 0 ? RED : WHITE);
        g.line([[20, mid], [g.W - 20, mid]], LINE, 1.5, true); g.text('0%', 30, mid - 7, 12);
        [[x1, m, CYAN, 'Market'], [x2, v, f >= 0 ? GREEN : RED, 'Your fund']].forEach(function (b) { var y = mid - b[1] * k; g.line([[b[0], mid], [b[0], y]], b[2], 3); g.rect(b[0] - 44, y - 5, 88, 12, b[2], 6); g.line([[b[0], y - 6], [b[0], y - 32], [b[0] + 24, y - 12]], b[2], 2.5); g.text(b[3], b[0], g.H - 12, 14); });
      }
    },
    ev: {
      s: { n: 0, a: [0], b: [0], A: 0, B: 0, w: 0 },
      push: [['Play 1 round', function (s) { SCENES.ev.go(s, 1); }], ['Play 100 rounds', function (s) { SCENES.ev.go(s, 100); }], ['Start again', function (s) { s.n = s.A = s.B = s.w = 0; s.a = [0]; s.b = [0]; }]],
      go: function (s, k) { times(k, function () { var rare = Math.random() < 0.1; s.A += rare ? -20 : 1; rare = Math.random() < 0.1; s.B += rare ? 20 : -1; if (rare) s.w++; s.n++; s.a.push(s.A); s.b.push(s.B); }); },
      goals: [
        ['Play a few single rounds first.', function (s) { return s.n >= 3; }, 'Game A usually feels better, because it wins 9 times out of 10.'],
        ['Now play at least 300 rounds.', function (s) { return s.n >= 300; }, 'Game B loses most rounds, yet it climbs about $1.10 a round on average. Game A sinks just as fast.']],
      draw: function (g, s) {
        var m = Math.max(30, Math.max.apply(null, s.a.concat(s.b).map(Math.abs))) * 1.1, N = Math.max(10, s.n), st = Math.ceil(s.n / 300) || 1, cut = function (l) { var o = []; l.forEach(function (v, i) { if (i % st === 0 || i === l.length - 1) o.push([i, v]); }); return o; };
        g.head(s.n + ' rounds.  A: ' + usd(s.A) + '   B: ' + usd(s.B)); g.plot({ x0: 0, x1: N, y0: -m, y1: m, fy: usd, curves: [{ pts: cut(s.a), c: PINK }, { pts: cut(s.b), c: GREEN }], dots: s.n ? [{ x: s.n, y: s.A, c: PINK, s: 'A' }, { x: s.n, y: s.B, c: GREEN, s: 'B' }] : [] });
      }
    },
    'at-least-one': {
      s: { p: 1, runs: 0, hit: 0, bad: [] }, slide: [['p', 'Chance of a crash each day', 0.5, 5, 0.5, pc]],
      push: [['Run 100 days', function (s) { SCENES['at-least-one'].go(s, 1); }], ['Run it 50 times', function (s) { SCENES['at-least-one'].go(s, 50); }]],
      changed: function (s) { s.runs = s.hit = 0; s.bad = []; },
      go: function (s, k) { times(k, function () { s.bad = []; times(100, function (d) { if (Math.random() < s.p / 100) s.bad.push(d); }); s.runs++; if (s.bad.length) s.hit++; }); },
      goals: [
        ['Run the system for 100 days.', function (s) { return s.runs >= 1; }, 'Each dot is a day. Red means it crashed. Run it again and you may get the opposite result.'],
        ['Do it at least 200 times, so luck evens out.', function (s) { return s.p === 1 && s.runs >= 200; }, 'It settles near 63%. Not 100%, and nowhere near 1%.'],
        ['Double the daily chance to 2% and run it 200 times again.', function (s) { return s.p === 2 && s.runs >= 200; }, 'Near 87%, not 126%. Chances like these never simply add up.']],
      draw: function (g, s) {
        g.head(s.runs ? s.hit + ' of ' + s.runs + ' runs had a crash: ' + pc(s.hit / s.runs * 100) : '100 days, nothing run yet');
        g.grid(100, 20, 20, 42, g.W - 40, g.H - 74, function (i) { return !s.runs ? [LINE, 1] : s.bad.indexOf(i) >= 0 ? [RED, 1] : [GREEN, 0.75]; }); g.text(s.runs ? 'Last run: ' + (s.bad.length ? s.bad.length + (s.bad.length > 1 ? ' crashes' : ' crash') : 'no crash') : 'Each dot is one day', g.W / 2, g.H - 10, 13.5);
      }
    },
    bayes: {
      s: { p: 0.1, a: 99, go: 0 }, slide: [['p', 'People who are ill', 0.1, 10, 0.1, pc], ['a', 'How often the test is right', 50, 99, 1, pc]],
      push: [['Test everyone', function (s) { s.go = 1; }]],
      goals: [
        ['Test all 1,000 people.', function (s) { return s.go; }, 'Pink is really ill. Amber is healthy, but told they are ill. Amber wins easily.'],
        ['Make the illness common enough that a positive test is right most of the time.', function (s) { return s.go && s.a === 99 && s.p > 1; }, 'The test did not change. Only the starting point did.'],
        ['Drop the test to 50% right.', function (s) { return s.go && s.a === 50; }, 'Now a positive result tells you nothing. You are back to the chance you started with.']],
      draw: function (g, s) {
        var ill = Math.round(s.p * 10), hit = Math.round(ill * s.a / 100), alarm = Math.round((1000 - ill) * (100 - s.a) / 100), real = s.p * s.a / (s.p * s.a + (100 - s.p) * (100 - s.a)) * 100;
        g.head(s.go ? 'Tested positive? You are ill with chance ' + pc(real) : ill + ' of 1,000 people ' + (ill === 1 ? 'is' : 'are') + ' ill');
        g.grid(1000, g.small ? 40 : 50, 12, 32, g.W - 24, g.H - 62, function (i) { var q = i * 389 % 1000; return q < ill ? [PINK, s.go && q >= hit ? 0.4 : 1] : s.go && q < ill + alarm ? [AMBER, 1] : ['#4a5688', 0.6]; });
        g.dot(g.W / 2 - 128, g.H - 15, 5, PINK); g.text('really ill', g.W / 2 - 116, g.H - 11, 13, SOFT, 'left'); g.dot(g.W / 2 + 8, g.H - 15, 5, AMBER); g.text('false alarm', g.W / 2 + 20, g.H - 11, 13, SOFT, 'left');
      }
    },
    edge: {
      s: { n: 0, v: 0, h: [[0, 0]] },
      push: [['Spin 10 times', function (s) { SCENES.edge.go(s, 10); }], ['Spin 10,000 times', function (s) { SCENES.edge.go(s, 10000); }], ['Start again', function (s) { s.n = s.v = 0; s.h = [[0, 0]]; }]],
      go: function (s, k) { var st = Math.max(1, k / 100); times(k, function (i) { s.v += Math.random() < 19 / 37 ? 1 : -1; s.n++; if ((i + 1) % st === 0) s.h.push([s.n, s.v]); }); },
      goals: [
        ['You are the casino. Take 30 bets of $1.', function (s) { return s.n >= 30; }, 'Up or down, it is mostly luck so far. The dashed line is your average edge.'],
        ['Now take at least 50,000 bets.', function (s) { return s.n >= 50000; }, 'The path hugs the dashed line. Luck is still there, but the edge has outgrown it.']],
      draw: function (g, s) {
        var e = 1 / 37, N = Math.max(30, s.n), lo = 0, hi = 0; s.h.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }); hi = Math.max(hi, e * N, 8) * 1.1; lo = Math.min(lo * 1.1, -hi * 0.25); g.head(n(s.n) + ' bets. Casino profit: ' + usd(s.v), s.v < 0 ? RED : WHITE);
        g.plot({ x0: 0, x1: N, y0: lo, y1: hi, fy: usd, curves: [{ f: function (x) { return e * x; }, c: AMBER, w: 2, dash: true }, { pts: s.h, c: CYAN, w: 2.6 }], dots: s.n ? [{ x: s.n, y: s.v, c: CYAN }] : [] });
      }
    },
    spread: {
      s: { cash: 0, inv: 0, mid: 1000, deals: 0, fell: 0 },
      push: [['A seller arrives', function (s) { s.cash -= s.mid - 5; s.inv++; s.deals++; }], ['A buyer arrives', function (s) { s.cash += s.mid + 5; s.inv--; s.deals++; }], ['Price falls 20 cents', function (s) { if (s.inv >= 3) s.fell = 1; s.mid = Math.max(500, s.mid - 20); }], ['Start again', function (s) { s.cash = s.inv = s.deals = s.fell = 0; s.mid = 1000; }]],
      goals: [
        ['Serve one seller and one buyer.', function (s) { return s.deals >= 2 && s.inv === 0; }, 'You own nothing, you guessed nothing, and you kept 10 cents.'],
        ['Now let sellers arrive until you hold 3 shares.', function (s) { return s.inv >= 3; }, 'You look a little richer, but now you care about the price. That is the risk of the job.'],
        ['Let the price fall while you hold them.', function (s) { return s.fell; }, 'One small move cost more than all the spreads you earned. Dealers rush to get rid of what they hold.']],
      draw: function (g, s) {
        var p = (s.cash + s.inv * s.mid) / 100, cx = g.W / 2, w = g.small ? 100 : 150; g.head('Profit so far: ' + usd(p, 2), p > 0 ? GREEN : p < 0 ? RED : WHITE);
        [[cx - w - 22, 'You buy at', s.mid - 5, CYAN], [cx + 22, 'You sell at', s.mid + 5, PINK]].forEach(function (b) { g.rect(b[0], 60, w, 74, b[3], 12); g.text(b[1], b[0] + w / 2, 86, 14, '#0a0f20'); g.text('$' + (b[2] / 100).toFixed(2), b[0] + w / 2, 115, 22, '#0a0f20', 'center', true); });
        g.text(s.inv === 0 ? 'You hold no shares' : s.inv > 0 ? 'You hold ' + s.inv + (s.inv > 1 ? ' shares' : ' share') : 'You owe ' + -s.inv + (s.inv < -1 ? ' shares' : ' share'), cx, 172, 15);
        times(Math.min(12, Math.abs(s.inv)), function (i) { g.rect(cx - Math.min(12, Math.abs(s.inv)) * 13 + i * 26 + 3, 190, 20, 40, s.inv > 0 ? AMBER : RED, 4); });
      }
    },
    adverse: {
      s: { k: 0, g: 5 }, slide: [['k', 'Traders who know more than you', 0, 60, 5, pc], ['g', 'What you gain from the others', 0, 20, 1, usd]],
      goals: [
        ['Keep the $5 gain. How many informed traders make you break even?', function (s) { return s.g === 5 && s.k === 20; }, 'Only 1 in 5. Four honest trades pay for one bad one.'],
        ['Now 40% are informed. Widen your prices until you make money again.', function (s) { return s.k === 40 && s.g >= 14; }, 'You need $14 instead of $5. This is why spreads jump when news is coming.']],
      draw: function (g, s) {
        var k = s.k / 100, p = (1 - k) * s.g - k * 20; g.head('Profit per trade: ' + usd(p, 2), p > 0.001 ? GREEN : p < -0.001 ? RED : AMBER);
        g.grid(20, 10, 20, 44, g.W - 40, 104, function (i) { return i < s.k / 5 ? [RED, 1] : [CYAN, 0.9]; }); g.text('Red traders know the real value. Each one costs you $20.', g.W / 2, 172, g.small ? 12 : 14);
        var x = g.W / 2, sc = (g.W / 2 - 30) / 20, v = g.ez('p', p); g.line([[x, 192], [x, 250]], SOFT, 1.5); g.rect(v < 0 ? x + v * sc : x, 206, Math.abs(v) * sc, 30, p >= 0 ? GREEN : RED, 5); g.text('losing', 40, g.H - 14, 13); g.text('earning', g.W - 44, g.H - 14, 13);
      }
    },
    call: {
      s: { S: 100, c: 5 }, drag: 'S', slide: [['S', 'Where the share ends', 60, 140, 1, usd], ['c', 'What Ben paid for the option', 1, 20, 1, usd]],
      goals: [
        ['Take the share to $120.', function (s) { return s.S === 120 && s.c === 5; }, 'Ana made 20% on $100. Ben made $15 on $5, which is 300%.'],
        ['Now crash it to $70 or lower.', function (s) { return s.S <= 70; }, 'Ana loses $30 or more. Ben walks away and loses only what he paid.'],
        ['Find the price where Ben breaks even.', function (s) { return s.S === 100 + s.c; }, 'The strike plus what he paid. At $100 he would have lost everything he put in.']],
      draw: function (g, s) {
        var ben = function (S) { return Math.max(S - 100, 0) - s.c; }, ana = function (S) { return S - 100; }, S = g.ez('S', s.S); g.head('Ana ' + usd(ana(s.S)) + '   Ben ' + usd(ben(s.S)));
        g.plot({ x0: 60, x1: 140, y0: -40, y1: 40, fx: usd, fy: usd, curves: [{ f: ana, c: VIOLET, w: 2, dash: true }, { f: ben, c: GREEN }], dots: [{ x: S, y: ana(S), c: VIOLET, s: Math.abs(ana(S) - ben(S)) > 9 ? 'Ana' : '' }, { x: S, y: ben(S), c: GREEN, s: 'Ben' }] });
      }
    },
    vol: {
      s: { v: 0, K: 100 }, drag: 'v', slide: [['v', 'Size of the move', 0, 60, 5, usd], ['K', 'Strike', 80, 120, 10, usd]],
      goals: [
        ['Make the calm share: a move of $10.', function (s) { return s.v === 10 && s.K === 100; }, 'It pays $10 or nothing, so $5 on average.'],
        ['Now the wild one: a move of $40.', function (s) { return s.v === 40 && s.K === 100; }, '$20 on average. The fall got worse too, but the option still pays zero there, never less.'],
        ['Set the strike to $120. Find a move that makes this option worth something.', function (s) { return s.K === 120 && s.v > 20; }, 'Only a move beyond $20 brings it to life. Far-away strikes are bets on wildness.']],
      draw: function (g, s) {
        var up = Math.max(100 + s.v - s.K, 0), dn = Math.max(100 - s.v - s.K, 0), v = g.ez('v', s.v), y = function (p) { return 152 - (p - 100) * 1.75; }, x0 = 34, x1 = g.W * 0.5, yk = y(g.ez('K', s.K)); g.head('The option is worth ' + usd((up + dn) / 2, 1) + ' on average', GREEN);
        g.line([[x0, y(100)], [x1, y(100 + v)]], GREEN, 3); g.line([[x0, y(100)], [x1, y(100 - v)]], RED, 3); g.line([[x0, yk], [x1 + 10, yk]], AMBER, 1.5, true); g.text('strike', x0 + 4, yk - 6, 12, AMBER, 'left'); g.dot(x0, y(100), 7, WHITE);
        [[100 + v, 100 + s.v, up, GREEN], [100 - v, 100 - s.v, dn, RED]].forEach(function (o, i) { var yy = y(o[0]); g.dot(x1, yy, 8, o[3]); if (s.v || !i) g.text('$' + o[1] + (g.small ? ': pays ' : '  →  option pays ') + usd(o[2]), x1 + 18, yy + (s.v ? (i ? 12 : -2) : 5), g.small ? 13 : 16, WHITE, 'left', true); });
      }
    },
    sharpe: {
      s: { L: 1 }, drag: 'L', slide: [['L', 'Money in fund B, as a multiple of your own', 0, 4, 0.5, function (v) { return n(v, 1) + '×'; }]],
      goals: [
        ['Borrow to put twice your money in fund B.', function (s) { return s.L === 2; }, '18% a year with a swing of 20%. Almost A\'s return for half of A\'s risk.'],
        ['Stretch B until it is as risky as A.', function (s) { return s.L === 4; }, '34% against A\'s 20%, for the same swing. The steeper line wins at every level of risk.']],
      draw: function (g, s) {
        var L = g.ez('L', s.L); g.head('Your mix: return ' + pc(2 + 8 * s.L) + ', swing ' + pc(10 * s.L));
        g.plot({ x0: 0, x1: 44, y0: 0, y1: 40, fx: pc, fy: pc, curves: [{ f: function (x) { return 2 + 0.45 * x; }, c: PINK, w: 2, dash: true }, { f: function (x) { return 2 + 0.8 * x; }, c: GREEN, w: 2, dash: true }], dots: [{ x: 40, y: 20, c: PINK, s: 'Fund A' }, { x: 10 * L, y: 2 + 8 * L, c: GREEN, s: 'You' }] });
        g.text('swing →', g.R, g.H - 4, 11.5, SOFT, 'right');
      }
    },
    kelly: {
      s: { x: 0 }, drag: 'x', slide: [['x', 'Share of your money on each flip', 0, 100, 5, pc]],
      goals: [
        ['The coin favours you. Bet everything, every time.', function (s) { return s.x === 100; }, 'One loss and it is over. Winning 6 of 10 flips did not help.'],
        ['Try half your money each time.', function (s) { return s.x === 50; }, 'Down to about $71, with more wins than losses.'],
        ['Find the top of the hill.', function (s) { return s.x === 20; }, 'Betting 20%, exactly your edge: 60 minus 40. Going past the top adds risk and takes money away.']],
      draw: function (g, s) {
        var x = g.ez('x', s.x); g.head('$100 becomes ' + usd(run(s.x)) + ' after 6 wins and 4 losses', run(s.x) >= 100 ? GREEN : RED);
        g.plot({ x0: 0, x1: 100, y0: 0, y1: 140, fx: pc, fy: usd, curves: [{ f: function () { return 100; }, c: SOFT, w: 1.5, dash: true }, { f: run, c: CYAN }], dots: [{ x: x, y: run(x), c: run(s.x) >= 100 ? GREEN : RED }] });
      }
    }
  };

  // For lessons the AI writes: hide the last bar and let the learner guess it first.
  function guessBar(v) {
    if (!v || v.kind !== 'bar') return null;
    var k = Math.min((v.labels || []).length, (v.values || []).length), vals = (v.values || []).slice(0, k);
    if (k < 3 || k > 6 || vals.some(function (x) { return !(x >= 0) || !isFinite(x); })) return null;
    var max = Math.max.apply(null, vals), last = vals[k - 1], cap = +(max * 1.5).toPrecision(2), step = +(cap / 100).toPrecision(1), sg = /^[$£€₹¥]$/.test(v.series_name || ''), show = function (x) { return sg ? v.series_name + n(x, 2) : n(x, 2) + (v.series_name === '%' ? '%' : ''); };
    if (!(max > 0)) return null;
    var cut = function (t) { t = String(t); return t.length > 15 ? t.slice(0, 14) + '…' : t; };
    return {
      s: { q: 0, open: 0 }, title: v.title, slide: [['q', 'Your guess for “' + v.labels[k - 1] + '”', 0, cap, step, show]], push: [['Show the real bar', function (s) { s.open = 1; }]],
      goals: [['One bar is missing. Slide it to where you think it belongs, then check.', function (s) { return s.open; }, 'The real value is ' + show(last) + '. Did it surprise you?']],
      draw: function (g, s) { g.bars(vals.map(function (x, i) { var hid = i === k - 1 && !s.open; return { l: cut(v.labels[i]), v: hid ? s.q : x, s: hid ? '?' : show(x), c: hid ? AMBER : i === k - 1 ? GREEN : CYAN }; }), cap); }
    };
  }
  function find(lesson) { return (lesson.core && SCENES[lesson.key]) || guessBar(lesson.visual); }

  /* ---------------- player ---------------- */
  // keep: an object the caller holds on to, so the scene survives a redraw. onDone runs when every mission is complete.
  function mount(host, sc, keep, onDone) {
    if (!keep.s) { keep.s = JSON.parse(JSON.stringify(sc.s)); keep.at = 0; keep.say = ''; }
    var s = keep.s, sl = sc.slide || [], ps = sc.push || [];
    host.innerHTML = '<div class="stage">' + (sc.title ? '<div class="sttl">' + esc(sc.title) + '</div>' : '') + '<canvas role="img" aria-label="Interactive picture. Use the controls below it."></canvas><div class="ctl">' +
      sl.map(function (d, i) { return '<label><span>' + esc(d[1]) + '</span><input type="range" data-sl="' + i + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '"><b></b></label>'; }).join('') +
      (ps.length ? '<div class="psh">' + ps.map(function (p, i) { return '<button type="button" data-p="' + i + '">' + esc(p[0]) + '</button>'; }).join('') + '</div>' : '') + '</div></div><div class="msn" aria-live="polite"></div>';
    var cv = host.querySelector('canvas'), ctx = cv.getContext('2d'), still = !!(global.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches), g, wide = 0, queued = false, last = 0;
    function size() {
      var w = host.clientWidth || 600; if (w === wide) return; wide = w;
      var W = w < 520 ? 360 : 720, H = 300, d = Math.min(3, (global.devicePixelRatio || 1)) * w / W;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.aspectRatio = W + '/' + H; ctx.setTransform(d, 0, 0, d, 0, 0); g = kit(ctx, W, H, still);
    }
    function paint() { queued = false; if (!cv.isConnected) return; size(); var now = performance.now(); g.step = 1 - Math.exp(-Math.min(250, now - last) / 95); last = now; g.busy = false; ctx.clearRect(0, 0, g.W, g.H); sc.draw(g, s); if (g.busy) ask(); }
    function ask() { if (!queued) { if (!g || !g.busy) last = performance.now() - 16; queued = true; requestAnimationFrame(paint); } }
    function mission() {
      var G = sc.goals, i = keep.at;
      host.querySelector('.msn').innerHTML = '<div class="pips">' + G.map(function (x, k) { return '<i class="' + (k < i ? 'on' : k === i ? 'cur' : '') + '"></i>'; }).join('') + '</div>' +
        (keep.say ? '<p class="got">✓ ' + esc(keep.say) + '</p>' : '') + (i < G.length ? '<p class="do"><b>' + (i ? 'Next' : 'Try this') + '</b> ' + esc(G[i][0]) + '</p>' : '');
    }
    function labels() { sl.forEach(function (d, i) { var r = host.querySelector('[data-sl="' + i + '"]'); r.value = s[d[0]]; r.nextElementSibling.textContent = (d[5] || n)(s[d[0]]); r.setAttribute('aria-valuetext', r.nextElementSibling.textContent); }); }
    function moved() { labels(); if (keep.at < sc.goals.length && sc.goals[keep.at][1](s)) { keep.say = sc.goals[keep.at][2]; keep.at++; mission(); if (keep.at === sc.goals.length && onDone) onDone(); } ask(); }
    function set(k, v) { if (s[k] === v) return; s[k] = v; if (sc.changed) sc.changed(s); moved(); }
    sl.forEach(function (d, i) { host.querySelector('[data-sl="' + i + '"]').addEventListener('input', function () { set(d[0], +this.value); }); });
    ps.forEach(function (p, i) { host.querySelector('[data-p="' + i + '"]').addEventListener('click', function () { p[1](s); moved(); }); });
    var dr = sc.drag && sl.filter(function (d) { return d[0] === sc.drag; })[0];
    if (dr) {
      cv.className = 'drag';
      var at = function (e) { var b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * g.W, f = Math.max(0, Math.min(1, (x - g.L) / (g.R - g.L))); set(dr[0], +(dr[2] + Math.round(f * (dr[3] - dr[2]) / dr[4]) * dr[4]).toFixed(4)); };
      cv.addEventListener('pointerdown', function (e) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} at(e); });
      cv.addEventListener('pointermove', function (e) { if (e.buttons) at(e); });
    }
    if (global.ResizeObserver) new ResizeObserver(ask).observe(host);
    labels(); mission(); size(); paint();
  }

  var CSS = '\
.stage{border:1px solid #232c52;border-radius:16px;background:radial-gradient(120% 90% at 50% 0,#141b3a 0,#070b18 70%);padding:10px 12px 14px;margin:0 0 12px}\
.stage canvas{display:block;width:100%;height:auto}.stage canvas.drag{cursor:ew-resize;touch-action:pan-y}.stage .sttl{text-align:center;font-weight:600;color:#eceffc;padding:4px 0}\
.stage .ctl{display:grid;gap:10px;padding:8px 6px 0}.stage label{display:grid;grid-template-columns:minmax(110px,38%) 1fr 78px;gap:12px;align-items:center;font-size:14px;color:#c9d0ea}\
.stage label b{text-align:right;color:#eceffc;font-variant-numeric:tabular-nums}.stage input[type=range]{width:100%;padding:0;margin:0;border:0;background:none;box-shadow:none;accent-color:#5fe7ff;height:24px}\
@media (max-width:520px){.stage label{grid-template-columns:1fr auto;gap:2px 12px}.stage label input[type=range]{grid-column:1/-1;grid-row:2}}\
.stage .psh{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.stage .psh button{border:1px solid #3a4574;background:#141b38;color:#eceffc;border-radius:999px;padding:9px 16px}.stage .psh button:hover{border-color:#5fe7ff}.stage .psh button:first-child{background:#5fe7ff;border-color:#5fe7ff;color:#07101c}\
.msn{min-height:84px;margin:0 0 6px}.msn .pips{display:flex;gap:6px;margin:0 0 8px}.msn .pips i{width:22px;height:4px;border-radius:2px;background:#232c52}.msn .pips i.on{background:#5dffa8}.msn .pips i.cur{background:#5fe7ff}\
.sc .msn p{margin:0 0 8px;font-size:16px;line-height:1.5}.sc .msn .got{color:#b9f5d9}.sc .msn .do b{color:#5fe7ff;margin-right:4px}\
';
  global.SGScenes = { SCENES: SCENES, find: find, mount: mount, CSS: CSS };
})(typeof window !== 'undefined' ? window : globalThis);
