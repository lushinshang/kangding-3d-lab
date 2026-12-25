import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 5173;
const URL = `http://127.0.0.1:${PORT}/`;
const OUT_PATH = '/workspace/verify_screenshot.png';

async function isServerUp() {
  try {
    const res = await fetch(URL);
    return res.ok;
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

let viteProc = null;
const alreadyRunning = await isServerUp();

if (!alreadyRunning) {
  console.log('Starting temporary Vite server...');
  viteProc = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    stdio: 'ignore',
    detached: false,
  });
  const ok = await waitForServer();
  if (!ok) {
    if (viteProc) viteProc.kill();
    throw new Error('Vite server failed to start within 15s');
  }
}

const errors = [];
let browser;

try {
  browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });

  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForFunction(() => window.__sceneReady === true, { timeout: 20000 });
  await page.waitForTimeout(800);

  const webglInfo = await page.evaluate(() => window.__webglInfo || null);

  // Sample canvas pixels to verify image is not pure black or a single flat color
  const pixelStats = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return { ok: false, reason: 'No canvas element found' };
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 100;
    const ctx = off.getContext('2d');
    ctx.drawImage(canvas, 0, 0, off.width, off.height);
    const data = ctx.getImageData(0, 0, off.width, off.height).data;

    let sum = 0;
    let sumSq = 0;
    const colorSet = new Set();
    const totalPixels = off.width * off.height;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sum += luma;
      sumSq += luma * luma;
      colorSet.add(`${r >> 4},${g >> 4},${b >> 4}`);
    }
    const mean = sum / totalPixels;
    const variance = Math.max(0, sumSq / totalPixels - mean * mean);
    const stdDev = Math.sqrt(variance);
    return {
      ok: stdDev > 5 && colorSet.size > 10 && mean > 5,
      meanLuma: Number(mean.toFixed(2)),
      stdDevLuma: Number(stdDev.toFixed(2)),
      uniqueBuckets: colorSet.size,
    };
  });

  await page.screenshot({ path: OUT_PATH, fullPage: false });

  console.log('WEBGL_INFO:', JSON.stringify(webglInfo));
  console.log('PIXEL_STATS:', JSON.stringify(pixelStats));
  console.log('CONSOLE_ERRORS:', errors.length);
  if (errors.length > 0) console.log(errors.join('\n'));
  console.log('SCREENSHOT_SAVED:', OUT_PATH);

  if (!webglInfo?.isWebGL2) {
    throw new Error('WebGL2 is NOT available!');
  }
  if (errors.length > 0) {
    throw new Error(`Console/page errors detected: ${errors.length}`);
  }
  if (!pixelStats.ok) {
    throw new Error(`Rendered image looks blank or monochrome: ${JSON.stringify(pixelStats)}`);
  }
  console.log('VERIFY_STATUS: PASS');
} finally {
  if (browser) await browser.close();
  if (viteProc) viteProc.kill();
}
