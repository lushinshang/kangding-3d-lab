import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 5173;
const URL = `http://127.0.0.1:${PORT}/kangding.html`;
const SHOTS = {
  assembled: '/workspace/kangding_assembled.png',
  exploded: '/workspace/kangding_exploded.png',
};
const EXPECTED = [
  'Hull', 'MainDeck', 'Superstructure', 'MastsAndRadar', 'Funnel',
  'MainGun', 'MissileSystems', 'HangarAndHelideck', 'CIWS',
];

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
  for (let i = 0; i < data.length; i += 4) {
    luma.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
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

let viteProc = null;
let browser = null;
const errors = [];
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
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  await page.goto(URL, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction(() => window.__kangdingReady === true, undefined, { timeout: 30000 });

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

  const nodes = await page.evaluate(() => window.__kangdingNodes);
  const webgl = await page.evaluate(() => window.__webglInfo);
  const overlaps = findOverlaps(await page.evaluate(() => window.__kangdingBoxes()));
  const diff = assembled.luma.reduce((s, v, i) => s + Math.abs(v - exploded.luma[i]), 0) / assembled.luma.length;

  const missing = EXPECTED.filter((n) => !nodes.includes(n));
  if (missing.length || nodes.length !== EXPECTED.length) failures.push(`節點不符，缺少：${missing.join(', ') || '無'}`);
  if (!webgl?.isWebGL2) failures.push('WebGL2 不可用');
  if (errors.length) failures.push(`console/page 錯誤 ${errors.length} 筆`);
  if (!assembled.stats.ok) failures.push('組合態畫面疑似空白或單色');
  if (!exploded.stats.ok) failures.push('分解態畫面疑似空白或單色');
  if (diff < 1) failures.push('組合態與分解態畫面幾乎相同');
  if (overlaps.length) failures.push(`分解態部件重疊：${overlaps.join(', ')}`);

  console.log(`KANGDING_NODES(${nodes.length}/9):`, JSON.stringify(nodes));
  console.log('WEBGL_INFO:', JSON.stringify(webgl));
  console.log('isWebGL2:', webgl?.isWebGL2);
  console.log('CONSOLE_ERRORS:', errors.length);
  if (errors.length) console.log(errors.join('\n'));
  console.log('PIXEL_STATS_ASSEMBLED:', JSON.stringify(assembled.stats));
  console.log('PIXEL_STATS_EXPLODED:', JSON.stringify(exploded.stats));
  console.log('MEAN_LUMA_DIFF:', diff.toFixed(2));
  console.log('EXPLODED_OVERLAPS:', overlaps.length);
  console.log('SCREENSHOTS_SAVED:', Object.values(SHOTS).join(', '));
} finally {
  if (browser) await browser.close();
  if (viteProc) viteProc.kill();
}

if (failures.length) {
  console.error(`VERIFY_STATUS: FAIL\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('VERIFY_STATUS: PASS');
