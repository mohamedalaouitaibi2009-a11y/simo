// Removes the white background from assets/burger-isolated-src.jpg (flood-fill from edges)
// and saves a transparent PNG: assets/burger-cutout.png
// Usage: node chouaa-site/tools/cutout-burger.js
const path = require('path');
const fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', 'work', 'render', 'node_modules', 'puppeteer-core'));

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SITE = path.join(__dirname, '..');
const SRC = path.join(SITE, 'assets', 'burger-isolated-src.jpg');
const OUT = path.join(SITE, 'assets', 'burger-cutout.png');
const toUrl = (p) => 'file:///' + p.replace(/\\/g, '/');

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--allow-file-access-from-files', '--hide-scrollbars'] });
  const page = await browser.newPage();
  const b64 = fs.readFileSync(SRC).toString('base64');
  const dataUrl = await page.setContent(`<!DOCTYPE html><html><body><canvas id="c"></canvas><img id="i" src="data:image/jpeg;base64,${b64}"></body></html>`)
    .then(() => page.evaluate(() => new Promise((res) => {
      const img = document.getElementById('i');
      img.decode().then(res, () => setTimeout(res, 400));
    })));
  const result = await page.evaluate(() => {
    const img = document.getElementById('i');
    const W = img.naturalWidth, H = img.naturalHeight;
    const canvas = document.getElementById('c');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, W, H);
    const px = d.data;
    const nearWhite = (i) => {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      return r > 228 && g > 228 && b > 228;
    };
    // BFS flood fill from all border pixels
    const stack = [];
    const seen = new Uint8Array(W * H);
    const push = (x, y) => {
      const idx = y * W + x;
      if (seen[idx]) return;
      seen[idx] = 1;
      if (nearWhite(idx * 4)) stack.push(idx); // only travel through near-white
    };
    for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
    for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
    while (stack.length) {
      const idx = stack.pop();
      const x = idx % W, y = (idx / W) | 0;
      if (x > 0) push(x - 1, y);
      if (x < W - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < H - 1) push(x, y + 1);
    }
    // apply: near-white connected-to-border pixels become transparent, with a soft edge
    for (let idx = 0; idx < W * H; idx++) {
      if (seen[idx]) {
        const o = idx * 4;
        const r = px[o], g = px[o + 1], b = px[o + 2];
        const bright = (r + g + b) / 3;
        // feather: brighter -> more transparent
        const a = Math.max(0, Math.min(255, Math.round((250 - bright) * 9)));
        px[o + 3] = Math.min(px[o + 3], a);
      }
    }
    ctx.putImageData(d, 0, 0);
    return canvas.toDataURL('image/png');
  });
  fs.writeFileSync(OUT, Buffer.from(result.split(',')[1], 'base64'));
  await browser.close();
  console.log('cutout saved:', fs.statSync(OUT).size, 'bytes');
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
