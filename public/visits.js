/* Counts visits with GoatCounter: no cookies, and nothing that identifies a person.
   To leave your own visits out, run localStorage.setItem('skipgc','t') once in the console. */
(function () {
  var site = document.currentScript.dataset.site;
  var skip = false;
  try { skip = localStorage.getItem('skipgc') === 't'; } catch (e) {}
  if (!site || skip || navigator.webdriver || navigator.globalPrivacyControl || window.top !== window) return;

  function send(path, event, everyTime) {
    var q = new URLSearchParams({ p: path, t: document.title, r: event ? '' : document.referrer, e: event, s: screen.width, b: 0, rnd: Math.random().toString(36).slice(2, 7) });
    if (everyTime) q.set('ns', 'true');
    navigator.sendBeacon('https://lensortech.goatcounter.com/count?' + q);
  }
  function count() {
    send('/' + site + location.pathname, false, true);
    send('views-' + site, true, true);
    try { if (sessionStorage.getItem('counted')) return; sessionStorage.setItem('counted', '1'); } catch (e) {}
    send('visitors-' + site, true, false);
  }
  if (document.visibilityState === 'visible') count();
  else document.addEventListener('visibilitychange', function seen() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', seen);
    count();
  });
  addEventListener('appinstalled', function () { send('installs-' + site, true, true); });
})();
