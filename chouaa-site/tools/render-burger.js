// Renders assets/burger.html (closed burger) to transparent PNGs + a dark preview.
// Usage: node chouaa-site/tools/render-burger.js
const path = require('path');
const fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', 'work', 'render', 'node_modules', 'puppeteer-core'));

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SITE = path.join(__dirname, '..');
const SRC = path.join(SITE, 'assets', 'burger.html');
const OUT = path.join(SITE, 'assets');
const toUrl = (p) => 'file:///' + p.replace(/\\/g, '/');
const W = 1000, H = 1100;

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars', '--font-render-hinting=none', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('PAGEERROR:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await page.goto(toUrl(SRC), { waitUntil: 'load' });
  const svgMarkup = await page.evaluate(() => document.querySelector('svg').outerHTML);

  const shell = (bg) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:${bg};}svg{display:block;width:${W}px;height:${H}px;}</style>
</head><body>${svgMarkup}</body></html>`;

  await page.setContent(shell('transparent'));
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(OUT, 'burger-closed.png'), omitBackground: true, type: 'png', clip: { x: 0, y: 0, width: W, height: H } });

  await page.setContent(shell('#0b0b0b'));
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: path.join(OUT, 'burger-closed-preview.png'), type: 'png', clip: { x: 0, y: 0, width: W, height: H } });

  await browser.close();

  // 600px-wide web version
  const browser2 = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars'] });
  const p2 = await browser2.newPage();
  const b64 = fs.readFileSync(path.join(OUT, 'burger-closed.png')).toString('base64');
  await p2.setViewport({ width: 600, height: 660, deviceScaleFactor: 1 });
  await p2.setContent(`<html><body style="margin:0;background:transparent"><img src="data:image/png;base64,${b64}" style="width:600px;height:660px;display:block"></body></html>`);
  await p2.evaluate(() => { const i = document.querySelector('img'); return i.decode ? i.decode() : Promise.resolve(); });
  await p2.screenshot({ path: path.join(OUT, 'burger-closed-600.png'), omitBackground: true, type: 'png', clip: { x: 0, y: 0, width: 600, height: 660 } });
  await browser2.close();

  console.log('burger rendered:', fs.statSync(path.join(OUT, 'burger-closed.png')).size, 'bytes;', fs.statSync(path.join(OUT, 'burger-closed-600.png')).size, 'bytes (600)');
})().catch((e) => { console.error('RENDER FAILED:', e.message); process.exit(1); });
