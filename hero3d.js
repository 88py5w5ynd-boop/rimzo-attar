/* هيرو 3D — three.js محلي، مشهد واحد، بيتوقف لما يخرج من الشاشة */
import * as THREE from './three.min.js';

const canvas = document.getElementById('hero3d');
const sceneName = document.body.dataset.scene || 'attar';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function glOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}
if (!canvas || !glOK()) { document.body.classList.add('no-3d'); }
else { try { boot(); } catch (e) { document.body.classList.add('no-3d'); } }

function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = sceneName === 'nour' ? 1.05 : 1.15;

  const scene = new THREE.Scene();
  const warm = sceneName !== 'nour';
  scene.background = new THREE.Color(warm ? 0x070605 : 0xf6f1e9);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 1.35, 6.0);
  camera.lookAt(0, 1.05, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  /* بيئة مؤقتة من مشهد بانلات — تتحل محل الصورة أول ما تحمّل */
  function panelEnv() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(warm ? 0x1b1510 : 0xf2ece2);
    function panel(w, h, color, intensity, x, y, z, ry) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.material.color.multiplyScalar(intensity);
      m.position.set(x, y, z); m.rotation.y = ry || 0; s.add(m);
    }
    if (warm) {
      panel(6, 6, 0xffe6c0, 3.0, -3.0, 2.4, 1.4, Math.PI / 2);
      panel(5, 5, 0x8fa8e0, 1.6, 3.2, 2.0, -1.2, -Math.PI / 2);
      panel(9, 9, 0xfff4e4, 1.8, 0, 5.2, 0, 0);
      panel(7, 7, 0xffffff, 1.6, 0, 1.4, 4.6, Math.PI);
    } else {
      panel(7, 6, 0xffffff, 2.6, -3.0, 3.0, 2.0, Math.PI / 2);
      panel(6, 6, 0x9fb0ad, 1.2, 3.2, 2.4, -1.5, -Math.PI / 2);
      panel(9, 9, 0xffffff, 2.2, 0, 5.5, 0, 0);
    }
    return pmrem.fromScene(s, 0.04).texture;
  }
  scene.environment = panelEnv();

  /* HDRI حقيقي (Poly Haven — CC0) محلي في الريبو */
  const envFile = sceneName === 'nour' ? 'env/studio-bright-1k.jpg' : 'env/studio-1k.jpg';
  new THREE.TextureLoader().load(envFile, (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const env = pmrem.fromEquirectangular(tex).texture;
    scene.environment = env;
    tex.dispose();
    glassMat && (glassMat.envMap = env);
    chromeMat && (chromeMat.envMap = env);
    renderer.render(scene, camera);
  }, undefined, () => {});

  const group = new THREE.Group();
  scene.add(group);

  let glassMat = null, chromeMat = null, labelMesh = null, haloMesh = null;

  if (warm) {
    /* ===== قنينة عطر ===== */
    const prof = [
      [0.00, 0.000], [0.30, 0.004], [0.44, 0.030], [0.500, 0.085],
      [0.520, 0.180], [0.524, 0.560], [0.520, 0.930], [0.500, 1.115],
      [0.455, 1.245], [0.380, 1.330], [0.290, 1.383], [0.222, 1.408],
      [0.196, 1.430], [0.190, 1.520], [0.196, 1.640], [0.212, 1.672],
      [0.222, 1.700]
    ];
    const toV = (a) => a.map(p => new THREE.Vector2(p[0], p[1]));

    glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0, roughness: 0.02, transmission: 1,
      thickness: 0.55, ior: 1.52, clearcoat: 1, clearcoatRoughness: 0.02,
      envMapIntensity: 1.35, transparent: false, side: THREE.FrontSide,
      attenuationColor: new THREE.Color(0xfbe8c8), attenuationDistance: 2.2,
      specularIntensity: 1
    });
    /* السطح الخارجي */
    group.add(new THREE.Mesh(new THREE.LatheGeometry(toV(prof), 96), glassMat));
    /* السطح الداخلي (سماكة الزجاج) — بروفايل أصغر بـ0.028 ونورمال مقلوب */
    const inner = prof.map(([x, y]) => new THREE.Vector2(Math.max(0, x - 0.028), y + (y < 0.02 ? 0.03 : 0)));
    const innerGeo = new THREE.LatheGeometry(inner, 96);
    const innerMat = glassMat.clone();
    innerMat.side = THREE.BackSide;
    innerMat.thickness = 0.1;
    innerMat.attenuationDistance = 6;
    innerMat.color = new THREE.Color(0xffffff);
    group.add(new THREE.Mesh(innerGeo, innerMat));

    /* السايل العنبري */
    const jp = [
      [0.00, 0.035], [0.275, 0.038], [0.410, 0.062], [0.468, 0.110],
      [0.487, 0.190], [0.490, 0.520], [0.488, 0.760], [0.484, 0.792],
      [0.430, 0.800], [0.300, 0.792], [0.150, 0.784], [0.000, 0.780]
    ].map(p => new THREE.Vector2(p[0], p[1]));
    const juiceMat = new THREE.MeshPhysicalMaterial({
      color: 0xe08a1c, metalness: 0.0, roughness: 0.2, transmission: 0,
      thickness: 0.9, ior: 1.44, envMapIntensity: 1.6,
      emissive: new THREE.Color(0xb4570a), emissiveIntensity: 2.2,
      clearcoat: 0.4, clearcoatRoughness: 0.2
    });
    const juice = new THREE.Mesh(new THREE.LatheGeometry(jp, 80), juiceMat);
    group.add(juice);

    /* الغطا المعدني */
    chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a2320, metalness: 1, roughness: 0.25, envMapIntensity: 1.6,
      clearcoat: 0.3, clearcoatRoughness: 0.3
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.240, 0.34, 64, 1, false), chromeMat);
    cap.position.y = 1.865; group.add(cap);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.012, 64), new THREE.MeshPhysicalMaterial({ color: 0xc8a96a, metalness: 1, roughness: 0.22, envMapIntensity: 1.5 }));
    capTop.position.y = 2.036; group.add(capTop);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.214, 0.052, 64), new THREE.MeshPhysicalMaterial({ color: 0xc8a96a, metalness: 1, roughness: 0.2, envMapIntensity: 1.5 }));
    ring.position.y = 1.672; group.add(ring);

    /* إنجرافينج ذهبي على وش القنينة */
    labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshBasicMaterial({
      map: engraveTex(), transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide
    }));
    labelMesh.position.set(0, 0.60, 0.528); labelMesh.renderOrder = 20; group.add(labelMesh);

    /* أرضية لامعة + ظل ناعم */
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({
      map: radialShadow(), transparent: true, opacity: 0.9, depthWrite: false, color: 0x000000
    }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; scene.add(shadow);

    /* هالة دافئة خلف القنينة تفصلها عن الأسود */
    haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), new THREE.MeshBasicMaterial({
      map: haloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9
    }));
    haloMesh.position.set(0, 1.12, -2.8); scene.add(haloMesh);

    /* انعكاس: نسخة مقلوبة من السايل والغطا على الأرضية */
    const refl = new THREE.Group();
    const juiceRefl = new THREE.Mesh(new THREE.LatheGeometry(jp, 40), new THREE.MeshBasicMaterial({ color: 0x6b3108, transparent: true, opacity: 0.22, depthWrite: false }));
    const capRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.240, 0.34, 32), new THREE.MeshBasicMaterial({ color: 0x1a1614, transparent: true, opacity: 0.18, depthWrite: false }));
    capRefl.position.y = 1.865;
    refl.add(juiceRefl); refl.add(capRefl);
    refl.scale.y = -1; refl.position.y = -0.002; scene.add(refl);

    const key = new THREE.DirectionalLight(0xffd9a8, 2.4); key.position.set(-3.2, 4.2, 2.4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xa8c0ff, 1.8); rim.position.set(3.4, 2.2, -2.6); scene.add(rim);
    const back = new THREE.DirectionalLight(0xffb46a, 1.6); back.position.set(0.6, 2.6, -4.2); scene.add(back);
    scene.add(new THREE.AmbientLight(0x6a5540, 0.35));

    const innerLight = new THREE.PointLight(0xffa94a, 4.0, 2.2, 2); innerLight.position.set(0.1, 0.45, 0.25); scene.add(innerLight);

    group.rotation.y = 0.42;
  } else {
    /* نور: مرآة فحص أسنان — كروم على خلفية كريمي */
    const steel = new THREE.MeshPhysicalMaterial({ color: 0xe4e9e7, metalness: 1, roughness: 0.13, envMapIntensity: 2.6, clearcoat: 0.5, clearcoatRoughness: 0.15 });
    chromeMat = steel;
    const mirrorFace = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.02, envMapIntensity: 3.4 });
    const pivot = new THREE.Group();

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.040, 1.62, 32), steel);
    handle.position.y = -0.16; pivot.add(handle);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.30, 24), steel);
    neck.position.set(0.075, 0.75, 0); neck.rotation.z = -0.58; pivot.add(neck);

    const head = new THREE.Group();
    head.position.set(0.155, 0.885, 0); head.rotation.z = -0.58;
    const ringMat = new THREE.MeshPhysicalMaterial({ color: 0x9aa5a3, metalness: 1, roughness: 0.24, envMapIntensity: 2.0 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.05, 72), ringMat);
    ring.rotation.x = Math.PI / 2; head.add(ring);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.268, 72), mirrorFace);
    face.position.z = 0.028; head.add(face);
    const backCap = new THREE.Mesh(new THREE.CircleGeometry(0.268, 72), ringMat);
    backCap.position.z = -0.028; backCap.rotation.y = Math.PI; head.add(backCap);
    pivot.add(head);
    pivot.rotation.z = -0.30;
    pivot.scale.setScalar(1.34);
    group.add(pivot);

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({
      map: radialShadow(), transparent: true, opacity: 0.32, depthWrite: false, color: 0x8a8074
    }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.15; scene.add(shadow);
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 4, 3); scene.add(key);
    const fill = new THREE.DirectionalLight(0xdfe9e6, 1.2); fill.position.set(3.4, 1.6, -2.2); scene.add(fill);
    const top = new THREE.DirectionalLight(0xffffff, 1.0); top.position.set(0, 5, 1.5); scene.add(top);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    group.rotation.x = 0.06;
    group.position.y = 0.02;
  }

  /* ظل شعاعي مرسوم في كانفس صغير */
  function radialShadow() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(0,0,0,0.9)'); grd.addColorStop(0.4, 'rgba(0,0,0,0.38)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  function haloTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 8, 128, 128, 126);
    grd.addColorStop(0, 'rgba(255,176,92,0.55)');
    grd.addColorStop(0.35, 'rgba(226,132,44,0.28)');
    grd.addColorStop(0.7, 'rgba(150,74,20,0.09)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  /* إنجرافينج: الاسم + خط رفيع + سنة */
  function engraveTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 512);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(38,20,4,0.55)'; g.shadowBlur = 10;
    g.fillStyle = 'rgba(252,232,182,1)';
    g.font = '700 100px Georgia, serif';
    g.fillText('عطّار', 256, 208);
    g.shadowBlur = 6;
    g.strokeStyle = 'rgba(250,226,172,0.9)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(150, 272); g.lineTo(362, 272); g.stroke();
    g.font = '400 40px Georgia, serif';
    g.fillStyle = 'rgba(250,230,180,1)';
    g.font = '400 46px Georgia, serif';
    g.fillText('1947', 256, 326);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  let scroll = 0, scrollTarget = 0, visible = true, raf = 0, t0 = performance.now();

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const narrow = w / h < 0.95;
    if (sceneName === 'attar') {
      camera.position.z = narrow ? 7.4 : 5.9;
      camera.position.y = narrow ? 1.35 : 1.35;
      camera.lookAt(narrow ? 0 : 0, narrow ? 0.62 : 1.02, 0);
      group.position.x = narrow ? 0 : -1.3;
      if (haloMesh) {
        haloMesh.position.x = group.position.x;
        haloMesh.position.y = narrow ? 1.02 : 1.12;
        haloMesh.scale.setScalar(narrow ? 0.52 : 1);
        haloMesh.material.opacity = narrow ? 0.55 : 0.9;
      }
    } else {
      camera.position.z = narrow ? 4.9 : 4.3;
      camera.position.y = narrow ? 0.30 : 0.20;
      camera.lookAt(0, narrow ? 0.10 : 0.06, 0);
      group.position.x = 0;
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - t0) / 1000, 0.05); t0 = now;
    scroll += (scrollTarget - scroll) * Math.min(dt * 6, 1);
    if (sceneName === 'attar') {
      group.rotation.y = 0.42 + scroll * 0.0016 + (reduced ? 0 : now * 0.00006);
      group.rotation.x = Math.sin(scroll * 0.0012) * 0.04;
      if (labelMesh) {
        const ry = group.rotation.y;
        labelMesh.position.set(-0.527 * Math.sin(ry), 0.60, 0.527 * Math.cos(ry));
        labelMesh.rotation.y = -ry;
      }
    } else {
      group.rotation.y = -0.3 + scroll * 0.0014 + (reduced ? 0 : now * 0.00005);
      group.rotation.z = Math.sin(scroll * 0.001) * 0.12;
    }
    renderer.render(scene, camera);
    if (!reduced && visible) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible && !reduced) raf = requestAnimationFrame(frame); }

  addEventListener('scroll', () => { scrollTarget = window.scrollY; kick(); }, { passive: true });
  addEventListener('resize', () => { resize(); kick(); });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; kick(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting && !document.hidden;
      if (visible) kick();
    }, { threshold: 0.02 }).observe(canvas);
  }

  resize();
  window.__scene3d = { renderer, scene, camera, group };
  document.body.classList.add('has-3d');
  kick();
  let frames = 0, start = performance.now();
  (function count() {
    frames++;
    if (performance.now() - start < 3000) requestAnimationFrame(count);
    else document.body.dataset.fps = Math.round(frames / ((performance.now() - start) / 1000));
  })();
}
