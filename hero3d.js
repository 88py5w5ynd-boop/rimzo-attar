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
  renderer.toneMappingExposure = sceneName === 'nour' ? 1.2 : 1.45;

  const scene = new THREE.Scene();
  const warm = sceneName !== 'nour';
  scene.background = new THREE.Color(warm ? 0x0a0806 : 0xf6f1e9);
  scene.fog = null;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 1.35, 5.5);
  camera.lookAt(0, 1.05, 0);

  /* بيئة إضاءة من مشهد صغير → PMREM */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(warm ? 0x2a2118 : 0xf2ece2);
  function panel(w, h, color, intensity, x, y, z, ry) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.material.color.multiplyScalar(intensity);
    m.position.set(x, y, z); m.rotation.y = ry || 0; envScene.add(m);
  }
  if (warm) {
    panel(6, 6, 0xffe6c0, 4.2, -3.0, 2.4, 1.4, Math.PI / 2);
    panel(5, 5, 0x8fa8e0, 2.0, 3.2, 2.0, -1.2, -Math.PI / 2);
    panel(9, 9, 0xfff4e4, 2.6, 0, 5.2, 0, 0);
    panel(7, 7, 0xffffff, 2.2, 0, 1.4, 4.6, Math.PI);
    panel(9, 9, 0x1a120c, 1.0, 0, -3.2, 0, 0);
  } else {
    panel(7, 6, 0xffffff, 3.0, -3.0, 3.0, 2.0, Math.PI / 2);
    panel(6, 6, 0x9fb0ad, 1.2, 3.2, 2.4, -1.5, -Math.PI / 2);
    panel(6, 6, 0x3a4442, 0.9, 0, 1.2, -3.6, 0);
    panel(9, 9, 0xffffff, 2.2, 0, 5.5, 0, 0);
    panel(9, 9, 0xcbbfae, 0.9, 0, -3.0, 0, 0);
  }
  const env = pmrem.fromScene(envScene, 0.04).texture;
  scene.environment = env;

  const group = new THREE.Group();
  scene.add(group);

  if (warm) {
    /* قنينة عطر: بروفايل + Lathe */
    const pts = [
      [0.00, 0.00], [0.34, 0.005], [0.50, 0.05], [0.545, 0.16], [0.55, 0.62],
      [0.545, 1.05], [0.50, 1.32], [0.36, 1.47], [0.215, 1.55], [0.185, 1.62],
      [0.175, 1.80], [0.195, 1.86], [0.20, 1.90]
    ].map(p => new THREE.Vector2(p[0], p[1]));
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.55,
      ior: 1.52, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 3.2,
      transparent: false, side: THREE.DoubleSide, attenuationColor: new THREE.Color(0xf6e2c0), attenuationDistance: 0.45
    });
    const bottle = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), glass);
    group.add(bottle);

    /* السايل: بروفايل أصغر جوه القنينة */
    const inner = [
      [0.00, 0.02], [0.30, 0.03], [0.46, 0.08], [0.505, 0.18], [0.51, 0.60],
      [0.505, 1.00], [0.47, 1.22], [0.00, 1.24]
    ].map(p => new THREE.Vector2(p[0], p[1]));
    const juice = new THREE.Mesh(new THREE.LatheGeometry(inner, 48), new THREE.MeshPhysicalMaterial({
      color: 0x6b3108, metalness: 0.05, roughness: 0.45, transmission: 0, thickness: 1.2,
      ior: 1.42, envMapIntensity: 0.7
    }));
    group.add(juice);

    /* الغطا */
    const capMat = new THREE.MeshStandardMaterial({ color: 0x2b211a, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.1 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.225, 0.30, 48), capMat);
    cap.position.y = 2.05; group.add(cap);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 48), new THREE.MeshStandardMaterial({ color: 0xc8a96a, metalness: 0.95, roughness: 0.25, envMapIntensity: 1.3 }));
    ring.position.y = 1.90; group.add(ring);

    /* ظل ناعم تحت القنينة */
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({
      map: radialShadow(), transparent: true, opacity: 0.85, depthWrite: false, color: 0x000000
    }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.002; group.add(shadow);

    const key = new THREE.DirectionalLight(0xffd9a8, 3.0); key.position.set(-3.2, 4.2, 2.4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xa8c0ff, 2.6); rim.position.set(3.4, 2.2, -2.6); scene.add(rim);
    const back = new THREE.DirectionalLight(0xffb46a, 2.0); back.position.set(0.6, 2.6, -4.2); scene.add(back);
    scene.add(new THREE.AmbientLight(0x7a6448, 0.9));

    group.position.y = -0.15;
    group.rotation.y = 0.55;
    group.position.x = 0;
  } else {
    /* نور: تورس كروم + كورة زجاج */
    const chrome = new THREE.MeshPhysicalMaterial({ color: 0xdfe4e2, metalness: 1, roughness: 0.09, envMapIntensity: 2.2, clearcoat: 0.7 });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.30, 32, 96), chrome);
    torus.rotation.x = 1.05; group.add(torus);
    const glassS = new THREE.Mesh(new THREE.SphereGeometry(0.52, 48, 32), new THREE.MeshPhysicalMaterial({
      color: 0xe9f2ef, metalness: 0, roughness: 0.05, transmission: 1, thickness: 0.7, ior: 1.5,
      clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2, transparent: true
    }));
    glassS.position.set(0, 0.06, 0); group.add(glassS);
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.21, 32, 24), new THREE.MeshStandardMaterial({ color: 0xd41f16, metalness: 0.15, roughness: 0.3, envMapIntensity: 1.2 }));
    red.position.set(0, 0.06, 0); group.add(red);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({
      map: radialShadow(), transparent: true, opacity: 0.5, depthWrite: false, color: 0x9a8f80
    }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.25; scene.add(shadow);
    const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-3, 4, 3); scene.add(key);
    const fill = new THREE.DirectionalLight(0xdfe9e6, 1.0); fill.position.set(3.4, 1.6, -2.2); scene.add(fill);
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    group.rotation.x = 0.1;
  }

  /* ظل شعاعي مرسوم في كانفس صغير */
  function radialShadow() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(0,0,0,0.85)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  let scroll = 0, scrollTarget = 0, visible = true, raf = 0, t0 = performance.now();

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const narrow = w / h < 0.95;
    if (sceneName === 'attar') {
      camera.position.z = narrow ? 6.7 : 6.0;
      camera.position.y = narrow ? 1.45 : 1.35;
      camera.lookAt(0, 1.05, 0);
      group.position.x = narrow ? 0 : -1.25;
    } else {
      camera.position.z = narrow ? 6.4 : 5.3;
      camera.position.y = 0.35;
      camera.lookAt(0, 0.02, 0);
      group.position.x = narrow ? 0 : -0.8;
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - t0) / 1000, 0.05); t0 = now;
    scroll += (scrollTarget - scroll) * Math.min(dt * 6, 1);
    if (sceneName === 'attar') {
      group.rotation.y = 0.55 + scroll * 0.0016 + (reduced ? 0 : now * 0.00006);
      group.rotation.x = Math.sin(scroll * 0.0012) * 0.05;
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
  document.body.classList.add('has-3d');
  kick();
  /* قياس بسيط للـfps لأول ٣ ثواني */
  let frames = 0, start = performance.now();
  (function count() {
    frames++;
    if (performance.now() - start < 3000) requestAnimationFrame(count);
    else document.body.dataset.fps = Math.round(frames / ((performance.now() - start) / 1000));
  })();
}
