import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

// 座標：+Z 艦艏、+Y 向上、+X 左舷。offset 為分解 100% 時的位移。
// parts：同一子系統內需各自展開的子節點（飛彈系統分處艦艏與艦舯兩舷）。
const SYSTEMS = {
  Hull: {
    name: '匿蹤船殼',
    offset: [0, -1.5, 0],
    text: '修長艦艏搭配內傾舷側，把雷達波折射到其他方向，降低被偵測的機會。水線以下漆磚紅色防污漆，艦艉為平直艉板。',
  },
  MainDeck: {
    name: '主甲板與飛行甲板',
    offset: [0, -0.2, 0],
    text: '從艦艏錨機區一路延伸到艦艉，承載所有上層裝備。後段飛行甲板漆有白色「H」與降落區標線，供直升機起降對位。',
  },
  Superstructure: {
    name: '艦橋與上層結構',
    offset: [0, 1.95, 0],
    text: '傾斜壁面與舷側連成一體，減少會反射雷達波的直角。前方深色舷窗帶是艦橋，負責航行操控與瞭望。',
  },
  MastsAndRadar: {
    name: '桅桿與雷達',
    offset: [0, 3.2, 0],
    text: '前後兩座錐形主桅架高對空與平面搜索雷達，擴大偵測距離。白色球型罩保護內部天線不受風雨與鹽霧侵蝕。',
  },
  Funnel: {
    name: '匿蹤煙囪',
    offset: [0, 2.6, -1.3],
    text: '排出主機廢氣，外罩同樣採傾斜切面。深灰色排氣口朝後上方，讓熱氣遠離桅桿與天線。',
  },
  MainGun: {
    name: '76 公厘快砲',
    offset: [0, 0.9, 1.5],
    text: '位於艦艏 A 砲位，可對付水面、岸上與空中目標。本模型以菱形切面砲塔示意匿蹤外形。',
  },
  MissileSystems: {
    name: '飛彈系統',
    offset: [0, 0, 0],
    parts: {
      MissileSystems_SAM: [0, 2.2, 1.2],
      MissileSystems_SSM_Port: [2.0, 0.2, 0],
      MissileSystems_SSM_Stbd: [-2.0, 0.2, 0],
    },
    text: '艦橋前方 B 砲位是海欉樹防空飛彈發射座，負責近程防空。艦舯兩組斜置發射箱示意雄風二型攻船飛彈（反艦飛彈），分別朝左右舷發射。',
  },
  HangarAndHelideck: {
    name: '直升機庫',
    offset: [0, 0.9, -2.3],
    text: '收容並維護艦載反潛直升機，後方深色捲門直通飛行甲板。兩側結構設有通道與裝備艙間。',
  },
  CIWS: {
    name: 'Mk 15 方陣快砲',
    offset: [0, 2.4, -2.3],
    text: '裝在直升機庫頂的近迫武器系統（CIWS），為最後一道防線，以高射速機砲攔截逼近的飛彈與飛機。白色圓筒內是搜索與追蹤雷達。',
  },
};

// 相機方向（由目標指向相機）；portrait 供直屏使用，讓艦身沿畫面長邊延伸
const PRESETS = {
  iso: { dir: [0.95, 0.42, 0.62], portrait: [0.55, 0.62, 1] },
  side: { dir: [1, 0.07, 0] },
  top: { dir: [0.001, 1, 0], portrait: [0, 1, -0.001] },
  bow: { dir: [0.42, 0.24, 1] },
  stern: { dir: [0.62, 0.4, -1] },
};
const FIT_MARGIN = 1.06;
const TWEEN_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;

window.__kangdingReady = false;
window.__kangdingNodes = [];

const $ = (id) => document.getElementById(id);
const ui = {
  title: $('title'), hint: $('hint'), card: $('card'), cardHead: $('card-head'),
  cardName: $('card-name'), cardToggle: $('card-toggle'), cardCode: $('card-code'),
  cardText: $('card-text'), controls: $('controls'), slider: $('explode'),
  value: $('explode-value'), toggle: $('toggle'),
  presets: [...document.querySelectorAll('[data-preset]')],
};
const mobile = window.matchMedia('(max-width: 900px)');

// ---------------------------------------------------------------- 場景
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const gl = renderer.getContext();
window.__webglInfo = {
  isWebGL2: gl instanceof WebGL2RenderingContext,
  renderer: gl.getParameter(gl.RENDERER),
  vendor: gl.getParameter(gl.VENDOR),
};

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'));
  return new THREE.CanvasTexture(canvas);
}

const scene = new THREE.Scene();
scene.background = canvasTexture(4, 512, (ctx) => {
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#c9dbe9');
  g.addColorStop(0.55, '#dbe6ef');
  g.addColorStop(1, '#eef2f5');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
});
scene.background.colorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 4;
controls.maxDistance = 90;
controls.maxPolarAngle = Math.PI * 0.58;

scene.add(new THREE.HemisphereLight('#f4f9ff', '#8295a3', 1.7));
const key = new THREE.DirectionalLight('#fff3de', 2.6);
key.position.set(9, 13, 7);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key);
const rim = new THREE.DirectionalLight('#bfe0f5', 1.3);
rim.position.set(-8, 5, -9);
scene.add(rim);

// 海面：波紋法線貼圖圓盤＋同心刻度線，隨船殼一起下移
const sea = new THREE.Group();
{
  const size = 512;
  const ripple = canvasTexture(size, size, (ctx) => {
    const img = ctx.createImageData(size, size);
    const k = (2 * Math.PI) / size;
    // 以整數頻率的正弦疊加，確保貼圖可無縫重複
    const waves = [[3, 2, 0.7], [-4, 7, 0.7], [9, -5, 0.6], [6, 13, 0.5], [-17, 8, 0.4], [21, 19, 0.3]];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let dx = 0;
        let dy = 0;
        for (const [a, b, amp] of waves) {
          const c = Math.cos(k * (a * x + b * y) + a) * amp;
          dx += c * Math.sign(a) * 0.5;
          dy += c * Math.sign(b) * 0.5;
        }
        img.data.set([128 + dx * 60, 128 + dy * 60, 255, 255], (y * size + x) * 4);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping;
  ripple.repeat.set(9, 9);
  ripple.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const fade = canvasTexture(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.45, '#ddd');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(20, 96),
    new THREE.MeshStandardMaterial({
      color: '#5f8fae', roughness: 0.6, normalMap: ripple, normalScale: new THREE.Vector2(0.35, 0.35),
      alphaMap: fade, transparent: true, opacity: 0.45, depthWrite: false,
    }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.receiveShadow = true;
  sea.add(disc);
  for (const r of [8, 11, 14]) {
    const pts = new THREE.EllipseCurve(0, 0, r, r).getPoints(160).map((p) => new THREE.Vector3(p.x, 0.004, p.y));
    sea.add(new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: '#f5fafc', transparent: true, opacity: 0.5, depthWrite: false }),
    ));
  }
  scene.add(sea);
}

// ---------------------------------------------------------------- 狀態
const systems = new Map(); // code -> { root, materials }
const movers = []; // { code, node, home, offset, box, lines }
const pose = { target: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), dist: 20 };
let explode = 0;
let preset = 'iso';
let followPreset = true; // 使用者手動轉動後，分解時不再自動重新取景
let explodeTween = null;
let cameraTween = null;
let selected = null;
let dirty = true;

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function makeGuide() {
  const geometry = new LineGeometry();
  // 被艦體遮住的區段以較淡的線表示
  return [{ depthTest: true, base: 0.95 }, { depthTest: false, base: 0.28 }].map(({ depthTest, base }) => {
    const line = new Line2(geometry, new LineMaterial({
      color: '#c26a12', linewidth: 1.8, dashed: true, dashSize: 0.09, gapSize: 0.07,
      transparent: true, depthTest, depthWrite: false,
    }));
    line.userData.base = base;
    line.frustumCulled = false;
    line.renderOrder = 2;
    scene.add(line);
    return line;
  });
}

function applyExplode(value) {
  explode = THREE.MathUtils.clamp(value, 0, 1);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  for (const m of movers) {
    m.node.position.copy(m.home).addScaledVector(m.offset, explode);
    m.box.getCenter(from);
    to.copy(from).addScaledVector(m.offset, explode);
    const show = explode > 0.001;
    if (show) m.lines[0].geometry.setPositions([...from.toArray(), ...to.toArray()]);
    for (const line of m.lines) {
      line.visible = show;
      if (show) line.computeLineDistances();
      line.material.opacity = line.userData.base * Math.min(1, explode * 6);
    }
  }
  sea.position.y = SYSTEMS.Hull.offset[1] * explode;
  const pct = Math.round(explode * 100);
  ui.slider.value = pct;
  ui.value.textContent = `${pct}%`;
  const goal = explodeTween ? explodeTween.to : explode;
  ui.toggle.textContent = goal > 0 ? '復原組合' : '一鍵分解';
  dirty = true;
}

// ---------------------------------------------------------------- 取景
/** 扣除標題、卡片、控制列後，可用來放艦體的畫面範圍（px）。 */
function usableRect() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const card = ui.card.getBoundingClientRect();
  const bottom = mobile.matches ? card.top : ui.controls.getBoundingClientRect().top;
  const right = mobile.matches ? w : card.left;
  const top = ui.title.getBoundingClientRect().bottom;
  return { x0: 12, x1: right - 12, y0: top + 8, y1: Math.max(bottom - 12, top + 120), w, h };
}

/** 讓目前分解狀態的所有部件剛好落在可用範圍內。 */
function fitPreset(name) {
  const rect = usableRect();
  const def = PRESETS[name];
  const isPortrait = rect.x1 - rect.x0 < rect.y1 - rect.y0;
  const dir = new THREE.Vector3(...((isPortrait && def.portrait) || def.dir)).normalize();
  const right = new THREE.Vector3().crossVectors(camera.up, dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const tanFull = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanV = (tanFull * (rect.y1 - rect.y0)) / rect.h / FIT_MARGIN;
  const tanH = (tanFull * (rect.x1 - rect.x0)) / rect.h / FIT_MARGIN;

  const pts = [];
  for (const { box, offset } of movers) {
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(
        i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z,
      ).addScaledVector(offset, explode);
      pts.push([p.dot(right), p.dot(up), p.dot(dir)]);
    }
  }
  // 沿視平面平移到投影中心，再求最小距離；透視需疊代數次收斂
  let a = 0;
  let b = 0;
  const depth = (Math.min(...pts.map((p) => p[2])) + Math.max(...pts.map((p) => p[2]))) / 2;
  let dist = 40;
  for (let i = 0; i < 12; i++) {
    const xs = pts.map((p) => (p[0] - a) / (dist + depth - p[2]));
    const ys = pts.map((p) => (p[1] - b) / (dist + depth - p[2]));
    a += ((Math.min(...xs) + Math.max(...xs)) / 2) * dist;
    b += ((Math.min(...ys) + Math.max(...ys)) / 2) * dist;
    dist = Math.max(...pts.map((p) => p[2] - depth
      + Math.max(Math.abs(p[0] - a) / tanH, Math.abs(p[1] - b) / tanV)));
  }
  const target = new THREE.Vector3().addScaledVector(right, a).addScaledVector(up, b).addScaledVector(dir, depth);
  return { target, dir, dist };
}

function applyPose({ target, dir, dist }) {
  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(dir, dist);
  controls.update();
  dirty = true;
}

function currentPose() {
  const offset = camera.position.clone().sub(controls.target);
  const dist = offset.length();
  return { target: controls.target.clone(), dir: offset.divideScalar(dist), dist };
}

function updateFollow(k = 1) {
  const goal = fitPreset(preset);
  if (k >= 1) return applyPose(goal);
  const from = cameraTween.from;
  const turn = new THREE.Quaternion().setFromUnitVectors(from.dir, goal.dir);
  pose.target.lerpVectors(from.target, goal.target, k);
  pose.dir.copy(from.dir).applyQuaternion(new THREE.Quaternion().slerp(turn, k));
  pose.dist = THREE.MathUtils.lerp(from.dist, goal.dist, k);
  return applyPose(pose);
}

function markPreset(name) {
  for (const b of ui.presets) b.setAttribute('aria-pressed', String(b.dataset.preset === name));
}

function choosePreset(name) {
  if (!PRESETS[name]) throw new Error(`未知視角：${name}`);
  preset = name;
  followPreset = true;
  markPreset(name);
}

function layout() {
  const rect = usableRect();
  renderer.setSize(rect.w, rect.h);
  camera.aspect = rect.w / rect.h;
  // 將投影中心移到可用範圍中央
  camera.setViewOffset(rect.w, rect.h, rect.w / 2 - (rect.x0 + rect.x1) / 2,
    rect.h / 2 - (rect.y0 + rect.y1) / 2, rect.w, rect.h);
  if (movers.length && followPreset && !cameraTween) updateFollow();
  dirty = true;
}

// ---------------------------------------------------------------- 動畫
function animateExplode(to) {
  explodeTween = { from: explode, to, start: performance.now() };
}

function animatePreset(name) {
  choosePreset(name);
  cameraTween = { from: currentPose(), start: performance.now() };
}

function frame(now) {
  requestAnimationFrame(frame);
  if (explodeTween) {
    const tw = explodeTween;
    const k = TWEEN_MS ? THREE.MathUtils.clamp((now - tw.start) / TWEEN_MS, 0, 1) : 1;
    if (k >= 1) explodeTween = null;
    applyExplode(THREE.MathUtils.lerp(tw.from, tw.to, ease(k)));
    if (followPreset && !cameraTween) updateFollow();
  }
  if (cameraTween) {
    const k = TWEEN_MS ? THREE.MathUtils.clamp((now - cameraTween.start) / TWEEN_MS, 0, 1) : 1;
    updateFollow(ease(k));
    if (k >= 1) cameraTween = null;
  }
  if (controls.update()) dirty = true;
  if (dirty) renderNow();
}

function renderNow() {
  dirty = false;
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- 選取與說明卡
function setCardOpen(open) {
  ui.card.classList.toggle('collapsed', !open);
  ui.cardHead.setAttribute('aria-expanded', String(open));
  ui.cardToggle.textContent = open ? '收合' : '展開';
}

const emptyCard = { name: ui.cardName.textContent, text: ui.cardText.textContent };

function select(code) {
  selected = code;
  for (const [c, { materials }] of systems) {
    for (const m of materials) {
      m.emissive.set(c === code ? '#ff8a1f' : '#000000');
      m.emissiveIntensity = 0.42;
    }
  }
  const info = code ? SYSTEMS[code] : emptyCard;
  ui.cardName.textContent = info.name;
  ui.cardCode.textContent = code ?? '';
  ui.cardText.textContent = info.text;
  setCardOpen(Boolean(code));
  dirty = true;
}

function pick(event) {
  const ndc = new THREE.Vector2(
    (event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2,
  );
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects([...systems.values()].map((s) => s.root), true)[0];
  return hit ? hit.object.userData.system : null;
}

let down = null;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; // 雙指操作不算點擊
});
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons === 0) canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
});
canvas.addEventListener('pointerup', (e) => {
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) {
    const code = pick(e);
    select(code === selected ? null : code);
  }
  down = null;
});

function releaseCamera() {
  followPreset = false;
  cameraTween = null;
  markPreset(null);
}
let dragging = false;
controls.addEventListener('start', () => { dragging = true; });
controls.addEventListener('end', () => { dragging = false; });
controls.addEventListener('change', () => {
  dirty = true;
  if (dragging && !cameraTween && !explodeTween) releaseCamera();
});
canvas.addEventListener('wheel', releaseCamera, { passive: true });

ui.cardHead.addEventListener('click', () => {
  if (mobile.matches) setCardOpen(ui.card.classList.contains('collapsed'));
});
ui.slider.addEventListener('input', () => {
  explodeTween = null;
  applyExplode(ui.slider.value / 100);
  if (followPreset && !cameraTween) updateFollow();
});
ui.toggle.addEventListener('click', () => {
  const goal = explodeTween ? explodeTween.to : explode;
  animateExplode(goal > 0 ? 0 : 1);
});
for (const button of ui.presets) {
  button.addEventListener('click', () => {
    animatePreset(button.dataset.preset);
    if (button.dataset.preset === 'stern') animateExplode(1); // 「艦艉分解」同時展開
  });
}

// ---------------------------------------------------------------- 載入
function setupModel(root) {
  scene.add(root);
  root.updateMatrixWorld(true);
  for (const code of Object.keys(SYSTEMS)) {
    const node = root.getObjectByName(code);
    if (!node) {
      console.error(`GLB 缺少節點：${code}`);
      continue;
    }
    const def = SYSTEMS[code];
    const materials = new Map(); // 每個子系統各自複製材質，避免高亮互相影響
    const meshes = [];
    node.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const mesh of meshes) {
      if (!materials.has(mesh.material)) materials.set(mesh.material, mesh.material.clone());
      mesh.material = materials.get(mesh.material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.system = code;
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry, 28),
        new THREE.LineBasicMaterial({ color: '#22323f', transparent: true, opacity: 0.22 }),
      );
      edges.raycast = () => {};
      mesh.add(edges);
    }
    systems.set(code, { root: node, materials: [...materials.values()] });

    const targets = def.parts
      ? Object.entries(def.parts).map(([name, offset]) => [root.getObjectByName(name), offset])
      : [[node, def.offset]];
    for (const [target, offset] of targets) {
      movers.push({
        code,
        node: target,
        home: target.position.clone(),
        offset: new THREE.Vector3(...offset),
        box: new THREE.Box3().setFromObject(target),
        lines: makeGuide(),
      });
    }
  }
  window.__kangdingNodes = [...systems.keys()];
}

window.__setExplode = (value) => {
  explodeTween = null;
  cameraTween = null;
  applyExplode(value);
  if (followPreset) updateFollow();
  renderNow();
};
window.__setCameraPreset = (name) => {
  cameraTween = null;
  choosePreset(name);
  updateFollow();
  renderNow();
};
/** 目前各展開單元的世界座標包圍盒，供驗證腳本檢查是否重疊。 */
window.__kangdingBoxes = () => movers.map(({ code, node }) => {
  const box = new THREE.Box3().setFromObject(node);
  return { code, node: node.name, min: box.min.toArray(), max: box.max.toArray() };
});

new GLTFLoader().load(`${import.meta.env.BASE_URL}kangding.glb`, (gltf) => {
  setupModel(gltf.scene);
  applyExplode(0);
  choosePreset('iso');
  layout();
  renderNow();
  // 卡片展開／收合或字型載入改變版面時重新取景
  const observer = new ResizeObserver(layout);
  for (const el of [ui.card, ui.controls, ui.title]) observer.observe(el);
  window.addEventListener('resize', layout);
  requestAnimationFrame((now) => {
    frame(now);
    window.__kangdingReady = true;
  });
}, undefined, (err) => {
  console.error('kangding.glb 載入失敗：', err);
  ui.hint.textContent = '模型載入失敗，請先執行 npm run make:kangding 產生 kangding.glb';
});
