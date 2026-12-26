import { checkPositions } from './check_positions.mjs';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const PORT = 5173;
const URL = `http://127.0.0.1:${PORT}/kangding_v2.html`;
const SHOTS = {
  assembled: '/workspace/kangding_v2_assembled.png',
  exploded: '/workspace/kangding_v2_exploded.png',
  stern: '/workspace/kangding_v2_stern.png',
  landscape: '/workspace/kangding_v2_landscape.png',
  focus: '/workspace/kangding_v2_focus.png',
  subexplode: '/workspace/kangding_v2_subexplode.png',
  engines: '/workspace/kangding_v2_engines.png',
  mlu: '/workspace/kangding_v2_mlu.png',
  detail: '/workspace/kangding_v2_detail.png',
  waterline: '/workspace/kangding_v2_waterline.png',
  cutaway: '/workspace/kangding_v2_cutaway.png',
  labels: '/workspace/kangding_v2_labels.png',
  godseye: '/workspace/kangding_v2_godseye.png',
  strait: '/workspace/kangding_v2_strait.png',
  heliFlight: '/workspace/kangding_v2_heli_flight.png',
};
const EXPECTED = [
  'Hull', 'SonarAndUnderhull', 'BowSonarDome', 'DieselEnginesCODAD', 'TowedArraySonar',
  'PropulsionAndRudders', 'MainDeck', 'BridgeAndSuperstructure', 'ForeMastAndRadars',
  'FireControlAndEO', 'EWSysAndSatcom', 'AftMastAndSearchRadar', 'AftMastArtisan', 'Funnel',
  'MainGun76mm', 'AirDefenseLauncher', 'HuaYangVLS', 'AntiShipMissiles', 'Bofors40mmGuns',
  'CIWSPhalanx', 'TorpedoTubes', 'DecoyLaunchers', 'RHIBBoats',
  'HangarAndHelideck', 'HelicopterS70C',
];
const FOCUS = { code: 'CIWSPhalanx', name: 'Mk 15 方陣快砲', offset: [0, 1.45, -0.95] };
const MIN_VISIBILITY = 0.8;
// 可二次拆解的裝備與規格件數；成對裝備以單側計
const GLB_PATH = '/workspace/public/kangding_v2.glb';
const TEARDOWN_DIR = '/workspace/teardown';
const TEARDOWN = {
  MainGun76mm: 7, CIWSPhalanx: 6, AntiShipMissiles: 4, HelicopterS70C: 5, DieselEnginesCODAD: 11,
  PropulsionAndRudders: 6, SonarAndUnderhull: 4, BowSonarDome: 4, TowedArraySonar: 5, ForeMastAndRadars: 3,
  AftMastAndSearchRadar: 4, AftMastArtisan: 4, FireControlAndEO: 5, EWSysAndSatcom: 4, Funnel: 5,
  AirDefenseLauncher: 5, HuaYangVLS: 4, Bofors40mmGuns: 5, TorpedoTubes: 4, DecoyLaunchers: 3, RHIBBoats: 5,
};
const PAIRED = ['AntiShipMissiles', 'EWSysAndSatcom', 'Bofors40mmGuns', 'TorpedoTubes', 'DecoyLaunchers', 'RHIBBoats'];
const MLU_ONLY = ['HuaYangVLS', 'AftMastArtisan'];
const MIN_SUB_MOVE = 0.05;
const positions = checkPositions(GLB_PATH);

async function isServerUp() {
  try {
    return (await fetch(URL)).ok;
  } catch {
    return false;
  }
}

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerUp()) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

// 縮圖取樣 WebGL canvas：亮度平均／標準差／色彩分桶，並回傳亮度陣列供兩圖比較
function sampleCanvas() {
  const off = document.createElement('canvas');
  off.width = 160;
  off.height = 90;
  const ctx = off.getContext('2d');
  ctx.drawImage(document.querySelector('canvas'), 0, 0, off.width, off.height);
  const { data } = ctx.getImageData(0, 0, off.width, off.height);
  const luma = [];
  const buckets = new Set();
  let clippedHigh = 0;
  let clippedLow = 0;
  for (let i = 0; i < data.length; i += 4) {
    const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    luma.push(l);
    if (l >= 250) clippedHigh++;
    if (l <= 5) clippedLow++;
    buckets.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`);
  }
  const mean = luma.reduce((a, b) => a + b, 0) / luma.length;
  const std = Math.sqrt(luma.reduce((a, b) => a + (b - mean) ** 2, 0) / luma.length);
  return {
    luma,
    stats: {
      ok: std > 5 && buckets.size > 10 && mean > 5,
      meanLuma: Number(mean.toFixed(2)),
      stdDevLuma: Number(std.toFixed(2)),
      uniqueBuckets: buckets.size,
      clippedHighPct: Number(((clippedHigh / luma.length) * 100).toFixed(2)),
      clippedLowPct: Number(((clippedLow / luma.length) * 100).toFixed(2)),
    },
  };
}

function findOverlaps(boxes) {
  const hits = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if ([0, 1, 2].every((k) => a.min[k] < b.max[k] && b.min[k] < a.max[k])) {
        hits.push(`${a.node}×${b.node}`);
      }
    }
  }
  return hits;
}

// 指定部件（世界包圍盒水線以上）與額外點的畫面範圍，以及 UI 面板矩形
function measureLayout({ codes, extra }) {
  const pts = [...extra];
  for (const { code, min, max } of window.__kangdingV2Boxes()) {
    if (!codes.includes(code)) continue;
    for (let i = 0; i < 8; i++) {
      pts.push([i & 1 ? max[0] : min[0], Math.max(-0.1, i & 2 ? max[1] : min[1]), i & 4 ? max[2] : min[2]]);
    }
  }
  const px = window.__kangdingV2Project(pts);
  const xs = px.map((p) => p[0]);
  const ys = px.map((p) => p[1]);
  const ship = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const covered = ['title', 'card', 'controls'].filter((id) => {
    const r = document.getElementById(id).getBoundingClientRect();
    return r.left < ship.x1 && r.right > ship.x0 && r.top < ship.y1 && r.bottom > ship.y0;
  });
  const inside = ship.x0 >= 0 && ship.y0 >= 0 && ship.x1 <= window.innerWidth && ship.y1 <= window.innerHeight;
  const rect = Object.fromEntries(Object.entries(ship).map(([k, v]) => [k, Math.round(v)]));
  return { rect, covered, inside, widthRatio: Number(((ship.x1 - ship.x0) / window.innerWidth).toFixed(2)) };
}

// 艦艉尾流邊緣（寬度公式與海面 Shader 的 foamMask 相同）落在控制列內的取樣點數
function wakeUnderControls() {
  const pts = [];
  for (let a = 0; a <= 12; a += 0.25) {
    for (const s of [-1, 0, 1]) pts.push([s * (0.58 + 0.075 * a), -0.075, -5.8 - a]);
  }
  const r = document.getElementById('controls').getBoundingClientRect();
  return window.__kangdingV2Project(pts)
    .filter(([x, y]) => x > r.left && x < r.right && y > r.top && y < r.bottom).length;
}

// 頁面與面板是否超出視窗；控制列按鈕也須完整可見，不需橫向捲動
function measureOverflow() {
  const { innerWidth: w, innerHeight: h } = window;
  const root = document.documentElement;
  const out = [...document.querySelectorAll('.surface, #controls button')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.left < 0 || r.top < 0 || r.right > w + 0.5 || r.bottom > h + 0.5;
  }).map((el) => el.id || el.textContent.trim());
  return { page: root.scrollWidth > w || root.scrollHeight > h, out };
}

/** 直接讀 GLB：每個可拆裝備底下的子零件 mesh 節點（成對裝備含左右兩側）。 */
function readSubNodes() {
  const buf = readFileSync(GLB_PATH);
  const { nodes } = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  const leaves = (n) => (n.children ? n.children.flatMap((i) => leaves(nodes[i])) : [n.name]);
  return Object.fromEntries(Object.keys(TEARDOWN).map((code) => [code, leaves(nodes.find((n) => n.name === code))]));
}

/** 零件名稱標籤的問題：互相重疊、壓到面板、超出畫面。 */
function labelProblems() {
  const tags = window.__kangdingV2SubLabels();
  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const panels = [...document.querySelectorAll('.surface')].filter((el) => el.offsetParent !== null || el.getClientRects().length)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: `#${el.id}`, x0: r.left, y0: r.top, x1: r.right, y1: r.bottom };
    });
  const out = [];
  tags.forEach((a, i) => {
    for (const b of [...tags.slice(i + 1), ...panels]) if (hit(a, b)) out.push(`${a.text}×${b.text}`);
    if (a.x0 < 0 || a.y0 < 0 || a.x1 > window.innerWidth || a.y1 > window.innerHeight) out.push(`${a.text} 超出畫面`);
  });
  return out;
}

/** 逐一拆解 21 項裝備：聚焦後真實點擊「拆解內部」「收合內部」，檢查位移、標籤與歸位。 */
async function runTeardown(page, subNodes, { shots }) {
  const problems = [];
  const counts = {};
  for (const [code, want] of Object.entries(TEARDOWN)) {
    const bad = (msg) => problems.push(`${code}：${msg}`);
    await page.evaluate(([c, v]) => {
      if (window.__kangdingV2State().variant !== v) window.__setVariant(v);
      window.__setFocusExplode(c); // 直接換到下一項，省去全艦材質重新編譯
    }, [code, MLU_ONLY.includes(code) ? 'mlu' : 'legacy']);
    const paired = PAIRED.includes(code);
    const all = subNodes[code];
    const labelled = paired ? all.filter((n) => !n.includes('_Stbd_')) : all;
    const moves = () => page.evaluate((names) => {
      const pos = window.__kangdingV2SubPositions();
      return names.map((n) => (pos[n] ? Math.hypot(...pos[n]) : null));
    }, all);
    const idle = () => page.waitForFunction(() => !window.__kangdingV2State().animating, undefined, { timeout: 20000 });
    if (labelled.length !== want) bad(`GLB 子零件 ${labelled.length} 件，規格 ${want} 件`);

    await page.click('#sub-explode-btn');
    await idle();
    const open = await moves();
    all.forEach((n, i) => { if (!(open[i] >= MIN_SUB_MOVE)) bad(`${n} 沒有離開原位（${open[i]}）`); });
    const shown = await page.evaluate(() => window.__kangdingV2SubLabels());
    const names = shown.map((l) => l.name);
    const missing = labelled.filter((n) => !names.includes(n));
    if (missing.length) bad(`缺少名稱標籤 ${missing.join('、')}`);
    if (shown.some((l) => !/[\u4e00-\u9fff]/.test(l.text))) bad('有標籤不是中文名稱');
    for (const p of await page.evaluate(labelProblems)) bad(`標籤 ${p}`);
    if (shots) await page.screenshot({ path: `${TEARDOWN_DIR}/${code}.jpg`, type: 'jpeg', quality: 82 });
    if (shots && paired) { // 拉遠到兩舷都入鏡，右舷零件也要標名
      const { width, height } = page.viewportSize();
      await page.mouse.move(width * 0.35, height * 0.5);
      await page.mouse.wheel(0, 3360);
      const full = await page.waitForFunction((n) => window.__kangdingV2SubLabels().length === n, all.length, { timeout: 5000 })
        .then(() => true, () => false);
      if (!full) bad('拉遠後右舷零件沒有完整標名');
      for (const p of await page.evaluate(labelProblems)) bad(`拉遠後標籤 ${p}`);
    }

    // 拆解中改用預設視角，零件可能貼近畫面邊緣，標籤仍不得互相遮住
    for (const preset of ['iso', 'side', 'top', 'bow']) {
      await page.evaluate((name) => window.__setCameraPreset(name), preset);
      for (const p of await page.evaluate(labelProblems)) bad(`視角 ${preset} 標籤 ${p}`);
    }

    await page.click('#sub-explode-btn');
    await idle();
    const closed = await moves();
    if (!closed.every((d) => d !== null && d < 1e-3)) bad('收合後沒有歸位');
    if ((await page.evaluate(() => window.__kangdingV2SubLabels())).length) bad('收合後標籤仍在');
    counts[code] = labelled.length;
  }
  await page.evaluate(() => { window.__setFocusExplode(null); window.__setVariant('legacy'); });
  return { problems, counts };
}

/** 兩次包圍盒之間，各單元中心的位移。 */
function displacement(before, after) {
  return new Map(after.map((b, i) => [b.node, [0, 1, 2].map(
    (k) => (b.min[k] + b.max[k] - before[i].min[k] - before[i].max[k]) / 2,
  )]));
}

let viteProc = null;
let browser = null;
const errors = [];
const netErrors = [];
const failures = [];

try {
  if (!(await isServerUp())) {
    console.log('Starting temporary Vite server...');
    viteProc = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
      stdio: 'ignore',
    });
    if (!(await waitForServer())) throw new Error('Vite server failed to start within 15s');
  }

  browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--ignore-gpu-blocklist',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const watch = (p) => {
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    p.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    p.on('requestfailed', (req) => netErrors.push(`requestfailed: ${req.url()} ${req.failure()?.errorText ?? ''}`));
    p.on('response', (res) => {
      if (res.status() >= 400) netErrors.push(`HTTP ${res.status()}: ${res.url()}`);
    });
  };
  watch(page);

  await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__kangdingV2Ready === true, undefined, { timeout: 60000 });
  await page.evaluate(() => window.__setSeaTime(12.5)); // 固定海面時間便於前後截圖比對

  const capture = async (explode, preset, path) => {
    await page.evaluate(([e, p]) => {
      window.__setExplode(e);
      window.__setCameraPreset(p);
    }, [explode, preset]);
    await page.waitForTimeout(300);
    const sample = await page.evaluate(sampleCanvas);
    await page.screenshot({ path });
    return sample;
  };

  const assembled = await capture(0, 'iso', SHOTS.assembled);
  const exploded = await capture(1, 'iso', SHOTS.exploded);
  // 必須在分解態取包圍盒，再切回組合態拍特寫
  const boxes = await page.evaluate(() => window.__kangdingV2Boxes());
  const decoy = await page.evaluate(() => window.__kangdingV2Visibility('DecoyLaunchers_Stbd'));
  const overlaps = findOverlaps(boxes);
  const detail = await capture(0, 'detail', SHOTS.detail);
  const waterline = await capture(0, 'waterline', SHOTS.waterline);
  const stern = await capture(0, 'aviation', SHOTS.stern);
  const sternLayout = await page.evaluate(measureLayout, {
    codes: ['ForeMastAndRadars', 'AftMastAndSearchRadar', 'HangarAndHelideck', 'HelicopterS70C', 'Bofors40mmGuns'],
    extra: [[0.8, -0.1, -6], [-0.8, -0.1, -6]], // 艦艉船殼水線
  });
  const wakeCovered = await page.evaluate(wakeUnderControls);
  // 手機橫屏
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => document.querySelector('canvas').clientWidth === 844);
  const landscape = await capture(0, 'iso', SHOTS.landscape);
  const landscapeLayout = await page.evaluate(measureLayout, { codes: EXPECTED, extra: [] });

  // ---- 真實滑鼠互動（1280×720）
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForFunction(() => document.querySelector('canvas').clientWidth === 1280);
  await page.evaluate(() => { window.__setExplode(0); window.__setCameraPreset('iso'); });
  const checks = {};
  const check = (label, ok) => {
    checks[label] = Boolean(ok);
    if (!ok) failures.push(`互動檢查未通過：${label}`);
  };
  const state = () => page.evaluate(() => window.__kangdingV2State());
  const settled = async () => {
    await page.waitForFunction(() => !window.__kangdingV2State().animating, undefined, { timeout: 20000 });
    return state();
  };
  const boxesNow = () => page.evaluate(() => window.__kangdingV2Boxes());
  const text = (sel) => page.locator(sel).textContent();
  const maxMove = (before, after, skip) => Math.max(...[...displacement(before, after)]
    .filter(([node]) => node !== skip).map(([, d]) => Math.hypot(...d)));
  const allOpaque = (s) => Object.values(s.opacity).every((o) => o === 1);
  const clickPart = async (node) => {
    const { pixel } = await page.evaluate((n) => window.__kangdingV2Visibility(n), node);
    if (!pixel) throw new Error(`畫面上點不到 ${node}`);
    await page.mouse.click(...pixel);
  };
  // 以游標樣式找出沒有任何部件的畫面位置再點擊
  const clickBlank = async () => {
    for (const [x, y] of [[60, 200], [60, 400], [60, 560], [900, 560], [900, 200], [500, 140]]) {
      await page.mouse.move(x, y);
      if (await page.evaluate(() => document.querySelector('canvas').style.cursor) === 'grab') {
        await page.mouse.click(x, y);
        return;
      }
    }
    throw new Error('找不到空白背景');
  };

  const home = await boxesNow();
  await page.click('#toggle');
  let s = await settled();
  check('全體分解', s.explode === 1 && (await text('#toggle')) === '復原組合' && (await text('#explode-value')) === '100%');
  await page.click('#toggle');
  s = await settled();
  check('復原組合', s.explode === 0 && (await text('#toggle')) === '全體分解' && maxMove(home, await boxesNow()) < 1e-6);

  const pressed = (cat) => page.getAttribute(`[data-category="${cat}"]`, 'aria-pressed');
  await page.click('[data-category="weapons"]');
  check('篩選武器系統', (await pressed('weapons')) === 'true' && (await pressed('all')) === 'false');
  await page.click('[data-category="all"]');
  check('篩選全部', (await pressed('all')) === 'true' && (await pressed('weapons')) === 'false');

  // 切換至「戰系性能提升」構型並截圖＋檢查零重疊
  await page.click('[data-variant="mlu"]');
  await page.waitForTimeout(250);
  let mluState = await state();
  check('切換戰系性能提升構型', mluState.variant === 'mlu'
    && (await page.getAttribute('[data-variant="mlu"]', 'aria-pressed')) === 'true');
  await page.evaluate(() => { window.__setExplode(0); window.__setCameraPreset('iso'); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS.mlu });
  await page.evaluate(() => window.__setExplode(1));
  const mluBoxes = await page.evaluate(() => window.__kangdingV2Boxes());
  const mluOverlaps = findOverlaps(mluBoxes);
  check('MLU 構型分解零重疊', mluOverlaps.length === 0);
  await page.click('[data-variant="legacy"]');
  await page.evaluate(() => { window.__setExplode(0); window.__setCameraPreset('iso'); });
  await page.waitForTimeout(200);
  check('切回原裝構型', (await state()).variant === 'legacy');

  // 剖面切片：縱剖切開船殼露出 CODAD 柴油主機群
  await page.click('[data-cutaway="long"]');
  await page.waitForTimeout(200);
  let cut = await page.evaluate(() => window.__kangdingV2Cutaway());
  check('開啟縱剖面切片', cut.mode === 'long' && (await page.isVisible('#cutaway-row')));
  await page.evaluate(() => { window.__setCutaway('long', 0.0); window.__setCameraPreset('iso'); });
  await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS.cutaway });
  await page.click('[data-cutaway="cross"]');
  await page.waitForTimeout(150);
  check('切換橫剖面切片', (await page.evaluate(() => window.__kangdingV2Cutaway())).mode === 'cross');
  await page.click('[data-cutaway="off"]');
  await page.waitForTimeout(150);
  check('關閉剖面切片', (await page.evaluate(() => window.__kangdingV2Cutaway())).mode === 'off'
    && !(await page.isVisible('#cutaway-row')));

  // 3D 浮動標註：開啟、構型同步、點擊標籤選取裝備、關閉
  await page.click('#labels-toggle');
  await page.waitForTimeout(200);
  let lbl = await page.evaluate(() => window.__kangdingV2Labels());
  check('開啟 3D 浮動標註', lbl.enabled && lbl.visibleCodes.includes('AirDefenseLauncher') && !lbl.visibleCodes.includes('HuaYangVLS'));
  await page.screenshot({ path: SHOTS.labels });
  await page.click('[data-variant="mlu"]');
  await page.waitForTimeout(150);
  lbl = await page.evaluate(() => window.__kangdingV2Labels());
  check('MLU 標籤同步', lbl.visibleCodes.includes('HuaYangVLS') && lbl.visibleCodes.includes('AftMastArtisan') && !lbl.visibleCodes.includes('AirDefenseLauncher'));
  await page.click('[data-label-code="HuaYangVLS"]');
  await page.waitForTimeout(150);
  check('點擊 3D 標籤選取裝備', (await text('#card-name')).includes('華陽'));
  await page.click('[data-variant="legacy"]');
  await page.click('#labels-toggle');
  await page.waitForTimeout(150);
  check('關閉 3D 浮動標註', !(await page.evaluate(() => window.__kangdingV2Labels())).enabled);

  // 航行搖晃開關
  await page.click('#motion-toggle');
  await page.waitForTimeout(250);
  check('開啟航行搖晃', (await page.evaluate(() => window.__kangdingV2Motion())).enabled
    && (await page.getAttribute('#motion-toggle', 'aria-pressed')) === 'true');
  await page.click('#motion-toggle');
  await page.waitForTimeout(150);
  check('關閉航行搖晃歸正', !(await page.evaluate(() => window.__kangdingV2Motion())).enabled
    && (await page.evaluate(() => window.__kangdingV2Motion())).roll === 0);

  // 台灣海峽 × God's Eye 動態航行模式
  await page.click('#strait-toggle');
  await page.waitForTimeout(200);
  let strait = await page.evaluate(() => window.__kangdingV2Strait());
  check('開啟海峽航行模式', strait.enabled && strait.groupVisible && strait.hudVisible);
  await page.evaluate(() => { window.__setStraitMode(true, 2.8); window.__setCameraPreset('iso'); });
  await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS.strait });
  await page.evaluate(() => { window.__setStraitMode(true, 2.8); window.__setCameraPreset('godseye'); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS.godseye });
  await page.click('#toggle');
  await settled();
  check('全體分解退出海峽航行', !(await page.evaluate(() => window.__kangdingV2Strait())).enabled);
  await page.click('#toggle');
  await settled();
  await page.evaluate(() => window.__setCameraPreset('iso'));

  // 全套動畫：裝備動畫（雙雷達／螺旋槳／旋翼／艦砲）、直升機起飛盤旋、自動巡禮
  let anim = await page.evaluate(() => window.__kangdingV2Anim());
  check('5 個旋轉樞紐子節點齊全', Object.values(anim.pivotsFound).every(Boolean));
  await page.evaluate(() => window.__setEquipAnim(true, 1.2));
  anim = await page.evaluate(() => window.__kangdingV2Anim());
  check('裝備動畫轉動生效', anim.equipAnimOn && Math.abs(anim.foreDishRotY) > 0.5 && Math.abs(anim.propPortRotZ) > 1.0);
  await page.evaluate(() => { window.__setHeliFlight(true, 5.2); window.__setCameraPreset('aviation'); });
  await page.waitForTimeout(250);
  anim = await page.evaluate(() => window.__kangdingV2Anim());
  check('直升機起飛離艦', anim.heliFlightOn && anim.heliLiftY > 1.0);
  await page.screenshot({ path: SHOTS.heliFlight });
  await page.click('#tour-toggle');
  check('開啟自動巡禮', (await page.evaluate(() => window.__kangdingV2Anim())).tourOn);
  await page.click('#tour-toggle');
  check('關閉自動巡禮', !(await page.evaluate(() => window.__kangdingV2Anim())).tourOn);
  await page.click('#toggle');
  await settled();
  anim = await page.evaluate(() => window.__kangdingV2Anim());
  check('全體分解自動暫停動畫', !anim.equipAnimOn && !anim.heliFlightOn);
  await page.click('#toggle');
  await settled();
  await page.evaluate(() => window.__setCameraPreset('iso'));

  await clickPart(FOCUS.code);
  check('點選裝備', (await text('#card-name')) === FOCUS.name && (await text('#focus-explode-btn')) === '單獨展開'
    && (await state()).focusedSystem === null);
  await page.click('#focus-explode-btn');
  s = await settled();
  const focusBoxes = await boxesNow();
  const focusMove = displacement(home, focusBoxes);
  const othersMove = maxMove(home, focusBoxes, FOCUS.code);
  check('單獨展開按鈕', s.focusedSystem === FOCUS.code && s.explode === 0 && (await text('#card-name')) === FOCUS.name
    && (await text('#focus-explode-btn')) === '收回');
  check('聚焦部件到位', focusMove.get(FOCUS.code).every((v, k) => Math.abs(v - FOCUS.offset[k]) < 1e-3));
  check('其餘部件不動', othersMove < 1e-6);
  check('其餘部件淡化', Object.entries(s.opacity).every(([c, o]) => (c === FOCUS.code ? o === 1 : o < 0.5)));
  check('只顯示聚焦引導線', s.guides.join() === FOCUS.code);
  await page.waitForTimeout(300);
  const focus = await page.evaluate(sampleCanvas);
  const focusLayout = await page.evaluate(measureLayout, { codes: [FOCUS.code], extra: [] });
  await page.screenshot({ path: SHOTS.focus });

  // 此時 CIWSPhalanx 處於「單獨展開」狀態，直接真實點擊「拆解內部」測試二次內部拆解
  await page.click('#sub-explode-btn');
  await settled();
  const subPos = await page.evaluate(() => window.__kangdingV2SubPositions());
  check('二次拆解內部按鈕', (await text('#sub-explode-btn')) === '收合內部'
    && subPos.CIWSPhalanx_Radome[1] > 0.5 && subPos.CIWSPhalanx_Gun[2] < -0.4);
  await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS.subexplode });
  await page.click('#sub-explode-btn');
  await settled();
  const subClosed = await page.evaluate(() => window.__kangdingV2SubPositions());
  check('收合內部歸位', (await text('#sub-explode-btn')) === '拆解內部'
    && Math.abs(subClosed.CIWSPhalanx_Radome[1]) < 1e-3);

  await page.click('#focus-explode-btn');
  s = await settled();
  check('收回', s.focusedSystem === null && allOpaque(s) && s.guides.length === 0
    && (await text('#focus-explode-btn')) === '單獨展開' && maxMove(home, await boxesNow()) < 1e-6);

  // 單獨展開 CODAD 柴油主機群並截圖
  await page.evaluate(() => window.__setFocusExplode('DieselEnginesCODAD'));
  await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS.engines });
  await page.evaluate(() => window.__setFocusExplode(null));
  await settled();
  // 恢復選取狀態後再測試「點空白收回」
  await clickPart(FOCUS.code);
  await page.click('#focus-explode-btn');
  await settled();

  await page.click('#focus-explode-btn');
  await settled();
  await clickBlank();
  s = await settled();
  check('點空白收回', s.focusedSystem === null && allOpaque(s) && maxMove(home, await boxesNow()) < 1e-6
    && !(await page.isVisible('#focus-explode-btn')));

  // 成對裝備：左右兩側一併展開
  await page.evaluate(() => window.__setFocusExplode('TorpedoTubes'));
  const pair = displacement(home, await boxesNow());
  check('成對裝備同時展開', Math.abs(pair.get('TorpedoTubes_Port')[0] - 0.8) < 1e-3
    && Math.abs(pair.get('TorpedoTubes_Stbd')[0] + 0.8) < 1e-3);
  const slider = await page.locator('#explode').boundingBox();
  await page.mouse.click(slider.x + slider.width / 2, slider.y + slider.height / 2);
  s = await settled();
  check('滑桿退出聚焦', s.focusedSystem === null && allOpaque(s) && Math.abs(s.explode - 0.5) < 0.03);
  await page.evaluate(() => { window.__setExplode(0); window.__setFocusExplode('CIWSPhalanx'); });
  await page.click('#toggle');
  s = await settled();
  check('全體分解退出聚焦', s.focusedSystem === null && allOpaque(s) && s.explode === 1);

  // ---- 手機直屏：一般狀態與最擁擠的「說明卡展開＋聚焦」狀態
  await page.evaluate(() => window.__setCategory('all'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector('canvas').clientWidth === 390);
  const portrait = {};
  for (const mode of ['assembled', 'exploded', 'focus']) {
    await page.evaluate(([m, code]) => {
      window.__setExplode(m === 'exploded' ? 1 : 0);
      window.__setCameraPreset('iso');
      if (m === 'focus') window.__setFocusExplode(code);
    }, [mode, FOCUS.code]);
    await page.waitForTimeout(300);
    portrait[mode] = {
      ...await page.evaluate(measureLayout, { codes: mode === 'focus' ? [FOCUS.code] : EXPECTED, extra: [] }),
      overflow: await page.evaluate(measureOverflow),
    };
  }

  // ---- 21 項裝備逐一拆解：桌面（存圖）與手機直屏；減少動態模式讓補間立即完成，按鈕仍為真實點擊
  mkdirSync(TEARDOWN_DIR, { recursive: true });
  const subNodes = readSubNodes();
  const viewports = { desktop: { width: 1280, height: 720 }, portrait: { width: 390, height: 844 } };
  const teardown = Object.fromEntries(await Promise.all(Object.entries(viewports).map(async ([mode, viewport]) => {
    const p = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    watch(p);
    await p.goto(URL, { waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__kangdingV2Ready === true, undefined, { timeout: 60000 });
    const result = await runTeardown(p, subNodes, { shots: mode === 'desktop' });
    await p.close();
    return [mode, result];
  })));
  const passed = ({ problems, counts }) => !problems.length && Object.keys(counts).length === Object.keys(TEARDOWN).length;
  check('21 項裝備逐一拆解與收合', passed(teardown.desktop));
  check('手機直屏逐一拆解標籤不重疊', passed(teardown.portrait));
  for (const [mode, { problems }] of Object.entries(teardown)) failures.push(...problems.map((m) => `拆解（${mode}）${m}`));

  // 拆解過後動畫樞紐仍能轉動，關閉後歸正
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => {
    window.__setExplode(0);
    for (const c of ['ForeMastAndRadars', 'AftMastAndSearchRadar', 'PropulsionAndRudders', 'HelicopterS70C']) {
      window.__setFocusExplode(c);
      window.__setSubExplode(true);
    }
    window.__setFocusExplode(null);
    window.__setEquipAnim(true, 1.2);
  });
  const spin = (await page.evaluate(() => window.__kangdingV2Anim())).spin;
  await page.evaluate(() => window.__setEquipAnim(false));
  const rest = (await page.evaluate(() => window.__kangdingV2Anim())).spin;
  check('拆解後 7 個樞紐仍可轉動並歸正', Object.keys(spin).length === 7
    && Object.values(spin).every((r) => Math.abs(r) > 0.5) && Object.values(rest).every((r) => Math.abs(r) < 1e-6));

  const nodes = await page.evaluate(() => window.__kangdingV2Nodes);
  const surfaceInfo = await page.evaluate(() => window.__kangdingV2SurfaceInfo());
  const perfInfo = await page.evaluate(() => window.__kangdingV2Perf());
  const webgl = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return {
      ...window.__webglInfo,
      unmaskedRenderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
      unmaskedVendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null,
    };
  });
  const diff = assembled.luma.reduce((s, v, i) => s + Math.abs(v - exploded.luma[i]), 0) / assembled.luma.length;

  const missing = EXPECTED.filter((n) => !nodes.includes(n));
  if (missing.length || nodes.length !== EXPECTED.length) failures.push(`節點不符，缺少：${missing.join(', ') || '無'}`);
  if (!webgl?.isWebGL2) failures.push('WebGL2 不可用');
  if (errors.length) failures.push(`console/page 錯誤 ${errors.length} 筆`);
  if (netErrors.length) failures.push(`網路請求錯誤 ${netErrors.length} 筆`);
  if (!assembled.stats.ok) failures.push('組合態畫面疑似空白或單色');
  if (!exploded.stats.ok) failures.push('分解態畫面疑似空白或單色');
  if (!detail.stats.ok) failures.push('細節特寫畫面疑似空白或單色');
  if (!waterline.stats.ok) failures.push('水線特寫畫面疑似空白或單色');
  if (assembled.stats.clippedHighPct > 15) failures.push(`組合態過曝比例過高：${assembled.stats.clippedHighPct}%`);
  if (assembled.stats.clippedLowPct > 15) failures.push(`組合態死黑比例過高：${assembled.stats.clippedLowPct}%`);
  if (!surfaceInfo.envIsCustom) failures.push('未啟用戶外 PMREM 環境貼圖');
  if (!surfaceInfo.hullHasRestPos) failures.push('Hull 缺少 aRestPos 靜態座標屬性');
  if (surfaceInfo.normalMapCount === 0) failures.push('未產生 normalMap');
  if (surfaceInfo.bumpMapCount > 0) failures.push(`仍有殘留 bumpMap：${surfaceInfo.bumpMapCount}`);
  if (surfaceInfo.flippedNormalCount > 0) failures.push(`仍有翻轉 normalScale.y：${surfaceInfo.flippedNormalCount}`);
  if (surfaceInfo.customEnvCount === 0) failures.push('Glass/Bronze 未明確指定 envMap');
  if (surfaceInfo.shaderInjectStats.hullWet === 0) failures.push('Hull 未注入水線濕潤／鹽漬 shader');
  if (surfaceInfo.shaderInjectStats.deckMark === 0) failures.push('飛行甲板標線未注入顆粒遮罩 shader');
  if (!perfInfo.bvhEnabled) failures.push('three-mesh-bvh 未啟用');
  if (!stern.stats.ok) failures.push('航空特寫畫面疑似空白或單色');
  if (!landscape.stats.ok) failures.push('手機橫屏畫面疑似空白或單色');
  if (!focus.stats.ok) failures.push('單獨展開畫面疑似空白或單色');
  if (!(decoy.mesh >= MIN_VISIBILITY)) failures.push(`右舷 DAGAIE 可見率不足：${decoy.mesh.toFixed(2)}`);
  for (const [mode, { overflow }] of Object.entries(portrait)) {
    if (overflow.page || overflow.out.length) failures.push(`手機直屏（${mode}）版面溢出：${overflow.out.join(', ') || '頁面可捲動'}`);
  }
  if (portrait.assembled.widthRatio < 0.5) failures.push(`手機直屏艦體過小：寬度佔比 ${portrait.assembled.widthRatio}`);
  for (const [label, { covered, inside }] of [
    ['航空特寫', sternLayout], ['手機橫屏', landscapeLayout], ['單獨展開', focusLayout],
    ...Object.entries(portrait).map(([mode, l]) => [`手機直屏（${mode}）`, l]),
  ]) {
    if (covered.length) failures.push(`${label} UI 遮住艦體：${covered.join(', ')}`);
    if (!inside) failures.push(`${label}艦體超出畫面`);
  }
  if (wakeCovered) failures.push(`航空特寫控制列壓到尾流：${wakeCovered} 個取樣點`);
  if (landscapeLayout.widthRatio < 0.5) failures.push(`手機橫屏艦體過小：寬度佔比 ${landscapeLayout.widthRatio}`);
  if (diff < 1) failures.push('組合態與分解態畫面幾乎相同');
  for (const { item, ok, why } of positions) if (!ok) failures.push(`裝備位置不符（${item}）：${why}`);
  if (overlaps.length) failures.push(`分解態部件重疊：${overlaps.join(', ')}`);

  console.log(`KANGDING_V2_NODES(${nodes.length}/${EXPECTED.length}):`, JSON.stringify(nodes));
  console.log('WEBGL_INFO:', JSON.stringify(webgl));
  console.log('isWebGL2:', webgl?.isWebGL2);
  console.log('CONSOLE_ERRORS:', errors.length);
  if (errors.length) console.log(errors.join('\n'));
  console.log('UNMASKED_RENDERER:', webgl?.unmaskedRenderer ?? '不可用');
  console.log('UNMASKED_VENDOR:', webgl?.unmaskedVendor ?? '不可用');
  console.log('NETWORK_ERRORS:', netErrors.length);
  if (netErrors.length) console.log(netErrors.join('\n'));
  console.log('PIXEL_STATS_ASSEMBLED:', JSON.stringify(assembled.stats));
  console.log('PIXEL_STATS_EXPLODED:', JSON.stringify(exploded.stats));
  console.log('PIXEL_STATS_DETAIL:', JSON.stringify(detail.stats));
  console.log('PIXEL_STATS_WATERLINE:', JSON.stringify(waterline.stats));
  console.log('SURFACE_INFO:', JSON.stringify(surfaceInfo));
  console.log('PERF_INFO:', JSON.stringify(perfInfo));
  console.log('PIXEL_STATS_STERN:', JSON.stringify(stern.stats));
  console.log('PIXEL_STATS_LANDSCAPE:', JSON.stringify(landscape.stats));
  console.log('LAYOUT_STERN:', JSON.stringify(sternLayout));
  console.log('STERN_WAKE_UNDER_CONTROLS:', wakeCovered);
  console.log('LAYOUT_LANDSCAPE:', JSON.stringify(landscapeLayout));
  console.log('PIXEL_STATS_FOCUS:', JSON.stringify(focus.stats));
  console.log('LAYOUT_FOCUS:', JSON.stringify(focusLayout));
  console.log(`INTERACTIONS(${Object.values(checks).filter(Boolean).length}/${Object.keys(checks).length}):`, JSON.stringify(checks));
  console.log(`TEARDOWN(${Object.keys(teardown.desktop.counts).length}/${Object.keys(TEARDOWN).length}):`, JSON.stringify(teardown.desktop.counts));
  console.log('TEARDOWN_PROBLEMS:', JSON.stringify({ desktop: teardown.desktop.problems.length, portrait: teardown.portrait.problems.length }));
  console.log('FOCUS_DISPLACEMENT:', JSON.stringify({
    [FOCUS.code]: focusMove.get(FOCUS.code).map((v) => Number(v.toFixed(3))),
    MainGun76mm: focusMove.get('MainGun76mm'),
    othersMax: othersMove,
  }));
  console.log(`DECOY_STBD_VISIBILITY_MESH(>=${MIN_VISIBILITY}):`, decoy.mesh.toFixed(2), `(${decoy.samples} samples)`);
  console.log('DECOY_STBD_VISIBILITY_AABB(僅供參考，鏤空前桅視為實心):', decoy.aabb.toFixed(2));
  for (const [mode, l] of Object.entries(portrait)) console.log(`LAYOUT_PORTRAIT_${mode.toUpperCase()}:`, JSON.stringify(l));
  console.log('MEAN_LUMA_DIFF:', diff.toFixed(2));
  console.log(`POSITIONS(${positions.filter((p) => p.ok).length}/${positions.length}):`, positions.map((p) => p.item).join('、'));
  console.log('EXPLODED_UNITS:', boxes.length);
  console.log('EXPLODED_OVERLAPS:', overlaps.length);
  console.log('SCREENSHOTS_SAVED:', Object.values(SHOTS).join(', '), `${TEARDOWN_DIR}/*.jpg`);
} finally {
  if (browser) await browser.close();
  if (viteProc) viteProc.kill();
}

if (failures.length) {
  console.error(`VERIFY_STATUS: FAIL\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('VERIFY_STATUS: PASS');
