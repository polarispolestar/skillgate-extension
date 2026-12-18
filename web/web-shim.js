/* SkillGate website: stands in for the Chrome extension APIs, so the extension's own pages,
   AI tutor (background.js) and question bank run as a normal website.
   Progress is saved in this browser's localStorage. Sites are not locked on the web. */
(function () {
  window.SG_WEB = true;
  var P = 'sg:';
  var msgListeners = [], changeListeners = [], alarmListeners = [], pending = [], alarms = {};
  function read(store, k) { try { var v = store.getItem(P + k); return v == null ? undefined : JSON.parse(v); } catch (e) { return undefined; } }
  function keysOf(k, store) {
    if (k == null) return Object.keys(store).filter(function (x) { return x.indexOf(P) === 0; }).map(function (x) { return x.slice(P.length); });
    if (typeof k === 'object' && !Array.isArray(k)) return Object.keys(k);
    return [].concat(k);
  }
  function area(store, notify) {
    return {
      get: async function (k) { var o = {}; keysOf(k, store).forEach(function (x) { var v = read(store, x); if (v !== undefined) o[x] = v; }); return o; },
      set: async function (o) {
        var ch = {};
        Object.keys(o).forEach(function (k) { var old = read(store, k); store.setItem(P + k, JSON.stringify(o[k])); ch[k] = { oldValue: old, newValue: JSON.parse(JSON.stringify(o[k])) }; });
        if (notify) fire(ch);
      },
      remove: async function (k) { [].concat(k).forEach(function (x) { store.removeItem(P + x); }); }
    };
  }
  function fire(ch) { changeListeners.forEach(function (f) { try { f(ch, 'local'); } catch (e) { console.error(e); } }); }
  window.addEventListener('storage', function (e) { // changes made in another tab
    if (!e.key || e.key.indexOf(P) !== 0) return;
    var ch = {}; ch[e.key.slice(P.length)] = { oldValue: e.oldValue && JSON.parse(e.oldValue), newValue: e.newValue && JSON.parse(e.newValue) }; fire(ch);
  });

  function deliver(msg, cb, resolve) {
    var done = false, async = false;
    function respond(r) { if (done) return; done = true; if (cb) setTimeout(function () { cb(r); }, 0); resolve(r); }
    msgListeners.forEach(function (l) { if (l(msg, { id: 'web' }, respond) === true) async = true; });
    if (!async) respond(undefined);
  }
  var noop = function () {}, ok = function () { return Promise.resolve(); }, ev = { addListener: noop, removeListener: noop };
  function here(u) { return location.pathname.split('/').pop() || 'index.html'; }

  window.chrome = {
    storage: { local: area(localStorage, true), session: area(sessionStorage, false), onChanged: { addListener: function (f) { changeListeners.push(f); } } },
    runtime: {
      id: 'web', lastError: null,
      getURL: function (x) { return x; },
      getManifest: function () { return { version: 'web', permissions: [] }; },
      reload: function () { location.reload(); },
      getPlatformInfo: ok, getContexts: function () { return Promise.resolve([]); },
      onInstalled: ev, onStartup: ev,
      onMessage: { addListener: function (f) { msgListeners.push(f); var q = pending; pending = []; q.forEach(function (p) { deliver(p[0], p[1], p[2]); }); } },
      sendMessage: function (msg, cb) {
        return new Promise(function (resolve) {
          if (!msgListeners.length) pending.push([msg, cb, resolve]); // the tutor module is still loading
          else deliver(msg, cb, resolve);
        });
      }
    },
    tabs: {
      create: function (o) { // the extension opens pages in new tabs; the website just navigates
        var u = (o && o.url) || '', target = u.split('?')[0];
        if (target === here()) return Promise.resolve();
        if (/^quickstart\.html/.test(u) && here() === 'index.html') return Promise.resolve(); // the home page has its own start button
        location.href = u; return Promise.resolve();
      },
      query: function () { return Promise.resolve([]); }, reload: ok
    },
    permissions: { request: function () { return Promise.resolve(true); }, contains: function () { return Promise.resolve(false); }, onRemoved: ev },
    scripting: { getRegisteredContentScripts: function () { return Promise.resolve([]); }, registerContentScripts: ok, unregisterContentScripts: ok },
    action: { setBadgeText: ok, setBadgeBackgroundColor: ok, setTitle: ok },
    notifications: {
      create: function (id, o) { try { if (window.Notification && Notification.permission === 'granted') new Notification(o.title, { body: o.message }); } catch (e) {} },
      clear: noop, onClicked: ev
    },
    alarms: {
      create: function (name, o) {
        if (alarms[name]) { clearTimeout(alarms[name].t); clearInterval(alarms[name].i); }
        var a = alarms[name] = { name: name, scheduledTime: o.when || Date.now() + (o.periodInMinutes || 1) * 60000 };
        var run = function () { a.scheduledTime = Date.now() + (o.periodInMinutes || 0) * 60000; alarmListeners.forEach(function (f) { f({ name: name }); }); };
        a.t = setTimeout(function () { run(); if (o.periodInMinutes) a.i = setInterval(run, o.periodInMinutes * 60000); }, Math.max(0, a.scheduledTime - Date.now()));
      },
      get: function (n) { return Promise.resolve(alarms[n] ? { name: n, scheduledTime: alarms[n].scheduledTime } : undefined); },
      onAlarm: { addListener: function (f) { alarmListeners.push(f); } }
    },
    offscreen: { createDocument: function () { return Promise.reject(new Error('Chrome\'s built-in AI is not available in this browser. Use Chrome 148 or newer, or the Claude option in Full setup.')); } }
  };
})();
