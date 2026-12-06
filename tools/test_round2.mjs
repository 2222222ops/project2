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
pg.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg', { waitUntil: 'load' });
await sleep(800);

const state = () => pg.evaluate(() => window.__dbg.state());
const getRect = () => pg.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
const clickKnots = async () => {
  const rect = await getRect();
  const us = await pg.evaluate(() => window.__dbg.units());
  for (const q of us) {
    await pg.mouse.click(rect.l + (q.cx / 940) * rect.w, rect.t + (q.cy / 720) * rect.h);
    await sleep(240);
  }
};

// 第一轮：靛蓝，拆线
await pg.evaluate(() => { window.__dbg.sew(); window.__dbg.toDye(); window.__dbg.quickDip('靛蓝', 'all'); });
await sleep(200);
await pg.evaluate(() => document.getElementById('actUntie').click());
await sleep(300);
await clickKnots();
await sleep(600);
console.log('第一轮完:', await pg.evaluate(() => document.body.dataset.phase), await pg.$eval('#rName', (e) => e.textContent));
await sleep(1600);
await pg.evaluate(() => document.querySelectorAll('.done-toast').forEach((e) => e.remove()));
await sleep(150);
await (await pg.$('#cv')).screenshot({ path: path.join(OUT, 'r1.png') });

// 再缝一轮
await pg.evaluate(() => document.getElementById('actAgain').click());
await sleep(400);
let st = await state();
console.log('第二轮开始:', st.phase, 'base=', st.base, 'dips=', st.dips);
await pg.evaluate(() => { window.__dbg.sew(); window.__dbg.toDye(); window.__dbg.quickDip('茜草', 'all'); });
await sleep(300);
st = await state();
console.log('第二轮染后 base=', st.base, 'target=', st.target);
await pg.evaluate(() => document.getElementById('actUntie').click());
await sleep(300);
await clickKnots();
await sleep(700);
console.log('第二轮完:', await pg.evaluate(() => document.body.dataset.phase), await pg.$eval('#rName', (e) => e.textContent));
console.log('结果:', await pg.$eval('#rNote', (e) => e.textContent.trim()));
console.log('stat:', await pg.evaluate(() => document.getElementById('stat').textContent.trim()));
await sleep(1600);
await pg.evaluate(() => document.querySelectorAll('.done-toast').forEach((e) => e.remove()));
await sleep(150);
await (await pg.$('#cv')).screenshot({ path: path.join(OUT, 'r2.png') });
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await b.close();
