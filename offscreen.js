/* Hidden page that runs Chrome's built-in AI for the background worker. */
chrome.runtime.onMessage.addListener(function (msg, sender, send) {
  if (!msg || msg.target !== 'sg-offscreen') return false;
  SGLocal.run(msg.req).then(function (data) { send({ ok: true, data: data }); },
                            function (err) { send({ ok: false, error: (err && err.message) || String(err) }); });
  return true;
});
