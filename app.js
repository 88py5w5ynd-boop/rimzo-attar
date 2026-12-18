/* عطّار — v3 : لوحة WebGL واحدة، خمسة مشاهد 3D */
const root = document.documentElement;
/* رقم واتساب الدكانة — مكان واحد بس. غيّره هنا وفي data-wa في index.html */
const WA = (document.body.dataset.wa || '201000000000').replace(/\D/g, '');
const waDisplay = (n) => {
  const d = n.replace(/^20/, '');
  return d.length === 10 ? `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : n;
};

/* ---------------- UI ---------------- */
const waLink = (txt) => `https://wa.me/${WA}?text=${encodeURIComponent(txt)}`;

document.querySelectorAll('[data-order]').forEach((el) => {
  el.setAttribute('href', waLink(`أهلاً عطّار، عايز أطلب ${el.dataset.order}.`));
  el.setAttribute('target', '_blank');
  el.setAttribute('rel', 'noopener');
});
const waMain = document.getElementById('wa-main');
if (waMain) waMain.setAttribute('href', waLink('أهلاً عطّار، عايز أعرف المتاح من الدفعة ٤٢.'));

const waNum = document.getElementById('wa-num');
if (waNum) waNum.textContent = waDisplay(WA);

/* ---------------- topbar + القسم الحالي ---------------- */
const topbar = document.querySelector('.topbar');
const navLinks = Array.from(document.querySelectorAll('.nav a[href^="#"]'));
const navTargets = navLinks
  .map((a) => document.querySelector(a.getAttribute('href')))
  .filter(Boolean);

if (topbar) {
  const onScroll = () => topbar.classList.toggle('is-stuck', window.scrollY > 6);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

if (navTargets.length && 'IntersectionObserver' in window) {
  const seen = new Map();
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => seen.set(e.target, e.intersectionRatio));
      let best = null;
      let bestR = 0;
      seen.forEach((r, el) => {
        if (r > bestR) {
          bestR = r;
          best = el;
        }
      });
      navLinks.forEach((a) => {
        const on = best && a.getAttribute('href') === '#' + best.id;
        if (on) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    },
    { threshold: [0, 0.15, 0.35, 0.6, 0.85], rootMargin: '-72px 0px -40% 0px' }
  );
  navTargets.forEach((t) => io.observe(t));
}

/* ---------------- env ---------------- */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 900px)').matches;
const qs = new URLSearchParams(location.search).get('q');
const hq = qs === 'low' ? false : !small;
const PR = Math.min(window.devicePixelRatio || 1, small ? 1.6 : 2);
const PAPER = 0xefe9dc;

/* خلفية مشهد الـ3D — بتتغير مع اتجاه التصميم من CSS (--scene-bg) */
const sceneBG = (name) => {
  let v = '';
  try { v = getComputedStyle(root).getPropertyValue(name || '--scene-bg').trim(); } catch (e) { v = ''; }
  return v || '#efe9dc';
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

/* نفس مقياس الرسم في كل سكشن: المشهد بيتظبط على مقاس الـstage */
/* تكبير المشهد لكل اتجاه تصميم: --scene-zoom في CSS (الافتراضي 1) */
const SCENE_ZOOM = (() => {
  const z = parseFloat(getComputedStyle(root).getPropertyValue('--scene-zoom'));
  return isFinite(z) && z > 0 ? z : 1;
})();

function fitDistance(camera, boxW, boxH, fill) {
  const t = Math.tan((camera.fov * Math.PI) / 360);
  const f = fill || 0.8;
  const d = Math.max(boxH / 2 / (t * f), boxW / 2 / (t * camera.aspect * f));
  return d / SCENE_ZOOM;
}

function sectionProgress(el) {
  if (!el) return 0.5;
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return clamp((vh - r.top) / (vh + r.height), 0, 1);
}

/* ---------------- boot ---------------- */
(async () => {
  if (qs === 'off' || !hasWebGL()) {
    root.classList.add('no-gl');
    return;
  }
  let THREE;
  try {
    THREE = await import('./three169.js');
  } catch (e) {
    root.classList.add('no-gl');
    return;
  }
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
    }
    start(THREE);
  } catch (e) {
    root.classList.add('no-gl');
  }
})();

function start(THREE) {
  const canvas = document.getElementById('gl-all');
  if (!canvas) return;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  /* ---------- textures ---------- */
  function envTexture(dark) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 512);
    if (dark) {
      grd.addColorStop(0, '#3b3226');
      grd.addColorStop(0.35, '#1b1712');
      grd.addColorStop(0.62, '#0d0b08');
      grd.addColorStop(1, '#050403');
    } else {
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.22, '#f6efe3');
      grd.addColorStop(0.44, '#c6b9a6');
      grd.addColorStop(0.5, '#96897a');
      grd.addColorStop(0.63, '#4e473d');
      grd.addColorStop(1, '#241f19');
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, 1024, 512);

    const soft = (x, y, w, h, a, blur, col) => {
      g.save();
      g.filter = `blur(${blur}px)`;
      g.fillStyle = col || `rgba(255,252,244,${a})`;
      g.fillRect(x, y, w, h);
      g.restore();
    };
    if (dark) {
      soft(80, 20, 240, 150, 0.9, 26, 'rgba(255,236,206,.95)');
      soft(520, 10, 160, 110, 0.8, 24, 'rgba(255,214,160,.9)');
      soft(830, 60, 110, 170, 0.55, 30, 'rgba(255,206,150,.7)');
      soft(300, 330, 420, 120, 0.5, 60, 'rgba(120,90,50,.55)');
    } else {
      soft(60, 30, 300, 170, 1, 30);
      soft(520, 44, 210, 140, 0.95, 26);
      soft(330, 0, 150, 80, 0.9, 20);
      soft(820, 90, 130, 190, 0.5, 34);
      const bar = (x, w, a, blur) => {
        g.save();
        g.filter = `blur(${blur}px)`;
        g.fillStyle = `rgba(255,253,248,${a})`;
        g.fillRect(x, 0, w, 300);
        g.restore();
      };
      bar(0, 34, 0.95, 6);
      bar(196, 26, 0.8, 6);
      bar(452, 40, 0.9, 8);
      bar(724, 22, 0.7, 5);
      bar(940, 30, 0.85, 7);
      soft(560, 120, 90, 210, 0.75, 18, 'rgba(28,24,19,.75)');
      soft(0, 300, 1024, 120, 0.55, 46, 'rgba(255,206,140,.55)');
    }

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    const env = pm.fromEquirectangular(tex).texture;
    pm.dispose();
    tex.dispose();
    return env;
  }

  function radialTexture(stops) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 2, 128, 128, 126);
    stops.forEach((st) => grd.addColorStop(st[0], st[1]));
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const SHADOW = radialTexture([
    [0, 'rgba(58,44,26,0.55)'],
    [0.45, 'rgba(58,44,26,0.24)'],
    [1, 'rgba(58,44,26,0)']
  ]);
  const GLOW = radialTexture([
    [0, 'rgba(255,231,190,0.85)'],
    [0.4, 'rgba(240,196,132,0.35)'],
    [1, 'rgba(240,196,132,0)']
  ]);
  const PUFF = radialTexture([
    [0, 'rgba(255,255,255,0.9)'],
    [0.35, 'rgba(255,240,215,0.42)'],
    [1, 'rgba(255,240,215,0)']
  ]);

  function labelTexture(lines) {
    const c = document.createElement('canvas');
    c.width = 560;
    c.height = 660;
    const g = c.getContext('2d');
    g.fillStyle = '#f6f1e4';
    g.fillRect(0, 0, 560, 660);
    g.strokeStyle = 'rgba(20,18,14,0.35)';
    g.lineWidth = 3;
    g.strokeRect(18, 18, 524, 624);
    g.textAlign = 'center';
    g.fillStyle = '#14120e';
    g.font = '700 150px Amiri, serif';
    g.fillText('عطّار', 280, 250);
    g.fillStyle = '#a5713a';
    g.fillRect(180, 296, 200, 3);
    g.fillStyle = '#3b352b';
    g.font = '400 40px "IBM Plex Sans Arabic", sans-serif';
    g.fillText(lines[0], 280, 386);
    g.fillStyle = '#6d6353';
    g.font = '400 34px "IBM Plex Sans Arabic", sans-serif';
    g.fillText(lines[1], 280, 452);
    g.fillStyle = '#14120e';
    g.font = '700 44px Amiri, serif';
    g.fillText('الإسكندرية', 280, 556);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const ENV_LIGHT = envTexture(false);
  const ENV_DARK = envTexture(true);

  /* ---------- materials ---------- */
  const brassMat = () => new THREE.MeshStandardMaterial({ color: 0xc39a5c, metalness: 1, roughness: 0.28, envMapIntensity: 1.5 });

  function glass(tint) {
    if (hq) {
      return new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0,
        roughness: 0.02,
        transmission: 1,
        thickness: 0.55,
        ior: 1.48,
        specularIntensity: 1,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.0,
        attenuationColor: new THREE.Color(tint),
        attenuationDistance: 2.4
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.07,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.1,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }

  /* ---------- geometry ---------- */
  function roundedShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function flaconGeometry(o) {
    const bevel = o.bevel;
    const shape = roundedShape(o.w, o.h, o.r);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.06, o.depth - bevel * 2),
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 4,
      curveSegments: 22,
      steps: 1
    });
    geo.center();
    geo.computeVertexNormals();
    return geo;
  }

  function makeBottle(o) {
    const opt = Object.assign(
      {
        w: 1.0,
        h: 1.32,
        r: 0.2,
        depth: 0.46,
        bevel: 0.055,
        capColor: 0x2c3626,
        liquid: 0x8f4a0c,
        label: true,
        labelLines: ['EAU DE PARFUM', '٥٠ مل'],
        level: 0.66
      },
      o
    );
    const grp = new THREE.Group();
    const bodyGeo = flaconGeometry(opt);
    const hEff = opt.h + opt.bevel * 2;

    grp.add(new THREE.Mesh(bodyGeo, glass(0xf2dfbe)));

    const liqGeo = bodyGeo.clone().scale(0.93, opt.level, 0.87);
    liqGeo.translate(0, -hEff * (1 - opt.level) * 0.5, 0);
    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: opt.liquid,
      roughness: 0.09,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.0
    });
    grp.add(new THREE.Mesh(liqGeo, liquidMat));

    if (opt.label) {
      const lm = new THREE.MeshStandardMaterial({ map: labelTexture(opt.labelLines), roughness: 0.9, metalness: 0 });
      const label = new THREE.Mesh(new THREE.PlaneGeometry(opt.w * 0.54, opt.w * 0.62), lm);
      label.position.set(0, -0.04, opt.depth / 2 + 0.016);
      grp.add(label);
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.14, opt.w * 0.17, 0.17, 28), glass(0xf2dfbe));
    neck.position.y = hEff / 2 + 0.06;
    grp.add(neck);

    const gold = brassMat();
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.175, opt.w * 0.175, 0.055, 32), gold);
    collar.position.y = hEff / 2 + 0.15;
    grp.add(collar);

    const capMat = new THREE.MeshStandardMaterial({ color: opt.capColor, metalness: 0.3, roughness: 0.4, envMapIntensity: 0.9 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.2, opt.w * 0.21, 0.25, 8), capMat);
    cap.position.y = hEff / 2 + 0.31;
    grp.add(cap);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.205, opt.w * 0.205, 0.02, 32), gold);
    band.position.y = hEff / 2 + 0.19;
    grp.add(band);

    const sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: SHADOW, transparent: true, depthWrite: false, opacity: 0.85 }));
    sh.scale.set(opt.w * 2.2, opt.w * 0.8, 1);
    sh.position.y = -hEff / 2 - 0.02;
    grp.add(sh);

    grp.userData.height = hEff + 0.46;
    grp.userData.cap = cap;
    return grp;
  }

  /* ---------- ingredients ---------- */
  function bergamot(r) {
    r = r || 0.19;
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(r, 28, 20),
      new THREE.MeshStandardMaterial({ color: 0x8c9c50, roughness: 0.62, metalness: 0, envMapIntensity: 0.7 })
    );
    m.scale.set(1, 0.9, 1);
    g.add(m);
    const st = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.09, r * 0.13, r * 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x5d6b34, roughness: 0.85 })
    );
    st.position.y = r;
    g.add(st);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.44, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3f5a2e, roughness: 0.75, side: THREE.DoubleSide })
    );
    leaf.scale.set(1, 0.2, 0.55);
    leaf.position.set(r * 0.62, r * 0.88, 0);
    leaf.rotation.z = -0.55;
    g.add(leaf);
    return g;
  }

  function oudChip() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.075, 0.2),
        new THREE.MeshStandardMaterial({ color: i ? 0x3a2a1a : 0x2a1d12, roughness: 0.9, metalness: 0.03, envMapIntensity: 0.6 })
      );
      b.position.set((i - 1) * 0.07, i * 0.065, (i - 1) * 0.035);
      b.rotation.set(0.12 * i, 0.55 * i, 0.07 * i);
      g.add(b);
    }
    return g;
  }

  function roseBlossom(scale) {
    scale = scale || 1;
    const g = new THREE.Group();
    const petal = (s, y, rot, col) => {
      const geo = new THREE.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.58, side: THREE.DoubleSide, envMapIntensity: 0.6 }));
      m.scale.set(s, s * 0.6, s);
      m.position.y = y;
      m.rotation.set(rot, rot * 2.2, rot * 0.5);
      g.add(m);
    };
    petal(1.3, 0, 0.18, 0xcf9490);
    petal(1.0, 0.035, 0.55, 0xdca7a1);
    petal(0.7, 0.07, 0.95, 0xe7bcb6);
    g.scale.setScalar(scale);
    return g;
  }

  function muskPearls(scale) {
    scale = scale || 1;
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0xe9e1d0, roughness: 0.32, metalness: 0.06, envMapIntensity: 1 });
    [
      [0, 0, 0],
      [0.12, 0.03, 0.06],
      [-0.1, 0.02, 0.08],
      [0.02, 0.1, -0.07]
    ].forEach((p, i) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(i ? 0.052 : 0.064, 18, 14), m);
      s.position.set(p[0], p[1], p[2]);
      g.add(s);
    });
    g.scale.setScalar(scale);
    return g;
  }

  function dustCloud(n, spread, color, size, opacity) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = Math.random() * spread;
      pos[i * 3] = Math.cos(a) * rad;
      pos[i * 3 + 1] = (Math.random() - 0.5) * spread * 1.7;
      pos[i * 3 + 2] = Math.sin(a) * rad;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true }));
  }

  function baseLights(scene) {
    const key = new THREE.DirectionalLight(0xfff4e2, 1.1);
    key.position.set(2.6, 3.6, 3.2);
    const fill = new THREE.DirectionalLight(0xdfe8f4, 0.3);
    fill.position.set(-3.2, 1.1, 2.4);
    const rim = new THREE.DirectionalLight(0xffcf96, 0.65);
    rim.position.set(-1.4, 2.2, -3.6);
    scene.add(key, fill, rim, new THREE.AmbientLight(0xfff6e8, 0.07));
  }

  /* ================= HERO ================= */
  function heroScene(el) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneBG());
    scene.environment = ENV_LIGHT;
    baseLights(scene);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    camera.position.set(0, 0.12, 5.75);

    const bottle = makeBottle({ w: 0.92, h: 1.42, depth: 0.42, r: 0.17, label: true, labelLines: ['EAU DE PARFUM', '٥٠ مل'] });
    bottle.position.y = -0.06;
    scene.add(bottle);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, transparent: true, depthWrite: false, opacity: 0.55, blending: THREE.AdditiveBlending }));
    glow.scale.set(4.4, 4.4, 1);
    glow.position.set(0, 0.05, -2.4);
    scene.add(glow);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.0075, 8, 200), brassMat());
    ring.position.set(0, 0.05, -1.1);
    ring.rotation.set(0.3, -0.2, 0.05);
    scene.add(ring);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.005, 8, 180), brassMat());
    ring2.position.set(0, 0.02, -1.4);
    ring2.rotation.set(0.42, 0.25, -0.08);
    scene.add(ring2);

    const orbit = new THREE.Group();
    scene.add(orbit);
    const items = [
      { o: bergamot(0.16), y: 0.64, r: 1.42, sp: 0.5 },
      { o: roseBlossom(0.85), y: -0.56, r: 1.48, sp: -0.42 },
      { o: oudChip(), y: 0.06, r: 1.52, sp: 0.36 },
      { o: muskPearls(0.95), y: -0.74, r: 1.36, sp: -0.55 }
    ];
    const K = small ? 1 : 1.16;
    const FIXED = [
      [-1.02 * K, 0.6],
      [1.05 * K, 0.26],
      [-0.96 * K, -0.6],
      [1.0 * K, -0.64]
    ];
    items.forEach((it, i) => {
      it.o.position.set(FIXED[i][0], FIXED[i][1], -0.12);
      it.fx = FIXED[i][0];
      it.fy = FIXED[i][1];
      orbit.add(it.o);
    });

    const dust = dustCloud(small ? 90 : 170, 1.9, 0xa5713a, 0.026, 0.55);
    dust.position.z = -0.4;
    scene.add(dust);

    const pointer = { x: 0, y: 0 };
    window.addEventListener(
      'pointermove',
      (e) => {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      },
      { passive: true }
    );

    return {
      scene,
      camera,
      update(t) {
        const p = sectionProgress(el);
        bottle.rotation.y = -0.42 + p * 0.95 + Math.sin(t * 0.5) * 0.035 + pointer.x * 0.18;
        bottle.rotation.x = Math.sin(t * 0.4) * 0.02 + pointer.y * 0.05;
        bottle.rotation.z = Math.sin(t * 0.28) * 0.012;
        bottle.position.y = -0.06 + Math.sin(t * 0.72) * 0.028;
        orbit.rotation.y = 0;
        items.forEach((it, i) => {
          it.o.rotation.y = t * it.sp * 1.5;
          it.o.position.x = it.fx + Math.sin(t * 0.5 + i) * 0.03;
          it.o.position.y = it.fy + Math.sin(t * 0.62 + i * 1.7) * 0.045;
        });
        ring.rotation.z = 0.05 + Math.sin(t * 0.22) * 0.05;
        ring2.rotation.z = -0.08 + Math.cos(t * 0.19) * 0.05;
        dust.rotation.y = t * 0.03;
        camera.position.z = fitDistance(camera, 3.0, 2.5, 0.86) - p * 0.22;
        camera.position.x = pointer.x * 0.1;
        camera.lookAt(0, 0.02 + p * 0.04, 0);
      }
    };
  }

  /* ================= RECIPE ================= */
  function recipeScene(el) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneBG());
    scene.environment = ENV_LIGHT;
    baseLights(scene);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
    camera.position.set(0.1, 0.46, 3.7);
    camera.lookAt(0, 0.02, 0);

    const rig = new THREE.Group();
    rig.scale.setScalar(0.86);
    scene.add(rig);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.66, 0.06, 64), brassMat());
    base.position.y = -0.82;
    rig.add(base);

    const gm = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.4,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.5, 1.42, 56, 1, true), gm);
    cup.position.y = -0.09;
    rig.add(cup);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 56), gm);
    bottom.position.y = -0.79;
    rig.add(bottom);

    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xa8621a,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.1
    });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.475, 0.465, 1, 48), liquidMat);
    liquid.position.y = -0.77;
    rig.add(liquid);
    const level = { v: 0.02 };

    [0.24, 0.55, 0.73, 1].forEach((m) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.005, 6, 64), brassMat());
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.77 + 1.38 * m;
      ring.material.opacity = 0.5;
      ring.material.transparent = true;
      rig.add(ring);
    });

    const objs = [bergamot(0.2), roseBlossom(1.05), oudChip(), muskPearls(1.15)];
    objs.forEach((o) => {
      o.visible = false;
      rig.add(o);
    });

    const fall = dustCloud(small ? 30 : 60, 0.3, 0xd8a45c, 0.03, 0.9);
    fall.visible = false;
    rig.add(fall);

    const dust = dustCloud(small ? 70 : 130, 1.5, 0xb98a4e, 0.022, 0.45);
    scene.add(dust);

    const rows = Array.from(document.querySelectorAll('.ing li'));
    const PCT = [0.24, 0.55, 0.73, 1];
    let active = -1;
    let hoverIdx = -1;
    rows.forEach((r, i) => {
      r.addEventListener('pointerenter', () => (hoverIdx = i));
      r.addEventListener('pointerleave', () => (hoverIdx = -1));
    });

    return {
      scene,
      camera,
      update(t) {
        if (rows.length) {
          const sp = sectionProgress(el);
          let idx = clamp(Math.floor((sp - 0.14) / 0.62 * rows.length), 0, rows.length - 1);
          if (hoverIdx >= 0) idx = hoverIdx;
          if (idx !== active) {
            active = idx;
            objs.forEach((o, i) => {
              o.visible = i === active;
              if (i === active) {
                o.position.set(0, 1.02, 0);
                o.scale.setScalar(0.001);
              }
            });
            fall.visible = true;
            fall.position.y = 1.0;
            rows.forEach((r, i) => r.classList.toggle('is-active', i === active));
          }
        }

        const target = PCT[active < 0 ? 0 : active] || 0.24;
        level.v = lerp(level.v, target, 0.07);
        const h = 1.38 * level.v;
        liquid.scale.y = h;
        liquid.position.y = -0.77 + h / 2;

        const cur = objs[active < 0 ? 0 : active];
        if (cur) {
          cur.visible = true;
          cur.scale.setScalar(lerp(cur.scale.x, 1, 0.1));
          cur.position.y = lerp(cur.position.y, 0.86, 0.055);
          cur.rotation.y = t * 0.7;
          cur.rotation.x = Math.sin(t * 0.5) * 0.12;
        }
        objs.forEach((o, i) => {
          if (i !== (active < 0 ? 0 : active)) o.visible = false;
        });

        if (fall.visible) {
          fall.position.y = lerp(fall.position.y, -0.6, 0.06);
          if (fall.position.y < -0.5) fall.visible = false;
        }

        rig.rotation.y = Math.sin(t * 0.24) * 0.13;
        camera.position.x = 0.1 + Math.sin(t * 0.2) * 0.06;
        camera.position.z = fitDistance(camera, 1.2, 1.9, 0.86);
        camera.lookAt(0, 0.1, 0);
        dust.rotation.y = t * 0.04;
      }
    };
  }

  /* ================= LAYERS ================= */
  function layersScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneBG());
    scene.environment = ENV_LIGHT;
    baseLights(scene);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    const el = document.getElementById('layers');

    const rig = new THREE.Group();
    scene.add(rig);

    const gold = brassMat();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.5, 16), gold);
    rod.position.y = 0.68;
    rig.add(rod);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.47, 0.07, 64), gold);
    base.position.y = 0.02;
    rig.add(base);

    const spec = [
      { r: 0.72, tint: 0xc9d8a8, liquid: 0xa9bd7e, y: 0.22 },
      { r: 0.6, tint: 0xefc8bd, liquid: 0xd9a294, y: 0.52 },
      { r: 0.48, tint: 0xd0a469, liquid: 0x9c6a2c, y: 0.82 }
    ];
    const discs = spec.map((d) => {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(d.r, d.r, 0.055, 76),
        new THREE.MeshPhysicalMaterial({
          color: d.tint,
          metalness: 0,
          roughness: 0.05,
          transmission: hq ? 0.94 : 0,
          thickness: 0.4,
          ior: 1.45,
          clearcoat: 1,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.6,
          transparent: !hq,
          opacity: hq ? 1 : 0.55,
          depthWrite: hq
        })
      );
      g.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.011, 8, 96), gold);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.028;
      g.add(rim);
      const inner = new THREE.Mesh(
        new THREE.CylinderGeometry(d.r * 0.62, d.r * 0.62, 0.03, 52),
        new THREE.MeshPhysicalMaterial({ color: d.liquid, roughness: 0.18, metalness: 0, clearcoat: 1, envMapIntensity: 1.1, transparent: true, opacity: 0.92 })
      );
      inner.position.y = 0.02;
      g.add(inner);
      g.position.y = d.y;
      rig.add(g);
      return g;
    });

    const dust = dustCloud(small ? 90 : 160, 1.6, 0xb98a4e, 0.022, 0.5);
    scene.add(dust);

    camera.position.set(0, 1.16, 3.95);
    camera.lookAt(0, 0.6, 0);

    const notes = Array.from(document.querySelectorAll('.layer-notes article'));

    return {
      scene,
      camera,
      update(t) {
        const p = smooth(sectionProgress(el || document.body));
        discs.forEach((d, i) => {
          const target = spec[i].y + p * (0.12 + i * 0.26);
          d.position.y = lerp(d.position.y, target, 0.1);
          d.rotation.y = t * 0.2 * (i % 2 === 0 ? 1 : -1) + p * (0.5 + i * 0.45);
        });
        rig.rotation.y = Math.sin(t * 0.18) * 0.12;
        camera.position.y = 1.02 + p * 0.14;
        camera.position.z = fitDistance(camera, 1.75, 1.62, 0.86);
        camera.lookAt(0, 0.54 + p * 0.14, 0);
        dust.rotation.y = -t * 0.05;
        notes.forEach((n, i) => {
          const on = p > 0.2 + i * 0.26;
          if (on !== n.classList.contains('is-on')) n.classList.toggle('is-on', on);
        });
      }
    };
  }

  /* ================= SHELF ================= */
  function shelfScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneBG());
    scene.environment = ENV_LIGHT;
    baseLights(scene);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    const el = document.getElementById('shelf');

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(3.9, 0.12, 1.5),
      new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.5, metalness: 0.06, envMapIntensity: 1.2 })
    );
    slab.position.set(0, -0.06, -0.12);
    scene.add(slab);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: 0xcbbfa4, roughness: 0.55 }));
    lip.position.set(0, -0.13, 0.56);
    scene.add(lip);

    const specs = [
      { x: -1.26, w: 0.8, h: 1.0, depth: 0.4, liquid: 0x7f3f08, capColor: 0x2c3626, lines: ['EAU DE PARFUM', '٥٠ مل'] },
      { x: 0.04, w: 0.9, h: 1.16, depth: 0.45, liquid: 0xa85a12, capColor: 0x1f2519, lines: ['EAU DE PARFUM', '٥٠ مل'] },
      { x: 1.26, w: 0.74, h: 0.88, depth: 0.36, liquid: 0xc07a22, capColor: 0x3b2a1a, lines: ['EAU DE PARFUM', '٣٠ مل'] }
    ];
    const bottles = specs.map((s) => {
      const b = makeBottle({ w: s.w, h: s.h, depth: s.depth, r: s.w * 0.2, liquid: s.liquid, capColor: s.capColor, label: true, labelLines: s.lines });
      b.position.set(s.x, b.userData.height / 2 - 0.44, 0);
      b.userData.ph = Math.random() * 6;
      b.userData.baseY = b.position.y;
      scene.add(b);
      return b;
    });

    const spot = new THREE.SpotLight(0xfff0d8, 20, 12, 0.5, 0.6, 1.6);
    spot.position.set(0.4, 4.2, 2.4);
    spot.target.position.set(0, 0, 0);
    scene.add(spot, spot.target);

    const dust = dustCloud(small ? 70 : 120, 2.2, 0xb98a4e, 0.02, 0.4);
    scene.add(dust);

    const camZ = small ? 11.2 : 6.9;
    camera.position.set(-0.95, small ? 1.55 : 1.3, camZ);
    camera.lookAt(0, 0.7, 0);

    const pointer = { x: 0, y: 0 };
    window.addEventListener(
      'pointermove',
      (e) => {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      },
      { passive: true }
    );

    let hover = -1;
    Array.from(document.querySelectorAll('.p-row')).forEach((r, i) => {
      r.addEventListener('pointerenter', () => (hover = i));
      r.addEventListener('pointerleave', () => (hover = -1));
    });

    return {
      scene,
      camera,
      update(t) {
        const p = smooth(sectionProgress(el || document.body));
        camera.position.x = lerp(-0.3, 0.3, p) + pointer.x * 0.16;
        camera.position.y = 1.12 + Math.sin(p * Math.PI) * 0.07 - pointer.y * 0.05;
        camera.position.z = fitDistance(camera, 3.5, 1.85, 0.9) - Math.sin(p * Math.PI) * 0.26;
        camera.lookAt(0, 0.5, 0);
        bottles.forEach((b, i) => {
          const isHover = hover === i;
          b.position.y = lerp(b.position.y, b.userData.baseY + (isHover ? 0.07 : 0), 0.12);
          b.rotation.y = lerp(
            b.rotation.y,
            -0.26 + Math.sin(t * 0.32 + b.userData.ph) * 0.05 + (p - 0.5) * (i - 1) * 0.14 + (isHover ? 0.16 : 0),
            0.12
          );
        });
        dust.rotation.y = t * 0.03;
      }
    };
  }

  /* ================= ORDER ================= */
  function orderScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneBG('--scene-bg-dark'));
    scene.environment = ENV_DARK;
    scene.fog = new THREE.Fog(0x1f2519, 4.2, 11);

    const key = new THREE.SpotLight(0xffd9a3, 60, 14, 0.55, 0.75, 1.4);
    key.position.set(1.8, 3.4, 3.2);
    key.target.position.set(0, 0, 0);
    const rim = new THREE.SpotLight(0xffb86b, 40, 12, 0.6, 0.9, 1.2);
    rim.position.set(-2.6, 1.6, -2.6);
    rim.target.position.set(0, 0.2, 0);
    scene.add(key, key.target, rim, rim.target, new THREE.AmbientLight(0x2a2a20, 0.6));

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, transparent: true, depthWrite: false, opacity: 0.34, blending: THREE.AdditiveBlending }));
    halo.scale.set(3.4, 3.4, 1);
    halo.position.set(0, 0.1, -2.2);
    scene.add(halo);

    const bottle = makeBottle({ w: 0.98, h: 1.5, depth: 0.44, r: 0.18, label: true, labelLines: ['EAU DE PARFUM', '٥٠ مل'], level: 0.6 });
    bottle.position.y = -0.1;
    scene.add(bottle);

    const cap = bottle.userData.cap;
    const capHome = cap.position.clone();

    const N = small ? 60 : 130;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      seed[i] = Math.random();
      pos[i * 3] = (Math.random() - 0.5) * 0.34;
      pos[i * 3 + 1] = seed[i] * 2.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.34;
    }
    const vg = new THREE.BufferGeometry();
    vg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const vapor = new THREE.Points(
      vg,
      new THREE.PointsMaterial({
        map: PUFF,
        color: 0xffcf94,
        size: 0.26,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true
      })
    );
    vapor.position.y = 0.62;
    scene.add(vapor);

    const dust = dustCloud(small ? 60 : 120, 2.0, 0xe8b877, 0.024, 0.55);
    scene.add(dust);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 0.2, 4.05);
    camera.lookAt(0, 0.05, 0);

    return {
      scene,
      camera,
      update(t) {
        bottle.rotation.y = -0.34 + Math.sin(t * 0.34) * 0.22;
        bottle.rotation.x = Math.sin(t * 0.42) * 0.02;
        cap.position.y = capHome.y + 0.34 + Math.sin(t * 0.6) * 0.03;
        cap.rotation.y = t * 0.4;
        const arr = vg.attributes.position.array;
        for (let i = 0; i < N; i++) {
          const s = seed[i];
          let y = arr[i * 3 + 1] + (0.0025 + s * 0.006);
          if (y > 2.2) y = 0;
          arr[i * 3 + 1] = y;
          arr[i * 3] += Math.sin(t * 0.7 + s * 9) * 0.0016;
          arr[i * 3 + 2] += Math.cos(t * 0.6 + s * 7) * 0.0014;
        }
        vg.attributes.position.needsUpdate = true;
        dust.rotation.y = t * 0.04;
        camera.position.x = Math.sin(t * 0.16) * 0.2;
        camera.position.z = fitDistance(camera, 1.7, 2.5, 0.86);
        camera.lookAt(0, 0.05, 0);
      }
    };
  }

  /* ---------- registry + loop ---------- */
  const scenes = [];
  const add = (sel, factory) => {
    const el = document.querySelector(sel);
    if (!el) return;
    scenes.push({ el, factory, ready: false });
  };
  add('.hero-stage', heroScene);
  add('.recipe-stage', recipeScene);
  add('.layers-canvas', layersScene);
  add('.shelf-stage', shelfScene);
  add('.order-stage', orderScene);

  window.__attarScenes = scenes;

  let raf = 0;
  function renderFrame(t) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    renderer.setScissorTest(false);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const s of scenes) {
      const r = s.el.getBoundingClientRect();
      if (!s.ready) {
        if (r.top > vh * 1.7 || r.bottom < -vh * 0.7 || r.width < 8) continue;
        try {
          const built = s.factory(s.el);
          Object.assign(s, built);
          s.ready = true;
        } catch (e) {
          s.ready = false;
          continue;
        }
      }
      if (r.bottom <= 0 || r.top >= vh || r.width < 8 || r.height < 8) continue;
      const x = Math.max(0, r.left);
      const y = Math.max(0, r.top);
      const w = Math.min(vw, r.right) - x;
      const h = Math.min(vh, r.bottom) - y;
      if (w < 8 || h < 8) continue;
      const aspect = w / h;
      if (Math.abs(aspect - s.camera.aspect) > 0.002) {
        s.camera.aspect = aspect;
        s.camera.updateProjectionMatrix();
      }
      renderer.setViewport(x, vh - y - h, w, h);
      renderer.setScissor(x, vh - y - h, w, h);
      renderer.clear();
      s.update(t);
      renderer.render(s.scene, s.camera);
    }
    if (root.classList.contains('booting')) root.classList.remove('booting');
  }

  if (reduced) {
    const draw = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => renderFrame(0));
    };
    window.addEventListener('scroll', draw, { passive: true });
    window.addEventListener('resize', () => {
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      draw();
    });
    draw();
  } else {
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (document.hidden) return;
      renderFrame(now / 1000);
    };
    requestAnimationFrame(loop);
    window.addEventListener('resize', () => renderer.setSize(window.innerWidth, window.innerHeight, false));
  }
}
