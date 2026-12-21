// Full-page screenshots of the site (desktop + mobile) for visual QA.
// Usage: node chouaa-site/tools/screenshot-site.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', 'work', 'render', 'node_modules', 'puppeteer-core'));

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SITE = path.join(__dirname, '..');
const OUT = path.join(SITE, 'tools', 'shots');
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars', '--font-render-hinting=none'],
  });

  const shoot = async (name, width, height, opts = {}) => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('requestfailed', (r) => errors.push('REQFAILED: ' + r.url().split('/').pop()));
    await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: !!opts.mobile, hasTouch: !!opts.mobile });
    await page.goto('file:///' + path.join(SITE, 'index.html').replace(/\\/g, '/'), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 500)));
    // force reveal animations to finish
    await page.evaluate(() => document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible')));
    await page.evaluate(() => new Promise((r) => setTimeout(r, 700)));
    const metrics = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
      pageH: document.documentElement.scrollHeight,
      font: getComputedStyle(document.querySelector('.ht-chouaa')).fontFamily,
      chouaaSize: getComputedStyle(document.querySelector('.ht-chouaa')).fontSize,
    }));
    await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: true });
    // viewport-only hero shot
    await page.screenshot({ path: path.join(OUT, name + '-hero.png') });
    console.log(name, JSON.stringify(metrics), errors.length ? errors : 'no errors');
    await page.close();
  };

  await shoot('desktop', 1440, 900);
  await shoot('mobile', 390, 844, { mobile: true });
  await browser.close();
})().catch((e) => { console.error('SHOT FAILED:', e.message); process.exit(1); });
