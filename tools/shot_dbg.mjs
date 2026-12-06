import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, 'out');

const which = process.argv[2] || 'flower12';
const tag = process.argv[3] || '';

const b = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
});
const pg = await b.newPage();
await pg.setViewport({ width: 1000, height: 800, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });

await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg=1', { waitUntil: 'load' });
await sleep(500);

const shot = async (n) => (await pg.$('#cv')).screenshot({ path: path.join(OUT, `${tag}${n}.png`) });

await pg.evaluate((id) => window.__dbg.patt(id), which);
await sleep(300);
await shot('d0_sketch');

await pg.evaluate(() => window.__dbg.sew());
await sleep(500);
await shot('d1_sewn');

await pg.evaluate(() => { window.__dbg.toDye(); window.__dbg.resetDye(); window.__dbg.dye(1, '#c3bc55'); });
await sleep(200);
await shot('d2_raw');

await pg.evaluate(() => { window.__dbg.resetDye(); window.__dbg.dye(2, '#284d84'); });
await sleep(200);
await shot('d3_blue');

await pg.evaluate(() => window.__dbg.untie());
await sleep(600);
await shot('d4_done');

console.log('ERRORS:', errs.length ? errs : 'none');
await b.close();
