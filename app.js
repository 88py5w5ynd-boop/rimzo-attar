/* عطّار — v11: مشهد WebGL واحد ملء الشاشة، الكاميرا بتتحرك مع السكرول */
import * as THREE from './three169.js';

/* ---------- واتساب ---------- */
const WA = (document.body.dataset.wa || '201000000000').replace(/\D/g, '');
const waLink = (txt) => `https://wa.me/${WA}?text=${encodeURIComponent(txt)}`;
document.querySelectorAll('[data-order]').forEach((el) => {
  el.setAttribute('href', waLink(`سلام، عايز أطلب ${el.dataset.order} من دفعة ٤٢.`));
  el.setAttribute('target', '_blank');
  el.setAttribute('rel', 'noopener');
});
const waMain = document.getElementById('wa-main');
if (waMain) {
  waMain.setAttribute('href', waLink('سلام، عايز أعرف إيه المتاح من دفعة ٤٢.'));
  waMain.setAttribute('target', '_blank');
  waMain.setAttribute('rel', 'noopener');
}

/* ---------- إعدادات ---------- */
const canvas = document.getElementById('gl');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 900px)').matches;
const UA = navigator.userAgent || '';
const isAndroid = /Android/i.test(UA);
const forceLite = /[?&]lite=1/.test(location.search);
const cores = navigator.hardwareConcurrency || 4;
const devMem = navigator.deviceMemory || 4;
/* جهاز ضعيف: أندرويد بعدد أنوية قليل أو رامات قليلة → زجاج بدون transmission */
const lowEnd = forceLite || (isAndroid && (cores <= 4 || devMem <= 3));
const PR = Math.min(window.devicePixelRatio || 1,
  lowEnd ? 1.25 : isAndroid ? 1.45 : small ? 1.6 : 1.85);
const DUST = lowEnd ? 140 : small ? 220 : 620;

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}
if (!canvas || !webglOK()) {
  document.body.classList.add('no-webgl');
  if (canvas) canvas.remove();
  throw new Error('no webgl');
}

/* ---------- الرندرر ---------- */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !small && !lowEnd,
  alpha: false,
  powerPreference: 'high-performance',
  stencil: false
});
renderer.setPixelRatio(PR);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = lowEnd ? 0.4 : small ? 0.5 : 0.75;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(31, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.4, 0.2, 2.7);

/* ---------- نسيج بيئة استوديو (انعكاسات) ---------- */
function envTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#5a4a36');
  grd.addColorStop(0.30, '#241c14');
  grd.addColorStop(0.58, '#0e0b08');
  grd.addColorStop(1, '#050403');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
  const soft = (x, y, w, h, col, blur) => {
    g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = col; g.fillRect(x, y, w, h); g.restore();
  };
  // key
  soft(120, 10, 300, 190, 'rgba(255,240,214,.95)', 34);
  // fill
  soft(620, 60, 180, 120, 'rgba(214,226,255,.55)', 30);
  // rim
  soft(860, 40, 120, 200, 'rgba(255,196,130,.7)', 30);
  // copper bounce from below
  soft(240, 360, 520, 130, 'rgba(150,96,44,.5)', 70);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer);
  pm.compileEquirectangularShader();
  const env = pm.fromEquirectangular(tex).texture;
  pm.dispose(); tex.dispose();
  return env;
}
const ENV = envTexture();
scene.environment = ENV;

/* ---------- خلفية المشهد ---------- */
function bgTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(256, 170, 20, 256, 250, 330);
  grd.addColorStop(0, '#3d2b1a');
  grd.addColorStop(0.44, '#1b1410');
  grd.addColorStop(1, '#0a0807');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.background = bgTexture();

/* ---------- أنسجة مساعدة ---------- */
function radial(stops) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 2, 128, 128, 126);
  stops.forEach((s) => grd.addColorStop(s[0], s[1]));
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const SHADOW = radial([[0, 'rgba(0,0,0,.72)'], [0.42, 'rgba(0,0,0,.34)'], [1, 'rgba(0,0,0,0)']]);
const GLOW = radial([[0, 'rgba(255,214,160,.55)'], [0.45, 'rgba(226,150,80,.2)'], [1, 'rgba(226,150,80,0)']]);

function labelTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#ece0c8';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(150,104,52,.55)';
  g.lineWidth = 4;
  g.strokeRect(14, 14, 484, 484);
  g.textAlign = 'center';
  g.fillStyle = '#241a10';
  g.font = '800 104px Almarai, serif';
  g.fillText('عطّار', 256, 196);
  g.fillStyle = '#9a6b33';
  g.fillRect(186, 228, 140, 3);
  g.fillStyle = '#5a4a36';
  g.font = '400 26px "IBM Plex Sans Arabic", sans-serif';
  g.fillText('EAU DE PARFUM', 256, 282);
  g.fillStyle = '#8a7357';
  g.font = '400 26px "IBM Plex Sans Arabic", sans-serif';
  g.fillText('٥٠ مل', 256, 330);
  g.fillStyle = '#7a6449';
  g.font = '400 22px "IBM Plex Sans Arabic", sans-serif';
  g.fillText('الإسكندرية ١٩٤٧', 256, 400);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- مواد ---------- */
const labels = [];
const brass = (rough) => new THREE.MeshStandardMaterial({
  color: 0xc08a52, metalness: 1, roughness: rough == null ? 0.24 : rough, envMapIntensity: 1.6
});

function glassMat(tint, trans) {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.03,
    transmission: trans == null ? 1 : trans,
    thickness: 0.42,
    ior: 1.5,
    specularIntensity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.6,
    attenuationColor: new THREE.Color(0xfff0da),
    attenuationDistance: 5
  });
}
/* زجاج رخيص للقننيات البعيدة (من غير transmission) */
function glassCheap() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03,
    transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 2.6, side: THREE.DoubleSide
  });
}

/* ---------- هندسة القنينة ---------- */
function roundedShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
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

function makeBottle(o) {
  const opt = Object.assign({ w: 1, h: 1.3, r: 0.2, depth: 0.46, bevel: 0.055, liquid: 0xb4742a, label: true, cheap: false, level: 0.55 }, o);
  if (opt.cheap) opt.level = 0.94;
  const grp = new THREE.Group();
  const geo = new THREE.ExtrudeGeometry(roundedShape(opt.w, opt.h, opt.r), {
    depth: Math.max(0.06, opt.depth - opt.bevel * 2),
    bevelEnabled: true, bevelSize: opt.bevel, bevelThickness: opt.bevel, bevelSegments: lowEnd ? 2 : small ? 3 : 5,
    curveSegments: lowEnd ? 10 : small ? 14 : 24, steps: 1
  });
  geo.center();
  geo.computeVertexNormals();
  const hEff = opt.h + opt.bevel * 2;

  grp.add(new THREE.Mesh(geo, opt.cheap ? glassCheap() : glassMat(0xf0dcc0, opt.trans)));

  const liq = geo.clone().scale(0.92, opt.level, 0.86);
  liq.translate(0, -hEff * (1 - opt.level) * 0.5, 0);
  grp.add(new THREE.Mesh(liq, new THREE.MeshPhysicalMaterial({
    color: opt.liquid, roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04,
    envMapIntensity: 1.1, transmission: 0, thickness: 0.3, ior: 1.36
  })));

  if (opt.label) {
    const lm = new THREE.MeshStandardMaterial({ map: labelTexture(), roughness: 0.72, metalness: 0, envMapIntensity: 0.5 });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(opt.w * 0.6, opt.w * 0.6), lm);
    label.position.set(0, -0.04, opt.depth / 2 + 0.006);
    grp.add(label);
    labels.push(label);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.135, opt.w * 0.17, 0.16, lowEnd ? 10 : small ? 14 : 24), opt.cheap ? glassCheap() : glassMat(0xf0dcc0));
  neck.position.y = hEff / 2 + 0.06;
  grp.add(neck);

  const gold = brass(0.22);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.175, opt.w * 0.175, 0.05, 28), gold);
  collar.position.y = hEff / 2 + 0.15;
  grp.add(collar);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.2, opt.w * 0.2, 0.018, 28), brass(0.3));
  band.position.y = hEff / 2 + 0.2;
  grp.add(band);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(opt.w * 0.195, opt.w * 0.21, 0.24, small ? 8 : 12),
    new THREE.MeshStandardMaterial({ color: 0xc08a52, metalness: 0.95, roughness: 0.26, envMapIntensity: 1.8 })
  );
  cap.position.y = hEff / 2 + 0.33;
  grp.add(cap);

  const sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: SHADOW, transparent: true, depthWrite: false, opacity: 0.9 }));
  sh.scale.set(opt.w * 2.4, opt.w * 0.9, 1);
  sh.position.y = -hEff / 2 - 0.03;
  grp.add(sh);

  const capSh = new THREE.Sprite(new THREE.SpriteMaterial({ map: SHADOW, transparent: true, depthWrite: false, opacity: 0.55 }));
  capSh.scale.set(opt.w * 0.62, opt.w * 0.26, 1);
  capSh.position.set(0, hEff / 2 + 0.13, 0.02);
  grp.add(capSh);

  grp.userData.h = hEff + 0.5;
  return grp;
}

/* ---------- مكوّنات ---------- */
function bergamot(r) {
  r = r || 0.2;
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, small ? 18 : 28, small ? 12 : 20),
    new THREE.MeshStandardMaterial({ color: 0x93a252, roughness: 0.55, metalness: 0, envMapIntensity: 0.9 }));
  m.scale.set(1, 0.9, 1);
  g.add(m);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.08, r * 0.13, r * 0.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5b6a33, roughness: 0.85 }));
  st.position.y = r;
  g.add(st);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x3f5a2e, roughness: 0.72, side: THREE.DoubleSide }));
  leaf.scale.set(1, 0.2, 0.55);
  leaf.position.set(r * 0.6, r * 0.9, 0);
  leaf.rotation.z = -0.55;
  g.add(leaf);
  return g;
}

function roseBlossom(scale) {
  const g = new THREE.Group();
  const petal = (s, y, rot, col) => {
    const geo = new THREE.SphereGeometry(0.15, small ? 12 : 20, small ? 8 : 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.7 }));
    m.scale.set(s, s * 0.58, s);
    m.position.y = y;
    m.rotation.set(rot, rot * 2.2, rot * 0.5);
    g.add(m);
  };
  petal(1.35, 0, 0.2, 0xc98d89);
  petal(1.02, 0.035, 0.58, 0xd9a39d);
  petal(0.72, 0.07, 0.98, 0xe7bcb6);
  g.scale.setScalar(scale || 1);
  return g;
}

function oudChips() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.21),
      new THREE.MeshStandardMaterial({ color: i ? 0x3b2a19 : 0x2a1c11, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.7 }));
    b.position.set((i - 1) * 0.07, i * 0.07, (i - 1) * 0.04);
    b.rotation.set(0.12 * i, 0.55 * i, 0.07 * i);
    g.add(b);
  }
  return g;
}

function muskPearls(scale) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xece4d3, roughness: 0.3, metalness: 0.08, envMapIntensity: 1.1 });
  [[0, 0, 0], [0.13, 0.03, 0.06], [-0.1, 0.02, 0.09], [0.02, 0.11, -0.07]].forEach((p, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(i ? 0.055 : 0.068, 16, 12), m);
    s.position.set(p[0], p[1], p[2]);
    g.add(s);
  });
  g.scale.setScalar(scale || 1);
  return g;
}

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,238,205,1)');
  grd.addColorStop(0.35, 'rgba(255,214,150,.55)');
  grd.addColorStop(1, 'rgba(255,200,130,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function dust(n) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 0.4 + Math.random() * 2.6;
    pos[i * 3] = Math.cos(a) * rad;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 3.2;
    pos[i * 3 + 2] = Math.sin(a) * rad * 0.8;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({
    color: 0xf5d3a0, size: 0.075, map: dotTexture(), transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, alphaTest: 0.01
  }));
}

/* ---------- بناء المشهد ---------- */
scene.add(new THREE.AmbientLight(0xfff2df, 0.16));
const key = new THREE.DirectionalLight(0xfff3e0, 2.6); key.position.set(2.6, 3.4, 3.2);
const fill = new THREE.DirectionalLight(0xcfd9ea, 0.5); fill.position.set(-3.2, 1.2, 2.2);
const rim = new THREE.DirectionalLight(0xffc98f, 1.5); rim.position.set(-1.6, 2.4, -3.4);
const bounce = new THREE.PointLight(0xe09a4c, 2.2, 7, 2); bounce.position.set(0.2, -0.6, 1.1);
const rimW = new THREE.DirectionalLight(0xffd3a4, 2.2); rimW.position.set(-2.6, 1.7, -2.0);
const rimC = new THREE.DirectionalLight(0xa8c6ff, 1.4); rimC.position.set(2.8, 2.1, -2.6);
scene.add(key, fill, rim, bounce, rimW, rimC);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 26),
  new THREE.MeshStandardMaterial({ color: 0x161009, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.55 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.8;
scene.add(floor);

const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, transparent: true, depthWrite: false, opacity: 0.32, blending: THREE.AdditiveBlending }));
halo.scale.set(4.6, 4.6, 1);
halo.position.set(0, 0.1, -1.6);
scene.add(halo);

const hero = makeBottle({ w: 1.0, h: 1.32, depth: 0.46, r: 0.19, cheap: lowEnd });
hero.position.y = 0;
scene.add(hero);

/* انعكاس وهمي على الأرض */
const refl = makeBottle({ w: 1.0, h: 1.32, depth: 0.46, r: 0.19, cheap: true, label: false, liquid: 0x5c2f08 });
refl.scale.y = -1;
refl.position.y = -1.6;
refl.traverse((o) => {
  if (o.isSprite) { o.visible = false; return; }
  if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.16; o.material.depthWrite = false; }
});
scene.add(refl);

const sideA = makeBottle({ w: 0.88, h: 1.16, depth: 0.4, r: 0.17, liquid: 0xb4742a, trans: 0.9, cheap: lowEnd });
const sideB = makeBottle({ w: 0.8, h: 1.05, depth: 0.36, r: 0.16, liquid: 0xc0802f, trans: 0.9, cheap: lowEnd });
sideA.position.set(-1.28, -2.2, -0.12);
sideB.position.set(1.28, -2.2, -0.12);
scene.add(sideA, sideB);

/* المكوّنات — أجسام 3D حقيقية حوالين القنينة */
const ingGroup = new THREE.Group();
if (small) ingGroup.scale.setScalar(0.66);
scene.add(ingGroup);
const ing = [];
function place(obj, x, y, z, s) {
  obj.position.set(x, y, z);
  obj.scale.setScalar(s || 1);
  obj.userData.base = { x, y, z };
  obj.userData.phase = Math.random() * Math.PI * 2;
  ingGroup.add(obj);
  ing.push(obj);
  return obj;
}
place(bergamot(0.19), -1.5, 0.62, 0.55, 1);
place(roseBlossom(1.15), 1.42, 0.3, 0.5, 1);
place(oudChips(), -1.15, -0.45, 0.75, 1.25);
place(muskPearls(1.2), 1.5, -0.35, 0.7, 1.1);
place(bergamot(0.12), 1.05, 0.95, -0.35, 1);
place(muskPearls(0.7), -1.75, -0.05, 0.15, 1);

const sparkle = dust(DUST);
scene.add(sparkle);

/* ---------- مسار الكاميرا مع السكرول ---------- */
const KEYS = [
  { p: [0.50, 0.26, 5.15], l: [0.00, 0.06, 0], fov: 30, side: 0.55 },   // هيرو: كلوز أب
  { p: [1.95, 0.50, 5.40], l: [0.00, 0.05, 0], fov: 32, side: 1.05 },   // الوصفة: ٣/٤
  { p: [-2.30, 0.86, 5.30], l: [0.00, 0.05, 0], fov: 33, side: -1.05 }, // الطبقات: الناحية التانية
  { p: [0.25, 1.02, 9.50], l: [0.00, 0.00, 0], fov: 34, side: 2.60 },   // الرف: سحب لورا
  { p: [0.00, 0.72, 9.00], l: [0.00, -0.10, 0], fov: 35, side: 2.40 }   // الطلب: واسع
];

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

const secEls = Array.from(document.querySelectorAll('section.stage'));
let bands = [];
let tops = [];
let W = window.innerWidth, H = window.innerHeight;

/* صناديق الأجسام اللي الكاميرا بتأطّرها في كل وقفة */
function bottleBox(obj) {
  const b = new THREE.Box3().setFromObject(obj);
  return b;
}
const SUBJ = [];
function buildSubjects() {
  SUBJ[0] = SUBJ[1] = SUBJ[2] = bottleBox(hero);
  const yA = sideA.position.y, yB = sideB.position.y;
  sideA.position.y = 0; sideB.position.y = 0;
  sideA.updateMatrixWorld(true); sideB.updateMatrixWorld(true);
  const b = bottleBox(hero).clone();
  b.union(bottleBox(sideA)); b.union(bottleBox(sideB));
  sideA.position.y = yA; sideB.position.y = yB;
  sideA.updateMatrixWorld(true); sideB.updateMatrixWorld(true);
  SUBJ[3] = SUBJ[4] = b;
}

/* إطار دقيق: بتحسب المسافة والزاوية بحيث صندوق القنينة كله (من الغطا للقاع)
   يقع جوه المستطيل المسموح فوق البانل، بهوامش أمان. مفيش تخمين. */
const MPOS = [], MLOOK = [], MFOV = [];
const _c = new THREE.Vector3(), _dir = new THREE.Vector3(), _C = new THREE.Vector3(),
      _L = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(),
      _u = new THREE.Vector3(), _v = new THREE.Vector3(), _P = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function solveFrame(i) {
  const box = SUBJ[i] || SUBJ[0];
  if (!box) return;
  const fov = KEYS[i].fov * 1.1;
  const halfTan = Math.tan((fov * Math.PI) / 360);
  const aspect = W / H;
  const band = Math.min(0.68, Math.max(0.24, bands[i] == null ? 0.44 : bands[i]));
  const topPad = Math.max(12, H * 0.05);
  const botPad = Math.max(10, H * 0.02);
  const topNDC = 1 - (2 * topPad) / H;
  const botNDC = 1 - (2 * (band * H - botPad)) / H;
  const desH = Math.max(0.05, topNDC - botNDC);
  const desW = 1.78;
  const tgt = (topNDC + botNDC) / 2;

  box.getCenter(_c);
  _dir.set(KEYS[i].p[0] - KEYS[i].l[0], KEYS[i].p[1] - KEYS[i].l[1], KEYS[i].p[2] - KEYS[i].l[2]).normalize();
  let d = Math.max(2.2, KEYS[i].p[2]);
  let lookY = _c.y;
  for (let it = 0; it < 7; it++) {
    _C.copy(_c).addScaledVector(_dir, d);
    _L.set(0, lookY, 0);
    _f.copy(_L).sub(_C).normalize();
    _r.crossVectors(_f, _up).normalize();
    _u.crossVectors(_r, _f).normalize();
    let minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
    for (let ci = 0; ci < 8; ci++) {
      _P.set(ci & 1 ? box.max.x : box.min.x, ci & 2 ? box.max.y : box.min.y, ci & 4 ? box.max.z : box.min.z);
      _v.copy(_P).sub(_C);
      const z = _v.dot(_f);
      if (z <= 0.02) { minY = -9; maxY = 9; break; }
      const nx = _v.dot(_r) / (z * halfTan * aspect);
      const ny = _v.dot(_u) / (z * halfTan);
      if (nx < minX) minX = nx; if (nx > maxX) maxX = nx;
      if (ny < minY) minY = ny; if (ny > maxY) maxY = ny;
    }
    const sc = Math.max((maxY - minY) / desH, (maxX - minX) / desW);
    lookY += ((maxY + minY) / 2 - tgt) * d * halfTan;
    if (it > 2 && Math.abs(sc - 1) < 0.012) break;
    d *= Math.max(0.4, Math.min(2.6, sc));
  }
  _C.copy(_c).addScaledVector(_dir, d);
  MPOS[i] = _C.clone();
  MLOOK[i] = new THREE.Vector3(0, lookY, 0);
  MFOV[i] = fov;
}

function measureBands() {
  W = window.innerWidth; H = window.innerHeight;
  bands = secEls.map((sec) => {
    const p = sec.querySelector('.panel');
    if (!p) return 0.5;
    const top = p.getBoundingClientRect().top - sec.getBoundingClientRect().top;
    return Math.min(0.68, Math.max(0.24, top / H));
  });
  tops = secEls.map((s2) => s2.offsetTop);
  buildSubjects();
  for (let i = 0; i < KEYS.length; i++) solveFrame(i);
}

let progress = 0, targetProgress = 0;
let px = 0, py = 0, tx = 0, ty = 0;

function camAt(p) {
  const n = KEYS.length - 1;
  const x = clamp01(p) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = ease(x - i);
  const a = KEYS[i], b = KEYS[i + 1];
  const side = lerp(a.side, b.side, t);
  const pos = [
    lerp(a.p[0], b.p[0], t),
    lerp(a.p[1], b.p[1], t),
    lerp(a.p[2], b.p[2], t)
  ];
  const look = [
    lerp(a.l[0], b.l[0], t),
    lerp(a.l[1], b.l[1], t),
    lerp(a.l[2], b.l[2], t)
  ];
  let fov = lerp(a.fov, b.fov, t);
  if (small) {
    const A = MPOS[i] || MPOS[0], B = MPOS[i + 1] || A;
    const LA = MLOOK[i] || new THREE.Vector3(0, 0.2, 0), LB = MLOOK[i + 1] || LA;
    pos[0] = lerp(A.x, B.x, t);
    pos[1] = lerp(A.y, B.y, t);
    pos[2] = lerp(A.z, B.z, t);
    look[0] = 0;
    look[1] = lerp(LA.y, LB.y, t);
    look[2] = 0;
    fov = lerp(MFOV[i] || a.fov * 1.1, MFOV[i + 1] || b.fov * 1.1, t);
  } else {
    look[0] += side;
  }
  return { pos, look, fov };
}

const camPos = new THREE.Vector3(0.55, 0.18, 2.55);
const camLook = new THREE.Vector3(0, 0.05, 0);
let camFov = 30;

function readScroll() {
  const y = window.scrollY;
  const n = tops.length;
  if (!n) { targetProgress = 0; return; }
  if (y <= tops[0]) { targetProgress = 0; return; }
  for (let i = 0; i < n - 1; i++) {
    if (y < tops[i + 1]) {
      const span = Math.max(1, tops[i + 1] - tops[i]);
      targetProgress = (i + (y - tops[i]) / span) / (n - 1);
      return;
    }
  }
  targetProgress = 1;
}

window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

window.addEventListener('pointermove', (e) => {
  px = (e.clientX / W) * 2 - 1;
  py = (e.clientY / H) * 2 - 1;
}, { passive: true });

function resize() {
  W = window.innerWidth; H = window.innerHeight;
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(PR);
  renderer.setSize(W, H, false);
  measureBands();
  readScroll();
}
window.addEventListener('resize', resize, { passive: true });
window.addEventListener('orientationchange', () => setTimeout(resize, 120), { passive: true });

/* ---------- الحركة ---------- */
const clock = new THREE.Clock();
let firstFrame = true;

function frame() {
  requestAnimationFrame(frame);
  try { frameBody(); } catch (e) { if (!window.__frameErr) window.__frameErr = String((e && e.stack) || e); }
}

let fpsN = 0, fpsAcc = 0, fpsChecked = false;
function frameBody() {
  if (document.hidden) return;

  const rawDt = clock.getDelta();
  const dt = Math.min(0.05, rawDt);
  /* لو الرندر واقع على جهاز أضعف من المتوقع: نشيل الزجاج الغالي في أول ٩٠ فريم */
  if (!fpsChecked) {
    fpsN++; fpsAcc += rawDt;
    if (fpsN >= 90) {
      fpsChecked = true;
      const avg = fpsAcc / fpsN;
      if (avg > 0.028 && hero.children[0] && hero.children[0].material) {
        hero.children[0].material.dispose && hero.children[0].material.dispose();
        hero.children[0].material = glassCheap();
        if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = 0.4;
      }
    }
  }
  const t = clock.elapsedTime;

  progress += (targetProgress - progress) * (reduced ? 1 : 1 - Math.exp(-dt * 6.5));

  tx += (px - tx) * (1 - Math.exp(-dt * 4));
  ty += (py - ty) * (1 - Math.exp(-dt * 4));

  const c = camAt(progress);
  const k = reduced ? 1 : 1 - Math.exp(-dt * 9);
  camPos.x += (c.pos[0] + tx * 0.16 - camPos.x) * k;
  camPos.y += (c.pos[1] - ty * 0.12 - camPos.y) * k;
  camPos.z += (c.pos[2] - camPos.z) * k;
  camLook.x += (c.look[0] - camLook.x) * k;
  camLook.y += (c.look[1] - camLook.y) * k;
  camLook.z += (c.look[2] - camLook.z) * k;

  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - c.fov) > 0.02) {
    camera.fov += (c.fov - camera.fov) * (1 - Math.exp(-dt * 9));
    camera.updateProjectionMatrix();
  }

  /* القنينة: تنفّس خفيف */
  if (!reduced) {
    hero.position.y = Math.sin(t * 0.55) * 0.018;
    hero.rotation.y = Math.sin(t * 0.22) * 0.05;
  }

  /* القننيات التانية بتطلع على الرف */
  const rise = ease(clamp01((progress - 0.5) / 0.26));
  sideA.position.y = -2.2 + 2.2 * rise;
  sideB.position.y = -2.2 + 2.2 * rise;
  sideA.visible = sideB.visible = rise > 0.01;

  /* المكوّنات: عوم خفيف */
  for (let i = 0; i < ing.length; i++) {
    const o = ing[i];
    const b = o.userData.base;
    const ph = o.userData.phase;
    o.position.y = b.y + Math.sin(t * 0.7 + ph) * 0.05;
    o.rotation.y += dt * (0.12 + i * 0.02);
  }

  /* غبار دهبي */
  sparkle.rotation.y = t * 0.02;
  sparkle.position.y = Math.sin(t * 0.3) * 0.12;
  const mat = sparkle.material;
  mat.opacity = 0.5 + Math.sin(t * 0.8) * 0.12;

  halo.material.opacity = 0.24 + Math.sin(t * 0.5) * 0.05;


  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    canvas.classList.add('ready');
    document.body.classList.add('gl-ready');
    measureBands();
  }
}
measureBands();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(function () {
    labels.forEach(function (m) {
      if (m.material.map) m.material.map.dispose();
      m.material.map = labelTexture();
      m.material.needsUpdate = true;
    });
    measureBands();
  }).catch(function () {});
}
setTimeout(measureBands, 400);
setTimeout(measureBands, 1500);
setInterval(measureBands, 1500);
if (window.visualViewport) window.visualViewport.addEventListener('resize', measureBands, { passive: true });
frame();
