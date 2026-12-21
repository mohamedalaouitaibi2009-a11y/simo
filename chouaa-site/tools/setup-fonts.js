// Sets up self-hosted fonts for the Chouaa site + Arabic logo.
// - downloads display Arabic fonts (Lalezar, Changa, Rakkas) from Google Fonts
// - copies Cairo / Tajawal from the existing local kit (work/render/fonts)
const fs = require('fs');
const path = require('path');
const https = require('https');

const SITE = path.join(__dirname, '..');
const OUT = path.join(SITE, 'fonts');
const KIT_FONTS = path.join(SITE, '..', 'work', 'render', 'fonts');
const KIT_CSS = path.join(SITE, '..', 'work', 'render', 'fonts.css');
fs.mkdirSync(OUT, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': UA } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return get(res.headers.location).then(resolve, reject);
      }
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode + ' for ' + url));
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

const FETCH = [
  'Lalezar',
  'Changa:wght@800',
  'Rakkas',
];

const KEEP = {
  Cairo: ['400', '700', '900'],
  Tajawal: ['700', '800'],
};

(async () => {
  let cssOut = '';

  // 1) fetch new display fonts
  for (const fam of FETCH) {
    const text = (await get(`https://fonts.googleapis.com/css2?family=${fam}&display=block`)).toString('utf8');
    const blocks = text.split('@font-face').slice(1);
    let i = 0;
    for (const b of blocks) {
      const famName = (b.match(/font-family:\s*'([^']+)'/) || [])[1];
      const weight = (b.match(/font-weight:\s*(\d+)/) || [])[1] || '400';
      const style = (b.match(/font-style:\s*(\w+)/) || [])[1] || 'normal';
      const url = (b.match(/url\((https:[^)]+\.woff2)\)/) || [])[1];
      if (!url || !famName) continue;
      const ur = (b.match(/unicode-range:\s*([^;]+);/) || [])[1];
      // skip latin-ext / vietnamese / cyrillic subsets we do not need
      const isLatin = ur && /U\+0000-00FF/.test(ur);
      const isArabic = ur && /U\+0600-06FF/.test(ur);
      if (ur && !isLatin && !isArabic) continue;
      const slug = `${famName.replace(/\s+/g, '-')}-${weight}-${style}-${i++}`;
      const file = path.join(OUT, slug + '.woff2');
      if (!fs.existsSync(file)) fs.writeFileSync(file, await get(url));
      cssOut += `@font-face{font-family:'${famName}';font-style:${style};font-weight:${weight};src:url('fonts/${slug}.woff2') format('woff2');${ur ? `unicode-range:${ur};` : ''}font-display:swap;}\n`;
      console.log('fetched', slug);
    }
  }

  // 2) reuse Cairo / Tajawal from the kit
  if (fs.existsSync(KIT_CSS)) {
    const lines = fs.readFileSync(KIT_CSS, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line.startsWith('@font-face')) continue;
      const fam = (line.match(/font-family:'([^']+)'/) || [])[1];
      const weight = (line.match(/font-weight:(\d+)/) || [])[1];
      if (!KEEP[fam] || !KEEP[fam].includes(weight)) continue;
      const ur = (line.match(/unicode-range:([^;]+);/) || [])[1] || '';
      const isLatin = /U\+0000-00FF/.test(ur);
      if (!isLatin && !/U\+0600-06FF/.test(ur)) continue;
      const m = line.match(/url\('fonts\/([^']+)'\)/);
      if (!m) continue;
      const src = path.join(KIT_FONTS, m[1]);
      if (!fs.existsSync(src)) continue;
      fs.copyFileSync(src, path.join(OUT, m[1]));
      cssOut += line.replace('font-display:block;', 'font-display:swap;') + '\n';
    }
  }

  fs.writeFileSync(path.join(SITE, 'fonts.css'), cssOut);
  console.log('fonts.css written, files in fonts/:', fs.readdirSync(OUT).length);
})().catch((e) => { console.error(e); process.exit(1); });
