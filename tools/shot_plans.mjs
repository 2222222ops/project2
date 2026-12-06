import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, 'out');

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));
await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg', { waitUntil: 'load' });
await sleep(800);

const shot = async (n) => (await pg.$('#cv')).screenshot({ path: path.join(OUT, n) });

// 五种方案各走一遍（走完浸染，再拆线）
const plans = [
  { i: 0, dips: [['靛蓝', 'all'], ['靛蓝', 'all']] },
  { i: 1, dips: [['靛蓝', 'all'], ['栀子', 'all']] },
  { i: 2, dips: [['靛蓝', 'all'], ['茜草', 'left']] },
  { i: 3, dips: [['月白', 'all'], ['槐米', 'top'], ['赭石', 'bottom']] },
  { i: 4, dips: [['苏木', 'all'], ['栀子', 'center']] },
];
for (const p of plans) {
  await pg.evaluate(() => { window.__dbg.mode('template'); window.__dbg.patt('flower12'); window.__dbg.sew(); window.__dbg.toDye(); window.__dbg.resetDye(); });
  await sleep(250);
  for (const [d, r] of p.dips) {
    const res = await pg.evaluate(([dd, rr]) => window.__dbg.quickDip(dd, rr), [d, r]);
    console.log(p.i, d, r, '->', res && res.out);
    await sleep(160);
  }
  await pg.evaluate(() => window.__dbg.untie());
  await sleep(500);
  await shot(`plan${p.i}.png`);
}
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await b.close();
