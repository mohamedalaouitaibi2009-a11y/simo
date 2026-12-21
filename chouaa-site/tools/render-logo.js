// Renders assets/logo-ar.html to transparent PNGs (+ a standalone SVG) using local Chrome + puppeteer-core.
// Usage: node chouaa-site/tools/render-logo.js
const path = require('path');
const fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', 'work', 'render', 'node_modules', 'puppeteer-core'));

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SITE = path.join(__dirname, '..');
const SRC = path.join(SITE, 'assets', 'logo-ar.html');
const OUT = path.join(SITE, 'assets');
const toUrl = (p) => 'file:///' + p.replace(/\\/g, '/');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars', '--font-render-hinting=none', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('PAGEERROR:', e.message));
  await page.setViewport({ width: 1024, height: 1024, deviceScaleFactor: 1 });
  await page.goto(toUrl(SRC), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const svgMarkup = await page.evaluate(() => document.querySelector('#wrap svg').outerHTML);

  const fontsCss = fs.readFileSync(path.join(SITE, 'fonts.css'), 'utf8');
  const shell = (bg) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${toUrl(path.join(SITE, 'fonts.css'))}">
<style>html,body{margin:0;padding:0;background:${bg};}svg{display:block;width:1024px;height:1024px;}</style>
</head><body>${svgMarkup}</body></html>`;

  // --- transparent render
  await page.setContent(shell('transparent'));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
  const fontOk = await page.evaluate(() => ({
    cairo: document.fonts.check('900 100px Cairo', 'شواء'),
    tajawal: document.fonts.check('800 40px Tajawal', 'الطعم'),
    loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight),
  }));
  console.log('fonts:', JSON.stringify(fontOk));

  await page.screenshot({ path: path.join(OUT, 'logo-ar.png'), omitBackground: true, type: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024 } });

  // --- preview render on cream
  await page.setContent(shell('#fff4e0'));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((r) => setTimeout(r, 250)));
  await page.screenshot({ path: path.join(OUT, 'logo-ar-preview.png'), type: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024 } });

  // --- standalone SVG (with embedded @font-face so it renders right when opened locally)
  const embedded = fontsCss.replace(/url\('fonts\//g, "url('../fonts/").replace(/\n/g, '');
  const svgOut = svgMarkup.replace('>', `>\n<style>${embedded}</style>\n`).replace('<defs>', '<defs>');
  // insert style as first child of svg
  const svgFile = svgMarkup.replace(/(<svg[^>]*>)/, `$1\n<style>${embedded}</style>`);
  fs.writeFileSync(path.join(OUT, 'logo-ar.svg'), '<?xml version="1.0" encoding="UTF-8"?>\n' + svgFile, 'utf8');

  await browser.close();

  // --- smaller sizes downscaled from the transparent PNG inside a clean page
  const browser2 = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars'] });
  const p2 = await browser2.newPage();
  const pngB64 = fs.readFileSync(path.join(OUT, 'logo-ar.png')).toString('base64');
  for (const size of [512, 180, 64]) {
    await p2.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await p2.setContent(`<html><body style="margin:0;background:transparent"><img src="data:image/png;base64,${pngB64}" style="width:${size}px;height:${size}px;display:block"></body></html>`);
    await p2.evaluate(() => { const i = document.querySelector('img'); return i.decode ? i.decode() : Promise.resolve(); });
    const name = size === 180 ? 'apple-touch-icon.png' : size === 64 ? 'favicon.png' : 'logo-ar-512.png';
    await p2.screenshot({ path: path.join(OUT, name), omitBackground: true, type: 'png', clip: { x: 0, y: 0, width: size, height: size } });
  }
  await browser2.close();
  console.log('logo rendered:', fs.readdirSync(OUT).filter((f) => /\.(png|svg)$/.test(f)).join(', '));
})().catch((e) => { console.error('RENDER FAILED:', e.message); process.exit(1); });
