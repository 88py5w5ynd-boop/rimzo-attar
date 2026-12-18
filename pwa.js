/* عطّار — تحويل الموقع لتطبيق (PWA)
   1) بيسجّل الـservice worker عشان الصفحة تشتغل أوفلاين
   2) بيورّي زرار/تعليمات التثبيت على الموبايل بس
   لو مش عايز شريط التثبيت خالص، امسح بلوك «شريط التثبيت» تحت. */
(() => {
  const doc = document.documentElement;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.navigator.standalone === true;
  if (isStandalone) doc.classList.add('is-standalone');

  /* ---------------- service worker ---------------- */
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // أول تثبيت مش محتاج ريلود، التحديث اللي بعده محتاج
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
    });
  }

  /* ---------------- شريط التثبيت ---------------- */
  const chip = document.getElementById('install');
  if (!chip) return;

  const btn = document.getElementById('install-btn');
  const txt = document.getElementById('install-txt');
  const closeBtn = document.getElementById('install-x');
  const KEY = 'attar.install.dismissed';
  const SNOOZE = 30 * 24 * 60 * 60 * 1000; // شهر

  const dismissed = () => {
    const v = Number(localStorage.getItem(KEY) || 0);
    return v === 1 || (v && Date.now() - v < SNOOZE);
  };
  const hide = (remember) => {
    chip.hidden = true;
    chip.classList.remove('is-in');
    if (remember) {
      try {
        localStorage.setItem(KEY, remember === 'forever' ? '1' : String(Date.now()));
      } catch (e) {}
    }
  };

  if (isStandalone || dismissed()) return;

  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isOtherIOSBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua);
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  let promptEvent = null;
  let visible = false;

  const show = (mode) => {
    if (visible) return;
    visible = true;
    if (mode === 'ios') {
      if (txt) {
        txt.innerHTML =
          'التثبيت على الآيفون: زرار <b>المشاركة</b> تحت ⤴ بعدين <b>«إضافة إلى الشاشة الرئيسية»</b>.';
      }
      if (btn) btn.hidden = true;
    } else if (txt) {
      txt.textContent = 'ثبّت «عطّار» على شاشتك — تفتح زي التطبيق، وبدون شريط المتصفح.';
    }
    chip.hidden = false;
    requestAnimationFrame(() => chip.classList.add('is-in'));
  };

  const arm = (mode) => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      show(mode);
    };
    const timer = setTimeout(go, 7000);
    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollY > 220) {
          clearTimeout(timer);
          go();
        }
      },
      { passive: true }
    );
  };

  // آيفون: مفيش beforeinstallprompt، فالتعليمات هي الطريق
  const iosSafari = isIOS && !isOtherIOSBrowser;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptEvent = e;
    if (iosSafari) return;
    if (coarse || window.innerWidth < 900) arm('prompt');
  });

  window.addEventListener('appinstalled', () => hide('forever'));

  if (closeBtn) closeBtn.addEventListener('click', () => hide(true));

  if (btn) {
    btn.addEventListener('click', async () => {
      if (!promptEvent) return;
      btn.disabled = true;
      promptEvent.prompt();
      try {
        await promptEvent.userChoice;
      } catch (e) {}
      promptEvent = null;
      hide(true);
    });
  }

  // آيفون: مفيش زرار تثبيت من المتصفح، فبنشرح الخطوات
  if (iosSafari && (coarse || window.innerWidth < 900)) {
    arm('ios');
  }
})();
