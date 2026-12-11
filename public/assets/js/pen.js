// «The Pen» — процедурная беспроводная rotary pen-машинка, Three.js r170 (иллюстрация типичной машинки, не оборудование студии).
// 7 слоёв по оси: картридж с иглой → рифлёный грип → корпус мотора → мотор и эксцентрик → кольцо хода (стенсил-фиолет) → батарея с LED → торцевой колпачок.
// Сцена: лист кальки с фиолетовой стенсил-веткой на дубовом столе, стальной поднос с 5 ink caps (InstancedMesh).
// mode 'scroll' (главная): поза = чистая функция прогресса секции (?p=0.5 — стоп-кадр; скролл назад восстанавливает всё):
//   hero → разворот ¾ → разлёт 7 слоёв с выносками → камера у каждого слоя → сборка → пролёт к игле → игла обводит стенсил тушью.
// mode 'idle' (process): машинка собрана, медленно вращается, тянется к курсору. Mobile: без теней/bloom, DPR ≤ 1.25, выноски скрыты.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TA = window.TA || {};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const span = (p, a, b) => ss((p - a) / (b - a));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 107; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const C_KALK = '#EFEBE3', C_STEN = '#4A2F8F', C_TUSCH = '#141216', C_STL = '#B7A6E8';

/* ── canvas-текстуры ── */
function tex(w, h, paint, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); paint(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  t.userData.ctx = x; t.userData.paint = (...a) => { paint(x, w, h, ...a); t.needsUpdate = true; };
  return t;
}
const knurl = (base, line) => tex(256, 256, (x, w, h) => {   // рифление «ромб»
  x.fillStyle = base; x.fillRect(0, 0, w, h); x.strokeStyle = line; x.lineWidth = 3;
  for (let k = -h; k < w + h; k += 16) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke(); x.beginPath(); x.moveTo(k, h); x.lineTo(k + h, 0); x.stroke(); }
}, [10, 3]);
const brushed = (base, n = 220) => tex(512, 64, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { x.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; x.fillRect(0, rnd() * h, w, .6 + rnd()); } }, [1, 1]);
const oak = () => tex(1024, 1024, (x, w, h) => {
  x.fillStyle = '#d9ccb4'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) { x.strokeStyle = rnd() > .5 ? 'rgba(150,110,60,.10)' : 'rgba(255,240,210,.18)'; x.lineWidth = .6 + rnd() * 2.2; x.beginPath(); const y = rnd() * h; x.moveTo(0, y);
    for (let k = 0; k <= 16; k++) x.lineTo(k * w / 16, y + Math.sin(k * .7 + y * .04) * 5 * rnd()); x.stroke(); }
}, [7, 5]);
// ветка на кальке: стебель (кубическая Безье) + листья; в canvas-координатах листа 1024×680
const BR = { P: [[170, 560], [380, 520], [560, 330], [880, 150]], n: 90 };
function bez(t) { const [a, b, c, d] = BR.P, u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; }
const STEM = Array.from({ length: BR.n + 1 }, (_, i) => bez(i / BR.n));
const LEAVES = Array.from({ length: 11 }, (_, k) => { const t = .1 + k * .08, [x, y] = bez(t), [x2, y2] = bez(t + .01), a = Math.atan2(y2 - y, x2 - x) + (k % 2 ? 1 : -1) * 1.0, L = 70 * (1 - t * .45);
  return { t, x, y, tx: x + Math.cos(a) * L, ty: y + Math.sin(a) * L, a, s: k % 2 ? 1 : -1, L }; });
function leafPath(x, l) { x.beginPath(); x.moveTo(l.x, l.y);
  x.quadraticCurveTo(l.x + Math.cos(l.a + l.s * .5) * l.L * .55, l.y + Math.sin(l.a + l.s * .5) * l.L * .55, l.tx, l.ty);
  x.quadraticCurveTo(l.x + Math.cos(l.a - l.s * .5) * l.L * .55, l.y + Math.sin(l.a - l.s * .5) * l.L * .55, l.x, l.y); }
function paintPaper(x, w, h, ink = 0) {
  x.clearRect(0, 0, w, h);
  x.fillStyle = '#f3f0ea'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(74,47,143,.07)'; x.lineWidth = 1; for (let i = 32; i < w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let i = 32; i < h; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
  // стенсил: фиолетовая термо-копия, чуть размытая
  x.save(); x.strokeStyle = 'rgba(92,60,170,.85)'; x.lineWidth = 3.2; x.lineCap = 'round'; x.shadowColor = 'rgba(74,47,143,.6)'; x.shadowBlur = 3;
  x.beginPath(); STEM.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); LEAVES.forEach(l => { leafPath(x, l); x.stroke(); }); x.restore();
  if (ink <= 0) return;
  // тушь: идёт по стеблю, листья появляются, когда игла их проходит; сдвиг 2px — стенсил остаётся виден
  x.save(); x.translate(-2, 2); x.strokeStyle = C_TUSCH; x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round';
  const m = Math.max(1, Math.round(ink * BR.n)); x.beginPath(); for (let i = 0; i <= m; i++) { const [a, b] = STEM[i]; i ? x.lineTo(a, b) : x.moveTo(a, b); } x.stroke();
  LEAVES.forEach(l => { if (l.t < ink) { leafPath(x, l); x.stroke(); } }); x.restore();
}

/* ── геометрия машинки (ось = локальная X; кончик иглы x ≈ -1.06) ── */
const phys = o => new THREE.MeshPhysicalMaterial(o), std = o => new THREE.MeshStandardMaterial(o);
function mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
const lathe = (pts, seg = 48) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); g.rotateZ(-Math.PI / 2); return g; };   // Y-ось лата → X
const cyl = (r, x0, x1, seg = 32, rt) => { const g = new THREE.CylinderGeometry(rt ?? r, r, x1 - x0, seg); g.rotateZ(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, 0); return g; };
const ring = (r, tube, x) => { const g = new THREE.TorusGeometry(r, tube, 8, 64); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); return g; };
const CENTER = [-.74, -.25, .19, .18, .495, .665, .855];   // центр каждого слоя по оси
const RAD = [.09, .115, .13, .085, .135, .12, .12];
function buildPen(Q) {
  const seg = Q.hi ? 56 : 28;
  const M = {
    shell: phys({ color: '#d9d6e6', transparent: true, opacity: .42, roughness: .12, clearcoat: 1, clearcoatRoughness: .1, depthWrite: false, side: THREE.DoubleSide }),
    steel: phys({ color: '#c9ccd2', metalness: 1, roughness: .22 }),
    black: phys({ color: '#1d1c22', metalness: .85, roughness: .3, clearcoat: 1, clearcoatRoughness: .2, map: brushed('#2a2930'), side: THREE.DoubleSide }),
    grip: phys({ color: '#24232a', metalness: .6, roughness: .55, map: knurl('#2b2a31', '#141318'), bumpMap: knurl('#888', '#222'), bumpScale: 1.2 }),
    copper: phys({ color: '#b8774a', metalness: 1, roughness: .3, map: brushed('#b8774a', 300) }),
    coil: phys({ color: '#3c3b42', metalness: .45, roughness: .62, map: brushed('#3c3b42', 300) }),
    copperDim: phys({ color: '#8a5a3c', metalness: .7, roughness: .45 }),
    brass: phys({ color: '#d0b06a', metalness: 1, roughness: .28 }),
    sten: phys({ color: C_STEN, metalness: .85, roughness: .32, clearcoat: .8, map: knurl('#5a3fa0', '#2f1d60'), bumpMap: knurl('#999', '#333'), bumpScale: .8 }),
    graph: phys({ color: '#3a3940', metalness: .3, roughness: .6 }),
    led: std({ color: C_STL, emissive: C_STL, emissiveIntensity: 2.2 }),
    white: phys({ color: '#f4f2ee', roughness: .35, clearcoat: .5 }),
  };
  const layers = []; const L = fn => { const g = new THREE.Group(); fn(g); layers.push(g); return g; };
  // 0 — Needle cartridge: прозрачный корпус, игла, мембрана
  L(g => {
    const body = mesh(lathe([[0, -.99], [.025, -.975], [.045, -.92], [.07, -.82], [.082, -.66], [.09, -.5], [.09, -.42], [0, -.42]], seg), M.shell, false); body.renderOrder = 2; g.add(body);
    g.add(mesh(cyl(.0045, -1.06, -.5, 10), M.steel));
    g.add(mesh(new THREE.ConeGeometry(.0045, .03, 10).rotateZ(Math.PI / 2).translate(-1.075, 0, 0), M.steel));
    g.add(mesh(cyl(.014, -.86, -.43, 16), M.steel));
    g.add(mesh(cyl(.07, -.47, -.445, seg), M.white));   // мембрана
    g.add(mesh(ring(.09, .006, -.43), M.white));
  });
  // 1 — Grip: рифлёный
  L(g => { g.add(mesh(lathe([[.075, -.42], [.1, -.405], [.115, -.37], [.115, -.12], [.112, -.09], [.105, -.08]], seg), M.grip)); g.add(mesh(ring(.113, .004, -.37), M.steel)); g.add(mesh(ring(.113, .004, -.12), M.steel)); });
  // 2 — Motor housing: анодированный алюминий, бороздки
  L(g => { g.add(mesh(lathe([[.105, -.08], [.126, -.06], [.13, -.02], [.13, .43], [.126, .46]], seg), M.black)); [.04, .08, .38].forEach(x => g.add(mesh(ring(.131, .0035, x), M.steel))); });
  // 3 — Motor & cam: медный мотор, вал, эксцентрик
  L(g => {
    g.add(mesh(cyl(.085, 0, .36, seg), M.coil)); [0.005, .355].forEach(y => g.add(mesh(ring(.0865, .0022, y), M.copperDim, false))); g.add(mesh(cyl(.088, .0, .02, seg), M.steel)); g.add(mesh(cyl(.088, .34, .36, seg), M.steel));
    g.add(mesh(cyl(.012, -.09, 0, 12), M.steel));
    const cam = mesh(cyl(.04, -.075, -.05, 24), M.brass); cam.position.y = .016; g.add(cam);
    for (let k = 0; k < 6; k++) { const w = mesh(ring(.086, .0025, .06 + k * .045), M.graph, false); g.add(w); }
  });
  // 4 — Stroke ring: фиолетовое кольцо регулировки хода
  L(g => { g.add(mesh(lathe([[.128, .46], [.135, .47], [.135, .52], [.128, .53]], seg), M.sten)); for (let k = 0; k < 12; k++) { const t = mesh(new THREE.BoxGeometry(.012, .006, .004), M.white, false); const a = k / 12 * Math.PI * 2; t.position.set(.495, Math.cos(a) * .136, Math.sin(a) * .136); t.rotation.x = -a; g.add(t); } });
  // 5 — Battery: графит + LED-кольцо + контакты
  L(g => { g.add(mesh(lathe([[.118, .53], [.12, .54], [.12, .79], [.118, .8]], seg), M.graph)); g.add(mesh(ring(.121, .006, .56), M.led, false)); g.add(mesh(cyl(.03, .52, .535, 16), M.brass)); });
  // 6 — End cap: купол + кнопка
  L(g => { g.add(mesh(lathe([[.12, .8], [.121, .86], [.105, .89], [.065, .905], [0, .91]], seg), M.black)); g.add(mesh(cyl(.025, .905, .918, 20), M.sten)); });
  return { layers, M };
}

/* ── сцена ── */
export function initPen(root, mode = 'scroll') {
  const cv = root.querySelector('.k3-cv'); if (!cv) return;
  const mob = matchMedia('(max-width: 760px)').matches || matchMedia('(pointer:coarse)').matches, RM = !!TA.RM, SCROLL = mode === 'scroll';
  const Q = { hi: !mob, dpr: Math.min(devicePixelRatio || 1, mob ? 1.25 : 1.75) };
  let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: !mob, powerPreference: 'high-performance', alpha: false }); if (!R.capabilities.isWebGL2) throw 0; }
  catch (e) { (root.closest('.k3') || root).classList.add('no-gl'); return; }
  R.setPixelRatio(Q.dpr); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
  R.shadowMap.enabled = Q.hi; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.background = new THREE.Color(C_KALK); S.fog = new THREE.Fog(C_KALK, 14, 36);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .75;
  const C = new THREE.PerspectiveCamera(32, 1, .02, 60);
  S.add(new THREE.HemisphereLight('#ffffff', '#d8cfc0', 1.1));
  const key = new THREE.DirectionalLight('#fff1dc', 2.6); key.position.set(-3, 5, 2.5); key.castShadow = Q.hi; key.shadow.mapSize.set(2048, 2048);   // окно слева
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 14 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; S.add(key);
  const rim = new THREE.DirectionalLight('#c8b8ff', 2.2); rim.position.set(3, 2, -3); S.add(rim);
  const ledL = new THREE.PointLight(C_STL, 0, 1.2, 2); S.add(ledL);
  // стол + лист кальки + поднос с ink caps
  const table = mesh(new THREE.PlaneGeometry(14, 10), std({ map: oak(), roughness: .95, color: '#ffffff' }), false); table.rotation.x = -Math.PI / 2; table.position.y = -.002; S.add(table);
  const paperT = tex(1024, 680, paintPaper); paperT.anisotropy = 8;
  const paper = mesh(new THREE.PlaneGeometry(2.6, 1.727), std({ map: paperT, roughness: .95, transparent: true, opacity: .97 }), false); paper.rotation.x = -Math.PI / 2; paper.rotation.z = .04; paper.position.y = .002; S.add(paper);
  const tray = new THREE.Group(); tray.position.set(1.95, 0, .35); tray.rotation.y = -.25; S.add(tray);
  tray.add(mesh(new RoundedBoxGeometry(1.0, .035, .6, 3, .015), phys({ color: '#d6d9de', metalness: 1, roughness: .25 })));
  const capGeo = new THREE.CylinderGeometry(.05, .045, .055, Q.hi ? 24 : 12), inkGeo = new THREE.CircleGeometry(.044, Q.hi ? 24 : 12); inkGeo.rotateX(-Math.PI / 2);
  const caps = new THREE.InstancedMesh(capGeo, phys({ color: '#f6f4f0', roughness: .3, clearcoat: .6 }), 5), inks = new THREE.InstancedMesh(inkGeo, phys({ color: '#111', roughness: .05, clearcoat: 1 }), 5);
  const dm = new THREE.Object3D(), ic = ['#0d0c10', '#0d0c10', '#26222c', '#4A2F8F', '#0d0c10'];
  for (let i = 0; i < 5; i++) { dm.position.set(-.34 + i * .17, .045, (i % 2 ? .08 : -.06)); dm.updateMatrix(); caps.setMatrixAt(i, dm.matrix); dm.position.y = .071; dm.updateMatrix(); inks.setMatrixAt(i, dm.matrix); inks.setColorAt(i, new THREE.Color(ic[i])); }
  caps.castShadow = true; tray.add(caps, inks);
  // пыль в луче окна
  const nD = Q.hi ? 140 : 50, dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffffff', size: Q.hi ? .012 : .018, transparent: true, opacity: .55, depthWrite: false }));
  const dp = new Float32Array(nD * 3), dseed = []; for (let i = 0; i < nD; i++) dseed.push([rnd() * 4 - 2.5, rnd() * 1.6, rnd() * 2 - 1, rnd() * .5 + .2]); dust.geometry.setAttribute('position', new THREE.BufferAttribute(dp, 3)); S.add(dust);

  const world = new THREE.Group(); S.add(world);
  const pen = new THREE.Group(); world.add(pen);
  const { layers, M } = buildPen(Q); layers.forEach(l => pen.add(l));
  layers.forEach(layer => { const seen = new Map(), mats = [];
    layer.traverse(o => { if (!o.material) return; const one = m => { if (!seen.has(m)) { const c = m.clone(); seen.set(m, c); mats.push({ m: c, o: c.opacity, e: c.emissiveIntensity }); } return seen.get(m); };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
    layer.userData.mats = mats; layer.userData.dim = 0; });
  const ledMat = layers[5].userData.mats.find(q => q.e > 1);

  // позы
  const EXP = [-.66, -.75, -.64, .02, .105, .285, .495].map((x, i) => V(x, (i - 3) * .075, 0));   // разлёт по оси ступенями
  const HERO_P = V(0, .55, 0), HERO_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.12, .32, .16));
  const TIP_DIR = V(-.42, -.78, .46).normalize();   // как держат машинку: игла вниз-вперёд
  const DRAW_Q = new THREE.Quaternion().setFromUnitVectors(V(-1, 0, 0), TIP_DIR);
  const FOC = [0, 1, 2, 3, 4, 5, 6];
  const canvasToWorld = (cx, cy) => { const v = V((cx / 1024 - .5) * 2.6, .004, (cy / 680 - .5) * 1.727); v.applyAxisAngle(V(0, 1, 0), .04); return v; };
  const tipAt = ink => { const f = clamp(ink) * BR.n, i = Math.min(BR.n - 1, Math.floor(f)), t = f - i, a = STEM[i], b = STEM[i + 1]; return canvasToWorld(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); };
  let W = 1, H = 1;
  const port = () => W / H < .8;
  const wide = () => { const a = W / H; return a < .6 ? 2.5 : a < .8 ? 1.9 : a < 1.2 ? 1.35 : a < 1.5 ? 1.08 : 1; };
  const anchorWorld = (i, e = 1) => V(CENTER[i], RAD[i] + .03, 0).add(EXP[i].clone().multiplyScalar(e)).applyQuaternion(HERO_Q).add(HERO_P);
  function camKeys() {
    const k = wide(), lx = port() ? 0 : .42, ks = [
      { p: 0, pos: V(.15 - lx, .95, 3.1 * k), look: V(-lx * .85, port() ? .62 : .5, 0) }, { p: .06, pos: V(.45 - lx, 1.0, 2.9 * k), look: V(-lx * .85, port() ? .62 : .5, 0) },
      { p: .15, pos: V(-1.5, .95, 1.7 * k), look: V(-.35, .52, 0) },                       // вдоль иглы, ¾
      { p: .31, pos: V(0, 1.4, 3.7 * k), look: V(.0, .66, 0) }];                         // разлёт целиком
    FOC.forEach((li, r) => { const a = anchorWorld(li), t = .34 + (r + .5) * .06;
      const ctr = V(0, .66, 0), lk = ctr.clone().lerp(a, port() ? .5 : .28); ks.push({ p: t, pos: lk.clone().add(V(.1, port() ? .9 : .6, port() ? 2.3 * k : 3.35 * (k > 1.2 ? 1.1 : 1))), look: lk }); });
    ks.push({ p: .79, pos: V(0, 1.35, 4.2 * k), look: V(0, .55, 0) }, { p: .86, pos: V(1.5, 1.25, 2.6 * k), look: V(0, .4, 0) });
    return ks;
  }
  let KEYS = [];
  function camAt(p) {
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) if (p >= KEYS[i].p && p <= KEYS[i + 1].p) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    if (p > b.p) return { pos: b.pos.clone(), look: b.look.clone() };
    const t = ss((p - a.p) / ((b.p - a.p) || 1));
    return { pos: a.pos.clone().lerp(b.pos, t), look: a.look.clone().lerp(b.look, t) };
  }
  const focusAt = p => (p < .34 || p >= .76) ? -1 : FOC[clamp(Math.floor((p - .34) / .06), 0, 6)];
  const explodeAt = (p, i) => { const d = Math.abs(i - 3) * .008; return span(p, .18 + d, .3 + d) * (1 - span(p, .76 + d, .85 + d)); };
  const drawW = p => SCROLL ? span(p, .855, .91) : 0;        // машинка опускается к листу
  const inkAt = p => SCROLL ? span(p, .9, .985) : 0;         // игла обводит стенсил

  // postFX: bloom (LED) + grade (лёгкая виньетка, зерно, тёплый тон, фиолетовая «скан-линия» стенсила)
  let comp = null, grade = null, bloom = null;
  if (Q.hi) try {
    comp = new EffectComposer(R); comp.addPass(new RenderPass(S, C));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .18, .5, .93); comp.addPass(bloom);
    comp.addPass(new OutputPass());
    grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uScan: { value: -1 }, uRes: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,uScan;uniform vec2 uRes;varying vec2 vUv;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 q=vUv-.5;q.x*=uRes.x/uRes.y;float d=length(q);
          c.rgb*=mix(.86,1.,smoothstep(.95,.25,d));
          c.rgb=mix(c.rgb,c.rgb*vec3(1.03,1.,.96),.5);
          float s=uScan<0.?0.:exp(-pow((vUv.x*.7+vUv.y*.3-uScan*1.4+.2)*5.,2.))*.06;c.rgb=mix(c.rgb,c.rgb*vec3(.86,.8,1.08),s);
          c.rgb+=(h(vUv*uRes+uTime)-.5)*.035;gl_FragColor=c;}` });
    comp.addPass(grade);
  } catch (e) { comp = null; }
  function size() { W = cv.clientWidth || 1; H = cv.clientHeight || 1; R.setSize(W, H, false); C.aspect = W / H; C.updateProjectionMatrix(); if (comp) { comp.setSize(W, H); comp.setPixelRatio(Q.dpr); } if (grade) grade.uniforms.uRes.value.set(W, H); KEYS = camKeys(); }
  addEventListener('resize', size); size();

  // DOM
  const labs = SCROLL ? [...root.querySelectorAll('.plab')] : [];
  const svg = root.querySelector('.k3-lines'), lines = [];
  if (svg) labs.forEach(() => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 3.5); svg.append(l, c); lines.push([l, c]); });
  const head = root.querySelector('.k3-head'), panel = root.querySelector('.k3-panel'), end = root.querySelector('.k3-end'), prog = [...root.querySelectorAll('.kp-sl i')];
  const kpN = root.querySelector('[data-kp-n]'), kpT = root.querySelector('[data-kp-t]'), kpD = root.querySelector('[data-kp-d]');
  const endH = end && end.querySelector('.ot');
  const sec = root.closest('section') || root;
  const sTop = () => sec.getBoundingClientRect().top + scrollY;
  const goLayer = li => { const r = FOC.indexOf(li); const p = r >= 0 ? .34 + (r + .5) * .06 : .3; const y = sTop() + p * (sec.offsetHeight - innerHeight); TA.lenis ? TA.lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: 'smooth' }); };
  let hoverDom = -1;
  labs.forEach((b, k) => { b.addEventListener('click', () => goLayer(k)); b.addEventListener('mouseenter', () => hoverDom = k); b.addEventListener('mouseleave', () => hoverDom = -1); });

  // пружины и курсор (аддитивно поверх позы)
  const spr = layers.map(() => ({ x: 0, v: 0 })), tilt = { x: 0, y: 0, vx: 0, vy: 0 };
  const mouse = new THREE.Vector2(9, 9), ray = new THREE.Raycaster(); let hover = -1, mx = .5, my = .5;
  const pointerEl = SCROLL ? root : (root.closest('section') || root);
  pointerEl.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; mouse.set(mx * 2 - 1, -(my * 2 - 1)); });
  pointerEl.addEventListener('pointerleave', () => { mouse.set(9, 9); hover = -1; TA.cursorLabel && TA.cursorLabel(null); });
  const boxes = layers.map(() => new THREE.Box3());
  function pick() {
    if (mouse.x > 5) return -1; ray.setFromCamera(mouse, C); let best = -1, bd = 1e9; const hit = new THREE.Vector3();
    layers.forEach((l, i) => { boxes[i].setFromObject(l).expandByScalar(.008); if (ray.ray.intersectBox(boxes[i], hit)) { const d = hit.distanceTo(C.position); if (d < bd) { bd = d; best = i; } } });
    return best;
  }
  cv.addEventListener('click', () => { if (SCROLL && hover >= 0) goLayer(hover); });

  const P0 = TA.Q && TA.Q.get('p'); const frozen = P0 != null && SCROLL;
  function progress() { if (!SCROLL) return 0; const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, sec.offsetHeight - innerHeight)); }
  let lastR = 0, ps = frozen ? +P0 : progress(), vis = true, last = performance.now(), clock = 0, lastF = -2, slowT = 0, fastT = 0, fAmt = 0, endOn = false, lastInk = -1;
  new IntersectionObserver(([e]) => vis = e.isIntersecting, { rootMargin: '15% 0px' }).observe(root);
  const tmp = new THREE.Vector3(), qTmp = new THREE.Quaternion(), qRoll = new THREE.Quaternion();

  function pose(p, dt) {
    const f = SCROLL ? focusAt(p) : -1, kf = frozen || RM ? 1 : 1 - Math.exp(-6 * dt);
    fAmt += ((f >= 0 ? 1 : 0) - fAmt) * kf;
    const w = drawW(p), ink = inkAt(p);
    // машинка: hero ⇄ «в руке над листом»; кончик иглы идёт по ветке
    const tip = tipAt(ink), drawPos = tip.clone().addScaledVector(TIP_DIR, -1.075).addScaledVector(V(0, 1, 0), .012 * (1 - span(p, .9, .92)));
    pen.position.copy(HERO_P).lerp(drawPos, w);
    const roll = SCROLL ? (p < .18 ? p * 2.2 : .4) + (frozen || RM ? 0 : Math.sin(clock * .4) * .05) : clock * .35;
    qRoll.setFromAxisAngle(V(1, 0, 0), roll * (1 - w));
    qTmp.copy(HERO_Q).slerp(DRAW_Q, w); pen.quaternion.copy(qTmp).multiply(qRoll);
    if (!SCROLL) pen.position.y += RM ? 0 : Math.sin(clock * .9) * .02;
    layers.forEach((L, i) => {
      const e = SCROLL ? explodeAt(p, i) : 0;
      L.userData.f = (L.userData.f || 0) + ((i === f ? 1 : 0) - (L.userData.f || 0)) * kf;
      tmp.copy(EXP[i]).multiplyScalar(e); tmp.y += spr[i].x + L.userData.f * .12;
      L.position.copy(tmp);
      L.rotation.x = e * (i % 2 ? .5 : -.5) + L.userData.f * Math.sin(clock * .8) * .3;
      const dim = fAmt * (1 - L.userData.f) * .5;
      if (Math.abs(dim - L.userData.dim) > .003) { L.userData.dim = dim; L.userData.mats.forEach(q => { q.m.transparent = q.o < 1; q.m.opacity = q.o; q.m.depthWrite = q.o >= 1; }); }
    });
    // LED батареи «дышит», ярче в фокусе
    const le = .9 + Math.sin(clock * 2.2) * .3 + layers[5].userData.f * 1.4;
    if (ledMat) ledMat.m.emissiveIntensity = 1.6 * le; layers[5].getWorldPosition(tmp); ledL.position.copy(tmp); ledL.intensity = Q.hi ? .6 * le : 0;
    // тушь по стенсилу
    if (Math.abs(ink - lastInk) > .004 || (ink === 0 && lastInk !== 0) || (ink >= 1 && lastInk < 1)) { lastInk = ink; paperT.userData.paint(ink); }
    // пыль в луче окна
    const pa = dust.geometry.attributes.position.array;
    for (let i = 0; i < nD; i++) { const [x0, y0, z0, sp] = dseed[i], t = (clock * sp * .05 + y0 / 1.6) % 1; pa[i * 3] = x0 + Math.sin(clock * sp + i) * .05; pa[i * 3 + 1] = .1 + t * 1.6; pa[i * 3 + 2] = z0; }
    dust.geometry.attributes.position.needsUpdate = true;
    // скан-линия стенсила на разлёте и в финале
    if (grade) grade.uniforms.uScan.value = SCROLL && p > .17 && p < .32 ? (p - .17) / .15 : SCROLL && p > .89 && p < .99 ? (p - .89) / .1 : -1;
    if (bloom) bloom.strength = .14 + layers[5].userData.f * .25;
    // камера
    if (SCROLL) {
      const c = camAt(Math.min(p, .86)), fw = span(p, .855, .92), k = wide();
      if (fw > 0) { const tp = tipAt(ink), kk = port() ? k * .75 : k; c.pos.lerp(tp.clone().add(V(.62 * kk, .55 * kk, .78 * kk)), fw); c.look.lerp(tp.clone().add(V(.08, .02, 0)), fw); }
      C.position.copy(c.pos); C.lookAt(c.look);
    } else { const k = wide(); C.position.set(.2, 1.3, 3.6 * k); C.lookAt(0, port() ? .75 : .32, 0); }
    return { f };
  }

  function labels(p, st) {
    if (!SCROLL) return;
    if (head) head.style.opacity = String(1 - span(p, .08, .15));
    const eo = p > .92;
    if (end && eo !== endOn) { endOn = eo; end.classList.toggle('is-on', eo); if (endH && TA.overtrek) TA.overtrek(endH, eo, !eo); }
    const show = span(p, .25, .31) * (1 - span(p, .74, .78));
    const fr = FOC.indexOf(st.f);
    prog.forEach((s, k) => s.classList.toggle('on', fr >= k));
    if (panel) panel.classList.toggle('is-on', st.f >= 0);
    if (st.f !== lastF) { lastF = st.f; if (st.f >= 0 && labs[st.f]) { kpN.textContent = '0' + (fr + 1) + ' / 07'; kpT.textContent = labs[st.f].querySelector('b').textContent; kpD.textContent = labs[st.f].querySelectorAll('span')[1].textContent; } }
    if (!labs.length || getComputedStyle(labs[0].parentElement).display === 'none') return;
    const pts = labs.map((_, k) => { const L = layers[k]; tmp.set(CENTER[k], 0, 0); L.localToWorld(tmp); tmp.project(C); return { k, x: (tmp.x * .5 + .5) * W, y: (-tmp.y * .5 + .5) * H, top: k % 2 === 0 }; });
    const LW = 232, topY = Math.max(92, H * .12), botY = H * .775;
    [true, false].forEach(tp => { const row = pts.filter(q => q.top === tp).sort((a, b) => a.x - b.x); let prev = 8 - LW;
      row.forEach(q => { q.lx = Math.max(16, q.x - LW / 2, prev + LW + 10); prev = q.lx; });
      for (let i = row.length - 1, mx2 = W - LW - 16; i >= 0; i--) { row[i].lx = Math.min(row[i].lx, mx2); mx2 = row[i].lx - LW - 10; } });
    pts.forEach(q => {
      const el = labs[q.k], lx = q.lx, ly = q.top ? topY : botY, hh = el.offsetHeight || 80;
      const isF = st.f === q.k || hoverDom === q.k || hover === q.k, o = show * (st.f >= 0 && !isF ? .6 : 1);
      el.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px)`; el.style.opacity = o.toFixed(3); el.style.pointerEvents = o > .3 ? 'auto' : 'none';
      el.classList.toggle('is-focus', isF);
      const [ln, c] = lines[q.k], ax = Math.max(lx + 14, Math.min(lx + LW - 14, q.x)), ay = q.top ? ly + hh : ly;
      ln.setAttribute('x1', ax); ln.setAttribute('y1', ay); ln.setAttribute('x2', q.x); ln.setAttribute('y2', q.y); ln.style.opacity = (o * .95).toFixed(3); ln.style.strokeWidth = isF ? 2 : 1.3; c.style.fill = isF ? '#4A2F8F' : '';
      c.setAttribute('cx', q.x); c.setAttribute('cy', q.y); c.style.opacity = o.toFixed(3);
    });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const idle = SCROLL && Math.abs((frozen ? +P0 : progress()) - ps) < 1e-4 && hover < 0 && hoverDom < 0 && spr.every(q => Math.abs(q.v) < 1e-3) && fAmt < .01;
    if (idle && now - lastR < 32) return; lastR = now;   // в покое — 30 fps
    const dtr = (now - last) / 1000, dt = Math.max(0, Math.min(.05, dtr)); last = now;
    if (!vis || document.hidden) return;
    if (dtr > 1 / 28 && !idle) { slowT += dtr; fastT = 0; if (slowT > 1 && Q.dpr > .9) { Q.dpr = Math.max(.9, Q.dpr - .12); R.setPixelRatio(Q.dpr); size(); slowT = 0; } }
    else { fastT += dtr; slowT = 0; if (fastT > 4 && Q.dpr < Math.min(devicePixelRatio || 1, mob ? 1.25 : 1.75)) { Q.dpr = Math.min(Q.dpr + .06, mob ? 1.25 : 1.75); R.setPixelRatio(Q.dpr); size(); fastT = 0; } }
    if (!frozen && !RM) clock += dt;
    const target = frozen ? +P0 : progress();
    ps += (target - ps) * (frozen || RM ? 1 : 1 - Math.exp(-5 * dt));
    hover = RM ? -1 : pick();
    layers.forEach((_, i) => { const s = spr[i], goal = (i === hover || i === hoverDom) && explodeAt(ps, i) > .5 ? .06 : 0; s.v += ((goal - s.x) * 190 - s.v * 19) * dt; s.x += s.v * dt; });
    const tx = mouse.x > 5 ? 0 : (my - .5) * .08, ty = mouse.x > 5 ? 0 : (mx - .5) * .16, damp = 1 - drawW(ps);
    tilt.vx += ((tx * damp - tilt.x) * 38 - tilt.vx * 8.5) * dt; tilt.x += tilt.vx * dt; tilt.vy += ((ty * damp - tilt.y) * 38 - tilt.vy * 8.5) * dt; tilt.y += tilt.vy * dt;
    world.rotation.x = RM ? 0 : tilt.x; world.rotation.y = RM ? 0 : tilt.y;
    if (hover >= 0) TA.cursorLabel && TA.cursorLabel('part');
    const st = pose(ps, dt);
    labels(ps, st);
    if (grade) grade.uniforms.uTime.value = frozen ? 1 : clock;
    if (comp) comp.render(); else R.render(S, C);
  }
  requestAnimationFrame(frame);
  root.classList.add('gl-ok');
  TA.pen = TA.pen || []; TA.pen.push({ mode, get p() { return ps; }, dbg: () => ({ cam: C.position.toArray().map(v => +v.toFixed(2)), pen: pen.position.toArray().map(v => +v.toFixed(3)) }) });
}
