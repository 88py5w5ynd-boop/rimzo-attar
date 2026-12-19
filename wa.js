/* لينكات واتساب — نفس اللي كان بيعمله app.js، من غير تحميل three.js */
(function () {
  var WA = (document.body.getAttribute('data-wa') || '201000000000').replace(/\D/g, '');
  function L(t) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t); }
  function set(el, href) {
    el.setAttribute('href', href);
    el.setAttribute('target', '_blank');
    el.setAttribute('rel', 'noopener');
  }
  document.querySelectorAll('[data-order]').forEach(function (el) {
    set(el, L('سلام، عايز أطلب ' + el.getAttribute('data-order') + ' من عطّار.'));
  });
  var m = document.getElementById('wa-main');
  if (m) set(m, L('سلام، عايز أعرف المتاح عند عطّار.'));
  var h = document.getElementById('wa-hero');
  if (h) set(h, L('سلام، عايز أعرف المتاح عند عطّار.'));
})();
