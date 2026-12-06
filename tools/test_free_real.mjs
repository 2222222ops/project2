import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, 'out');

const W = 940, H = 720, S = 600, CL = 170, CT = 60, CX = W / 2, CY = H / 2;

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
await sleep(600);

const rect = () => pg.evaluate(() => {
  const c = document.getElementById('cv').getBoundingClientRect();
  return { l: c.left, t: c.top, w: c.width, h: c.height };
});
let R0 = await rect();
const toPage = (x, y) => ({ x: R0.l + (x / W) * R0.w, y: R0.t + (y / H) * R0.h });
const shot = async (n) => (await pg.$('#cv')).screenshot({ path: path.join(OUT, `r_${n}.png`) });

// 切到自由扎
await pg.evaluate(() => {
  const bs = [...document.querySelectorAll('#modes button')];
  bs.find((b) => b.textContent.includes('随手')).click();
});
await sleep(400);
await shot('0empty');

// 手指画一个圈（截图可能触发滚动，画之前重取坐标）
R0 = await rect();
const circle = [];
for (let i = 0; i <= 46; i++) {
  const a = (i / 46) * Math.PI * 2;
  circle.push(toPage(CX + Math.cos(a) * S * 0.16, CY - S * 0.14 + Math.sin(a) * S * 0.16));
}
await pg.mouse.move(circle[0].x, circle[0].y);
await pg.mouse.down();
for (let i = 1; i < circle.length; i++) { await pg.mouse.move(circle[i].x, circle[i].y, { steps: 2 }); await sleep(9); }
await pg.mouse.up();
await sleep(260);

// 再画一道横线
R0 = await rect();
const line = [];
for (let i = 0; i <= 34; i++) {
  const t = i / 34;
  line.push(toPage(CL + S * 0.18 + t * S * 0.64, CY + S * 0.2 + Math.sin(t * Math.PI * 2) * S * 0.05));
}
await pg.mouse.move(line[0].x, line[0].y);
await pg.mouse.down();
for (let i = 1; i < line.length; i++) { await pg.mouse.move(line[i].x, line[i].y, { steps: 2 }); await sleep(9); }
await pg.mouse.up();
await sleep(300);

// 点一下，撮一小撮
R0 = await rect();
const p = toPage(CL + S * 0.78, CY - S * 0.28);
await pg.mouse.click(p.x, p.y);
await sleep(400);
await shot('1drawn');
console.log('画完:', await pg.evaluate(() => document.getElementById('stat').textContent));

// 抽紧
await pg.evaluate(() => document.getElementById('actToDye').click());
await sleep(900);
await shot('2pulled');

// 浸两遍
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(5300);
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(5300);
await shot('3dyed');
console.log('染完:', await pg.evaluate(() => document.getElementById('stat').textContent));

// 挑线
await pg.evaluate(() => document.getElementById('actUntie').click());
await sleep(300);
R0 = await rect();
const us = await pg.evaluate(() => window.__dbg ? window.__dbg.units() : null);
console.log('units:', JSON.stringify(us));
const spots = us ? us.map((u) => [u.cx, u.cy]) : [];
for (const [x, y] of spots) {
  const q = toPage(x, y);
  await pg.mouse.click(q.x, q.y);
  await sleep(500);
  console.log('  点击', x.toFixed(0), y.toFixed(0), '→', await pg.evaluate(() => document.getElementById('stat').textContent));
}
await sleep(800);
await shot('4done');
console.log('拆完:', await pg.evaluate(() => document.getElementById('stat').textContent), '|', await pg.evaluate(() => document.getElementById('rName').textContent));

console.log('ERRORS:', errs.length ? errs : 'none');
await b.close();
