/* عطّار — سكربت صغير: تبويبات الطبقات، وتنضيف أي service worker قديم. */
(function () {
  'use strict';

  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    var tabs = Array.prototype.slice.call(group.querySelectorAll('[role="tab"]'));
    function pick(tab) {
      tabs.forEach(function (t) {
        var panel = document.getElementById(t.getAttribute('data-panel'));
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
        if (panel) { panel.hidden = !on; }
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowLeft') { n = tabs[(i + 1) % tabs.length]; }
        if (e.key === 'ArrowRight') { n = tabs[(i - 1 + tabs.length) % tabs.length]; }
        if (n) { e.preventDefault(); n.focus(); pick(n); }
      });
    });
  });

  /* النسخة القديمة من الموقع كانت PWA؛ نشيل أي كاش قديم علشان الجديد يظهر فورًا. */
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (rs) {
        rs.forEach(function (r) { r.unregister(); });
      }).catch(function () {});
    }
    if (window.caches && caches.keys) {
      caches.keys().then(function (ks) {
        ks.forEach(function (k) { caches.delete(k); });
      }).catch(function () {});
    }
  } catch (e) {}
})();
