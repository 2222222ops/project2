import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, 'out');

const b = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
});
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));

await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg', { waitUntil: 'load' });
await sleep(800);
await pg.evaluate(() => { window.__dbg.sew(); window.__dbg.toDye(); });
await sleep(300);

const names = await pg.evaluate(() => window.__dbg.dyes().map((d) => d.name));
for (const n of names) {
  await pg.evaluate((nm) => { window.__dbg.resetDye(); window.__dbg.quickDip(nm, 'all'); }, n);
  await sleep(220);
  const px = await pg.evaluate(() => {
    const cv = document.getElementById('cv');
    const g = cv.getContext('2d');
    const d = g.getImageData(470, 360, 1, 1).data;
    return [d[0], d[1], d[2]];
  });
  console.log(n, px);
  await (await pg.$('#cv')).screenshot({ path: path.join(OUT, `s_${n}.png`) });
}
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await b.close();
