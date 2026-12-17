/* عطّار — v2 : light editorial + WebGL (three.js) */
const root = document.documentElement;
const WA = '201000000000';

/* ---------------- UI ---------------- */
const waLink = (txt) => `https://wa.me/${WA}?text=${encodeURIComponent(txt)}`;

document.querySelectorAll('[data-order]').forEach((el) => {
  el.setAttribute('href', waLink(`أهلاً عطّار، عايز أطلب ${el.dataset.order}.`));
  el.setAttribute('target', '_blank');
  el.setAttribute('rel', 'noopener');
});
const waMain = document.getElementById('wa-main');
if (waMain) waMain.setAttribute('href', waLink('أهلاً عطّار، عايز أعرف المتاح من الدفعة ٤٢.'));

/* ---------------- env ---------------- */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 900px)').matches;
const q = new URLSearchParams(location.search).get('q');
const hq = q === 'low' ? false : !small;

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

function sectionProgress(el) {
  const r = el.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  if (total <= 8) return clamp(1 - (r.bottom - window.innerHeight) / r.height, 0, 1);
  return clamp(-r.top / total, 0, 1);
}

/* ---------------- boot ---------------- */
(async () => {
  if (q === 'off' || !hasWebGL()) {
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
    build(THREE);
  } catch (e) {
    root.classList.add('no-gl');
  }
})();

function build(THREE) {
  const stages = [];
  let requestDraw = () => {};

  /* ---------- textures ---------- */
  function bgTexture() {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#f3eee2');
    grd.addColorStop(0.5, '#efe9dc');
    grd.addColorStop(1, '#eae3d3');
    g.fillStyle = grd;
    g.fillRect(0, 0, 32, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function envTexture(renderer) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.24, '#f3ece0');
    grd.addColorStop(0.44, '#bdb1a0');
    grd.addColorStop(0.5, '#8d8171');
    grd.addColorStop(0.62, '#4d463c');
    grd.addColorStop(1, '#211d18');
    g.fillStyle = grd;
    g.fillRect(0, 0, 1024, 512);

    const soft = (x, y, w, h, a, blur) => {
      g.save();
      g.filter = `blur(${blur}px)`;
      g.fillStyle = `rgba(255,252,244,${a})`;
      g.fillRect(x, y, w, h);
      g.restore();
    };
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
    g.save();
    g.filter = 'blur(18px)';
    g.fillStyle = 'rgba(28,24,19,0.75)';
    g.fillRect(560, 120, 90, 210);
    g.restore();
    g.save();
    g.filter = 'blur(46px)';
    g.fillStyle = 'rgba(255,206,140,0.55)';
    g.fillRect(0, 300, 1024, 120);
    g.restore();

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

  function shadowTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 6, 128, 128, 126);
    grd.addColorStop(0, 'rgba(58,44,26,0.55)');
    grd.addColorStop(0.45, 'rgba(58,44,26,0.24)');
    grd.addColorStop(1, 'rgba(58,44,26,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const SHADOW = shadowTexture();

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
      bevelSegments: 3,
      curveSegments: 18,
      steps: 1
    });
    geo.center();
    geo.computeVertexNormals();
    return geo;
  }

  function glassMaterial(tint) {
    if (hq) {
      return new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0,
        roughness: 0.02,
        transmission: 1,
        thickness: 0.85,
        ior: 1.46,
        specularIntensity: 1,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.55,
        attenuationColor: new THREE.Color(tint),
        attenuationDistance: 1.5
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.1,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }

  function makeBottle(o) {
    const opt = Object.assign(
      { w: 1.0, h: 1.32, r: 0.2, depth: 0.46, bevel: 0.055, capColor: 0x2c3626, liquid: 0x9c5a12, label: true, labelLines: ['EAU DE PARFUM', '٥٠ مل'], light: false },
      o
    );
    const grp = new THREE.Group();
    const bodyGeo = flaconGeometry(opt);
    const hEff = opt.h + opt.bevel * 2;

    const glass = new THREE.Mesh(bodyGeo, opt.light ? glassMaterial(0xf2dfbe) : glassMaterial(0xf2dfbe));
    grp.add(glass);

    const liqGeo = bodyGeo.clone().scale(0.94, 0.66, 0.88);
    liqGeo.translate(0, -hEff * 0.17, 0);
    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: opt.liquid,
      roughness: 0.1,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.9
    });
    grp.add(new THREE.Mesh(liqGeo, liquidMat));

    if (opt.label) {
      const lm = new THREE.MeshStandardMaterial({
        map: labelTexture(opt.labelLines),
        roughness: 0.88,
        metalness: 0
      });
      const label = new THREE.Mesh(new THREE.PlaneGeometry(opt.w * 0.56, opt.w * 0.64), lm);
      label.position.set(0, -0.05, opt.depth / 2 + 0.014);
      grp.add(label);
    }

    const neckMat = glassMaterial(0xf2dfbe);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.14, opt.w * 0.16, 0.16, 28), neckMat);
    neck.position.y = hEff / 2 + 0.06;
    grp.add(neck);

    const gold = new THREE.MeshStandardMaterial({ color: 0xc39a5c, metalness: 1, roughness: 0.28, envMapIntensity: 1.4 });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.175, opt.w * 0.175, 0.055, 32), gold);
    collar.position.y = hEff / 2 + 0.15;
    grp.add(collar);

    const capMat = new THREE.MeshStandardMaterial({ color: opt.capColor, metalness: 0.25, roughness: 0.42, envMapIntensity: 0.9 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.2, opt.w * 0.21, 0.24, 6), capMat);
    cap.position.y = hEff / 2 + 0.3;
    grp.add(cap);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(opt.w * 0.205, opt.w * 0.205, 0.02, 32), gold);
    band.position.y = hEff / 2 + 0.19;
    grp.add(band);

    const sh = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: SHADOW, transparent: true, depthWrite: false, opacity: 0.85 })
    );
    sh.scale.set(opt.w * 2.1, opt.w * 0.82, 1);
    sh.position.y = -hEff / 2 - 0.02;
    grp.add(sh);

    grp.userData.height = hEff + 0.45;
    return grp;
  }

  /* ---------- stage ---------- */
  function makeStage(canvas, opts) {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !small,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.8 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opts.exposure || 0.92;

    const scene = new THREE.Scene();
    scene.background = bgTexture();
    scene.fog = new THREE.Fog(0xf7f2e7, 3.2, 13);
    scene.environment = envTexture(renderer);

    const camera = new THREE.PerspectiveCamera(opts.fov || 30, 1, 0.1, 80);
    camera.position.set(0, 0, 5);

    const key = new THREE.DirectionalLight(0xfff4e2, 1.35);
    key.position.set(2.6, 3.6, 3.2);
    const fill = new THREE.DirectionalLight(0xdfe8f4, 0.35);
    fill.position.set(-3.2, 1.1, 2.4);
    const rim = new THREE.DirectionalLight(0xffcf96, 0.85);
    rim.position.set(-1.4, 2.2, -3.6);
    scene.add(key, fill, rim);
    scene.add(new THREE.AmbientLight(0xfff6e8, 0.08));

    const stage = {
      canvas,
      renderer,
      scene,
      camera,
      visible: true,
      update: () => {},
      render() {
        renderer.render(scene, camera);
      },
      resize() {
        const box = canvas.parentElement.getBoundingClientRect();
        const w = Math.max(1, Math.round(box.width));
        const h = Math.max(1, Math.round(box.height));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    };

    stage.resize();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => stage.resize());
      ro.observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', () => stage.resize());
    }
    if (window.IntersectionObserver) {
      const io = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            const was = stage.visible;
            stage.visible = e.isIntersecting;
            if (!was && stage.visible) requestDraw();
          }),
        { rootMargin: '15% 0px' }
      );
      io.observe(canvas.parentElement);
    }
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    return stage;
  }

  /* ================= HERO ================= */
  const heroCanvas = document.getElementById('gl-hero');
  if (heroCanvas) {
    const st = makeStage(heroCanvas, { fov: 30, exposure: 1.02 });
    const { scene, camera } = st;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: 0xe6ddc9, roughness: 0.95, metalness: 0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.74;
    scene.add(floor);

    const hero = makeBottle({ w: 0.94, h: 1.46, depth: 0.44, r: 0.17, label: true, labelLines: ['EAU DE PARFUM', '٥٠ مل'] });
    hero.position.y = -0.04;
    scene.add(hero);

    const floats = [];
    const f1 = makeBottle({ w: 0.62, h: 0.82, depth: 0.34, r: 0.16, bevel: 0.04, liquid: 0xb5741f, capColor: 0x1f2519, label: false, light: true });
    f1.position.set(-1.3, 0.66, -2.5);
    f1.scale.setScalar(0.9);
    const f2 = makeBottle({ w: 0.5, h: 0.72, depth: 0.3, r: 0.14, bevel: 0.035, liquid: 0xc98f3a, capColor: 0x3b2a1a, label: false, light: true });
    f2.position.set(1.34, -0.44, -2.7);
    scene.add(f1, f2);
    floats.push(f1, f2);

    const N = 240;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 1.1 + Math.random() * 2.3;
      pos[i * 3] = Math.cos(a) * rad;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
      pos[i * 3 + 2] = Math.sin(a) * rad - 0.6;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(
      pg,
      new THREE.PointsMaterial({ color: 0xa5713a, size: 0.028, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true })
    );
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

    camera.position.set(0, 0.22, 5.35);
    camera.lookAt(0, 0.02, 0);

    st.update = (t) => {
      const p = clamp(window.scrollY / Math.max(1, window.innerHeight), 0, 1);
      hero.rotation.y = -0.45 + p * 1.0 + Math.sin(t * 0.55) * 0.035 + pointer.x * 0.16;
      hero.rotation.x = Math.sin(t * 0.42) * 0.02 + pointer.y * 0.05;
      hero.rotation.z = Math.sin(t * 0.3) * 0.012;
      hero.position.y = -0.04 + Math.sin(t * 0.75) * 0.03;
      floats.forEach((f, i) => {
        f.rotation.y = t * (0.16 + i * 0.05) * (i ? -1 : 1);
        f.position.y += Math.sin(t * 0.5 + i * 2) * 0.0007;
      });
      dust.rotation.y = t * 0.035;
      camera.position.z = 5.35 - p * 0.35;
      camera.lookAt(0, 0.02 + p * 0.06, 0);
    };
    stages.push(st);
  }

  /* ================= LAYERS ================= */
  const layersCanvas = document.getElementById('gl-layers');
  const layersSection = document.getElementById('layers');
  if (layersCanvas && layersSection) {
    const st = makeStage(layersCanvas, { fov: 32, exposure: 1.05 });
    const { scene, camera } = st;

    const rig = new THREE.Group();
    scene.add(rig);

    const gold = new THREE.MeshStandardMaterial({ color: 0xc39a5c, metalness: 1, roughness: 0.3, envMapIntensity: 1.5 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.42, 14), gold);
    rod.position.y = 0.66;
    rig.add(rod);

    const lfloor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: 0xe0d7c2, roughness: 0.95 })
    );
    lfloor.rotation.x = -Math.PI / 2;
    lfloor.position.y = -0.48;
    scene.add(lfloor);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, 0.07, 64),
      new THREE.MeshStandardMaterial({ color: 0xb08a55, metalness: 1, roughness: 0.34, envMapIntensity: 1.4 })
    );
    base.position.y = 0.03;
    rig.add(base);

    const discSpec = [
      { r: 0.72, tint: 0xc9d8a8, liquid: 0xa9bd7e, y: 0.22 },
      { r: 0.6, tint: 0xefc8bd, liquid: 0xd9a294, y: 0.52 },
      { r: 0.48, tint: 0xd0a469, liquid: 0x9c6a2c, y: 0.82 }
    ];
    const discs = discSpec.map((d) => {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(d.r, d.r, 0.055, 72),
        new THREE.MeshPhysicalMaterial({
          color: d.tint,
          metalness: 0,
          roughness: 0.06,
          transmission: hq ? 0.92 : 0,
          thickness: 0.4,
          ior: 1.45,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
          envMapIntensity: 1.5,
          transparent: !hq,
          opacity: hq ? 1 : 0.55,
          depthWrite: hq
        })
      );
      g.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.011, 8, 90), gold);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.028;
      g.add(rim);
      const inner = new THREE.Mesh(
        new THREE.CylinderGeometry(d.r * 0.62, d.r * 0.62, 0.03, 48),
        new THREE.MeshPhysicalMaterial({ color: d.liquid, roughness: 0.2, metalness: 0, clearcoat: 1, envMapIntensity: 1.1, transparent: true, opacity: 0.9 })
      );
      inner.position.y = 0.02;
      g.add(inner);
      g.position.y = d.y;
      rig.add(g);
      return g;
    });

    const N2 = 160;
    const p2 = new Float32Array(N2 * 3);
    for (let i = 0; i < N2; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 0.35 + Math.random() * 1.5;
      p2[i * 3] = Math.cos(a) * rad;
      p2[i * 3 + 1] = (Math.random() - 0.35) * 2.4;
      p2[i * 3 + 2] = Math.sin(a) * rad;
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(p2, 3));
    const dust2 = new THREE.Points(
      g2,
      new THREE.PointsMaterial({ color: 0xb98a4e, size: 0.022, transparent: true, opacity: 0.5, depthWrite: false })
    );
    scene.add(dust2);

    camera.position.set(0, 1.16, 3.95);
    camera.lookAt(0, 0.6, 0);

    const notes = Array.from(document.querySelectorAll('.layer-notes article'));

    st.update = (t) => {
      const p = smooth(sectionProgress(layersSection));
      discs.forEach((d, i) => {
        const target = discSpec[i].y + p * (0.1 + i * 0.24);
        d.position.y = lerp(d.position.y, target, 0.12);
        d.rotation.y = t * 0.22 * (i % 2 === 0 ? 1 : -1) + p * (0.5 + i * 0.45);
      });
      rig.rotation.y = Math.sin(t * 0.18) * 0.12;
      camera.position.y = 1.16 + p * 0.26;
      camera.position.z = 3.95 - p * 0.12;
      camera.lookAt(0, 0.6 + p * 0.24, 0);
      dust2.rotation.y = -t * 0.05;
      notes.forEach((n, i) => {
        const on = p > i * 0.26 + 0.02;
        if (on !== n.classList.contains('is-on')) n.classList.toggle('is-on', on);
      });
    };
    stages.push(st);
  }

  /* ================= SHELF ================= */
  const shelfCanvas = document.getElementById('gl-shelf');
  const shelfSection = document.getElementById('shelf');
  if (shelfCanvas && shelfSection) {
    const st = makeStage(shelfCanvas, { fov: 34, exposure: 1.02 });
    const { scene, camera } = st;

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.12, 1.7),
      new THREE.MeshStandardMaterial({ color: 0xe4dcc8, roughness: 0.55, metalness: 0.05 })
    );
    slab.position.set(0, -0.06, -0.15);
    scene.add(slab);

    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.05, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xcbbfa4, roughness: 0.6 })
    );
    lip.position.set(0, -0.13, 0.7);
    scene.add(lip);

    const specs = [
      { x: -1.35, w: 0.92, h: 1.18, depth: 0.44, liquid: 0x8d4a12, capColor: 0x2c3626, label: true, lines: ['EAU DE PARFUM', '٥٠ مل'] },
      { x: 0.05, w: 1.04, h: 1.34, depth: 0.5, liquid: 0xb5741f, capColor: 0x1f2519, label: true, lines: ['EAU DE PARFUM', '٥٠ مل'] },
      { x: 1.35, w: 0.84, h: 1.02, depth: 0.4, liquid: 0xc98f3a, capColor: 0x3b2a1a, label: true, lines: ['EAU DE PARFUM', '٣٠ مل'] }
    ];
    const bottles = specs.map((s) => {
      const b = makeBottle({ w: s.w, h: s.h, depth: s.depth, r: s.w * 0.2, liquid: s.liquid, capColor: s.capColor, label: s.label, labelLines: s.lines });
      b.position.set(s.x, b.userData.height / 2 - 0.44, 0);
      b.userData.ph = Math.random() * 6;
      scene.add(b);
      return b;
    });

    camera.position.set(-0.95, 1.24, 5.7);
    camera.lookAt(0, 0.74, 0);

    st.update = (t) => {
      const p = smooth(sectionProgress(shelfSection));
      camera.position.x = lerp(-0.95, 0.95, p);
      camera.position.y = 1.24 + Math.sin(p * Math.PI) * 0.1;
      camera.position.z = 5.7 - Math.sin(p * Math.PI) * 0.45;
      camera.lookAt(0, 0.74, 0);
      bottles.forEach((b, i) => {
        b.rotation.y = -0.28 + Math.sin(t * 0.35 + b.userData.ph) * 0.05 + (p - 0.5) * (i - 1) * 0.12;
      });
    };
    stages.push(st);
  }

  /* ---------- loop ---------- */
  window.__attarStages = stages;
  if (reduced) {
    let queued = false;
    const draw = () => {
      queued = false;
      stages.forEach((s) => {
        if (!s.visible) return;
        s.update(0);
        s.render();
      });
    };
    const ask = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(draw);
      }
    };
    requestDraw = ask;
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    setTimeout(ask, 60);
  } else {
    let last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      const t = now / 1000;
      for (const s of stages) {
        if (!s.visible) continue;
        s.update(t);
        s.render();
      }
      last = now;
    };
    requestAnimationFrame(loop);
  }
}
