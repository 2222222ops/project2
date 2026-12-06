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
await pg.setViewport({ width: 1000, height: 900, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });

await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg=1', { waitUntil: 'load' });
await sleep(500);

const shot = async (n) => (await pg.$('#cv')).screenshot({ path: path.join(OUT, `f_${n}.png`) });

await pg.evaluate(() => window.__dbg.mode('free'));
await sleep(300);

await pg.evaluate(() => {
  window.__dbg.stroke('circle');
  window.__dbg.stroke('wave');
  window.__dbg.stroke('blob');
});
await sleep(400);
await shot('0drawn');

await pg.evaluate(() => window.__dbg.pull());
await sleep(700);
await shot('1pulled');

await pg.evaluate(() => { window.__dbg.resetDye(); window.__dbg.dye(1, '#c3bc55'); });
await sleep(200);
await shot('2raw');
console.log('after raw', await pg.evaluate(()=>window.__dbg.probe()));

await pg.evaluate(() => { window.__dbg.resetDye(); window.__dbg.dye(2, '#284d84'); });
await sleep(200);
await shot('3blue');
console.log('after blue', await pg.evaluate(()=>window.__dbg.probe()));

await pg.evaluate(() => window.__dbg.untie());
await sleep(700);
await shot('4done');
console.log('after done', await pg.evaluate(()=>window.__dbg.probe()));

console.log('probe:', await pg.evaluate(()=>window.__dbg.probe()));
console.log('ERRORS:', errs.length ? errs : 'none');
await b.close();
