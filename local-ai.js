/* SkillGate free mode: Chrome's built-in on-device model (Prompt API, Chrome 138+ in extensions).
   Free, offline after the first download, no API key. Shared by the background worker,
   the hidden offscreen page and the Setup page. */
(function (g) {
  var LANGS = { English: 'en', Spanish: 'es', Japanese: 'ja', German: 'de', French: 'fr' };

  function api() { return typeof g.LanguageModel !== 'undefined' ? g.LanguageModel : null; }

  // 'unavailable' | 'downloadable' | 'downloading' | 'available' | 'unsupported' (Chrome too old)
  async function status() {
    var LM = api(); if (!LM) return 'unsupported';
    try { return await LM.availability({ expectedOutputs: [{ type: 'text', languages: ['en'] }] }); }
    catch (e) { return 'unavailable'; }
  }

  function langOf(name) { return LANGS[name] || 'en'; }

  // Must be called from a click the first time, so Chrome may download the model.
  async function enable(onProgress) {
    var LM = api(); if (!LM) throw new Error('This Chrome version has no built-in AI. Update Chrome.');
    var s = await LM.create({
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
      monitor: function (m) { m.addEventListener('downloadprogress', function (e) { if (onProgress) onProgress(e.loaded); }); }
    });
    var out = await s.prompt('Reply with the word OK.');
    s.destroy();
    return out;
  }

  // One structured call: returns parsed JSON matching `schema`.
  async function run(req) {
    var LM = api(); if (!LM) throw new Error('Chrome\'s built-in AI is not available here.');
    var lang = langOf(req.language);
    var system = req.system + (lang === 'en' && req.language && req.language !== 'English'
      ? '\nWrite in English (the on-device model cannot write ' + req.language + ').' : '') +
      '\nReply only with JSON that matches the required format.';
    var opts = {
      initialPrompts: [{ role: 'system', content: system }],
      expectedInputs: [{ type: 'text', languages: ['en', lang] }],
      expectedOutputs: [{ type: 'text', languages: [lang] }]
    };
    var key = lang + '|' + system, reused = warm.has(key);
    busy++; clearTimeout(idleTimer);
    try {
      try { return await ask(LM, key, opts, req); }
      catch (e) {
        drop(key);
        if (!reused || (e && e.slow)) throw e;
        return await ask(LM, key, opts, req); // the warm session had gone stale: start a new one
      }
    } finally {
      busy--;
      if (!busy) { clearTimeout(idleTimer); idleTimer = setTimeout(function () { Array.from(warm.keys()).forEach(drop); }, IDLE_MS); }
    }
  }

  /* Loading the model and reading the instructions is slow, so keep one warm session per set of
     instructions and clone it for each call. Released after a few idle minutes to free GPU memory. */
  var warm = new Map(), busy = 0, idleTimer = null, IDLE_MS = 3 * 60000, LIMIT_MS = 75000;
  function drop(key) {
    var p = warm.get(key); warm.delete(key);
    if (p) p.then(function (s) { s.destroy(); }).catch(function () {});
  }
  async function ask(LM, key, opts, req) {
    if (!warm.has(key)) warm.set(key, LM.create(opts));
    var base = await warm.get(key), session = await base.clone();
    var stop = new AbortController(), late = false, t = setTimeout(function () { late = true; stop.abort(); }, LIMIT_MS);
    try { return JSON.parse(await session.prompt(req.user, { responseConstraint: req.schema, omitResponseConstraintInput: false, signal: stop.signal })); }
    catch (e) {
      if (!late) throw e;
      var err = new Error('The on-device AI took too long and was stopped. Please try again.'); err.slow = true; throw err;
    } finally { clearTimeout(t); session.destroy(); }
  }

  g.SGLocal = { status: status, enable: enable, run: run, langOf: langOf };
})(globalThis);
