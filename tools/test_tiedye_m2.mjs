import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, 'out');

const W = 660, H = 700, S = 540, CL = (W - S) / 2, CT = (H - S) / 2;
const TAU = Math.PI * 2;

// 手机端测十二瓣花（5 点，点数最多，最能代表操作难度）
const P = {
  closed: true,
  slots: [[.5, .5, .185, .185], [.238, .248, .112, .112], [.762, .248, .112, .112], [.238, .752, .112, .112], [.762, .752, .112, .112]],
  sew(n) { const a = []; for (let i = 0; i < n; i++) { const th = i / n * TAU; const r = 1 + 0.03 * Math.sin(th * 7); a.push([Math.cos(th) * r, Math.sin(th) * r]); } return a; },
};

const b = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
});
const pg = await b.newPage();
await pg.setViewport({ width: 390, height: 900, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
pg.on('pageerror', (e) => errs.push('PE: ' + e.message));
await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html'), { waitUntil: 'load' });
await sleep(800);

const rect = await pg.evaluate(() => {
  const c = document.getElementById('cv').getBoundingClientRect();
  return { l: c.left, t: c.top, w: c.width, h: c.height };
});
const toPage = (x, y) => ({ x: rect.l + (x / W) * rect.w, y: rect.t + (y / H) * rect.h });

// 切到十二瓣花（5 点，最能代表操作难度）
await pg.evaluate(() => [...document.querySelectorAll('#tabs button')][1].click());
await sleep(400);
await pg.screenshot({ path: path.join(OUT, 'm1.png') });

async function sewUnit(slot) {
  const [fx, fy, hwf, hhf] = slot;
  const cx = CL + fx * S, cy = CT + fy * S, hw = hwf * S, hh = hhf * S;
  const pts = P.sew(56).map(([u, v]) => toPage(cx + u * hw, cy + v * hh));
  await pg.mouse.move(pts[0].x, pts[0].y);
  await pg.mouse.down();
  await sleep(50);
  for (let i = 1; i < pts.length; i++) {
    await pg.mouse.move(pts[i].x, pts[i].y, { steps: 2 });
    await sleep(12);
  }
  await pg.mouse.move(pts[0].x, pts[0].y, { steps: 3 });
  await sleep(40);
  await pg.mouse.up();
  await sleep(480);
}

for (const sl of P.slots) await sewUnit(sl);
console.log('缝完:', await pg.evaluate(() => document.getElementById('stat').textContent.trim()));
await pg.screenshot({ path: path.join(OUT, 'm2.png') });

await pg.evaluate(() => document.getElementById('actToDye').click());
await sleep(400);
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(5400);
await pg.screenshot({ path: path.join(OUT, 'm3.png') });

console.log('染后状态:', await pg.evaluate(() => ({
  stat: document.getElementById('stat').textContent.trim(),
  dis: document.getElementById('actUntie').disabled,
  btn: document.getElementById('actDip').textContent,
})));
await pg.evaluate(() => document.getElementById('actUntie').click());
await sleep(300);
console.log('拆线阶段:', await pg.evaluate(() => document.body.dataset.phase));
console.log('rect:', JSON.stringify(rect));
for (const sl of P.slots) {
  const rr = await pg.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
  const p = { x: rr.l + ((CL + sl[0] * S) / W) * rr.w, y: rr.t + ((CT + sl[1] * S) / H) * rr.h };
  await pg.mouse.click(p.x, p.y);
  await sleep(500);
  console.log(' 点', JSON.stringify(p), '->', await pg.evaluate(() => document.getElementById('stat').textContent.trim()));
}
await sleep(800);
await pg.screenshot({ path: path.join(OUT, 'm4.png'), fullPage: true });
console.log('成品:', await pg.evaluate(() => document.getElementById('rName').textContent));
console.log('ERR:', errs.length ? errs : 'none');
await b.close();
