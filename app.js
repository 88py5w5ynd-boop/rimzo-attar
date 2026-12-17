/* عطّار — حركة الصفحة */
(function () {
  'use strict';

  var WA = '201000000000'; // رقم تجريبي — بيتغيّر برقم العميل
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- روابط الطلب ---------- */
  function waLink(item) {
    var text = 'مساء الخير، عايز أطلب من عطّار:\n' + item + '\nالكمية: ١';
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-order]'), function (a) {
    a.href = waLink(a.getAttribute('data-order'));
    a.target = '_blank';
    a.rel = 'noopener';
  });

  /* ---------- ظهور العناصر ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -2% 0px', threshold: 0.05 });
    Array.prototype.forEach.call(revealEls, function (el) { io.observe(el); });
  } else {
    Array.prototype.forEach.call(revealEls, function (el) { el.classList.add('in'); });
  }

  /* ---------- عناصر الحركة ---------- */
  var hero = document.querySelector('.hero');
  var curtainL = document.querySelector('.curtain__l');
  var curtainR = document.querySelector('.curtain__r');
  var heroCopy = document.querySelector('.hero__copy');
  var heroHint = document.querySelector('.hero__hint');
  var heroBottle = document.querySelector('.hero__bottle');
  var pelmet = document.querySelector('.curtain__pelmet');
  var fringe = document.querySelector('.curtain__fringe');
  var seam = document.querySelector('.curtain__seam');

  var layers = document.querySelector('.layers');
  var lc1 = document.querySelector('.lc1');
  var lc2 = document.querySelector('.lc2');
  var lc3 = document.querySelector('.lc3');

  var shelf = document.querySelector('.shelf');
  var shelfScene = document.querySelector('.shelf__scene');

  var ticking = false;

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function update() {
    ticking = false;
    var vh = window.innerHeight;

    /* الستارة: بتتفتح مع السكرول جوه الهيرو */
    if (hero && curtainL && !reduce) {
      var hr = hero.getBoundingClientRect();
      var hp = clamp01(-hr.top / (hr.height - vh || 1));
      var open = clamp01(hp * 1.25);
      var shift = open * 62;
      curtainL.style.transform = 'translateX(' + (-shift) + '%) skewY(' + (open * 1.5) + 'deg)';
      curtainR.style.transform = 'translateX(' + shift + '%) skewY(' + (-open * 1.5) + 'deg)';
      if (seam) { seam.style.opacity = String(clamp01(1 - open * 2.6)); }
      if (pelmet) { pelmet.style.transform = 'translateY(' + (-open * 60) + 'px)'; }
      if (fringe) { fringe.style.transform = 'translateY(' + (-open * 60) + 'px)'; }
      if (heroCopy) {
        heroCopy.style.opacity = String(1 - open * 1.35);
        heroCopy.style.transform = 'translateY(' + (-open * 40) + 'px) scale(' + (1 + open * 0.06) + ')';
      }
      if (heroHint) heroHint.style.opacity = String(clamp01(1 - open * 2.4));
      if (heroBottle) {
        heroBottle.style.transform = 'translateY(' + (-open * 18) + 'px) scale(' + (1 + open * 0.16) + ')';
        heroBottle.style.opacity = String(clamp01(0.35 + open * 1.1));
      }
    }

    /* الطبقات: بتفصل مع السكرول */
    if (layers && lc1) {
      var lr = layers.getBoundingClientRect();
      var lp = clamp01(-lr.top / (lr.height - vh || 1));
      var sp = clamp01((lp - 0.12) / 0.6);
      var wide = window.innerWidth >= 760;
      var up = wide ? 74 : 52, dn = wide ? 86 : 58;
      lc1.style.transform = 'translateY(' + (-sp * up) + 'px)';
      lc2.style.transform = 'translateY(' + (sp * 6) + 'px)';
      lc3.style.transform = 'translateY(' + (sp * dn) + 'px)';
      layers.classList.toggle('is-open', sp > 0.45);
    }

    /* الرف: بارالاكس (ديسكتوب بس) */
    if (shelf && shelfScene && window.innerWidth >= 760) {
      var sr = shelf.getBoundingClientRect();
      var sp2 = clamp01((vh - sr.top) / (vh + sr.height));
      shelfScene.style.transform = 'scale(1.08) translateY(' + ((sp2 - 0.5) * -4) + '%) translateX(' + ((sp2 - 0.5) * 2) + '%)';
    }
  }

  function onScroll() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  /* ---------- شمّ الزجاجة ---------- */
  var sniffBtn = document.getElementById('sniffBtn');
  var sniffPanel = document.getElementById('sniffPanel');
  if (sniffBtn && sniffPanel) {
    sniffBtn.addEventListener('click', function () {
      var open = sniffPanel.classList.toggle('is-open');
      sniffBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      sniffBtn.textContent = open ? 'اقفل الزجاجة' : 'شمّ الزجاجة';
    });
  }
})();
