import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, 'out');

const W = 940, H = 720, S = 600, CL = 170, CT = 60;
const TAU = Math.PI * 2;

const PATTERNS = [
  {
    name: '鱼鳞纹', closed: false,
    slots: [[.5, .345, .445, .145], [.5, .5, .445, .145], [.5, .655, .445, .145]],
    sew(n) { const a = []; for (let i = 0; i <= n; i++) { const t = i / n; a.push([-1 + 2 * t, Math.sin(t * Math.PI * 2.4) * 0.26]); } return a; },
  },
  {
    name: '十二瓣花', closed: true,
    slots: [[.5, .5, .185, .185], [.238, .248, .112, .112], [.762, .248, .112, .112], [.238, .752, .112, .112], [.762, .752, .112, .112]],
    sew(n) { const a = []; for (let i = 0; i < n; i++) { const th = i / n * TAU; const r = 1 + 0.03 * Math.sin(th * 7); a.push([Math.cos(th) * r, Math.sin(th) * r]); } return a; },
  },
  {
    name: '圆形', closed: true,
    slots: [[.5, .48, .18, .18], [.235, .25, .115, .115], [.765, .25, .115, .115], [.235, .735, .115, .115], [.765, .735, .115, .115]],
    sew(n) { const a = []; for (let i = 0; i < n; i++) { const th = i / n * TAU; a.push([Math.cos(th) * 0.92, Math.sin(th) * 0.92]); } return a; },
  },
  {
    name: '十六瓣花', closed: true,
    slots: [[.5, .5, .19, .19], [.236, .247, .113, .113], [.764, .247, .113, .113], [.236, .753, .113, .113], [.764, .753, .113, .113]],
    sew(n) { const a = []; for (let i = 0; i < n; i++) { const th = i / n * TAU; a.push([Math.cos(th), Math.sin(th)]); } return a; },
  },
  {
    name: '云纹', closed: true,
    slots: [[.5, .255, .305, .135], [.35, .545, .215, .115], [.655, .765, .235, .115]],
    sew(n) { const a = []; for (let i = 0; i < n; i++) { const th = i / n * TAU; const r = 0.82 + 0.18 * Math.sin(th * 3 + 1.1) + 0.08 * Math.sin(th * 5); a.push([Math.cos(th) * r, Math.sin(th) * r]); } return a; },
  },
];

const which = process.argv[2] ? [Number(process.argv[2])] : [0, 1, 2, 3, 4];

const b = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
});
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 1250, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });

await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html'), { waitUntil: 'load' });
await sleep(700);

const rect = await pg.evaluate(() => {
  const c = document.getElementById('cv').getBoundingClientRect();
  return { l: c.left, t: c.top, w: c.width, h: c.height };
});
const toPage = (x, y) => ({
  x: rect.l + (x / W) * rect.w,
  y: rect.t + (y / H) * rect.h,
});

async function sewUnit(slot, P) {
  const [fx, fy, hwf, hhf] = slot;
  const cx = CL + fx * S, cy = CT + fy * S, hw = hwf * S, hh = hhf * S;
  const pts = P.sew(P.closed ? 54 : 40).map(([u, v]) => toPage(cx + u * hw, cy + v * hh));
  await pg.mouse.move(pts[0].x, pts[0].y);
  await pg.mouse.down();
  await sleep(40);
  for (let i = 1; i < pts.length; i++) {
    await pg.mouse.move(pts[i].x, pts[i].y, { steps: 2 });
    await sleep(12);
  }
  // 闭合的走回起点
  if (P.closed) { await pg.mouse.move(pts[0].x, pts[0].y, { steps: 3 }); await sleep(30); }
  await pg.mouse.up();
  await sleep(450);
}

const shot = async (n) => (await pg.$('#cv')).screenshot({ path: path.join(OUT, n) });
const stat = () => pg.evaluate(() => document.getElementById('stat').textContent.trim());

for (const idx of which) {
  const P = PATTERNS[idx];
  await pg.evaluate((i) => { [...document.querySelectorAll('#tabs button')][i].click(); }, idx);
  await sleep(350);
  console.log(`\n=== ${P.name} ===`);

  if (idx === 0) await shot(`p${idx}_0sketch.png`);
  else await shot(`p${idx}_0sketch.png`);

  // 全缝
  for (const sl of P.slots) await sewUnit(sl, P);
  console.log('缝完:', await stat());
  await shot(`p${idx}_1sewn.png`);

  // 送去染
  await pg.evaluate(() => document.getElementById('actToDye').click());
  await sleep(350);

  // 第一遍：抓氧化中间
  await pg.evaluate(() => document.getElementById('actDip').click());
  await sleep(2850);
  await shot(`p${idx}_2oxi.png`);
  await sleep(2400);

  // 第二遍
  await pg.evaluate(() => document.getElementById('actDip').click());
  await sleep(5200);
  console.log('浸完:', await stat());

  // 挑线（截图可能触发滚动，坐标要重取）
  await pg.evaluate(() => document.getElementById('actUntie').click());
  await sleep(250);
  Object.assign(rect, await pg.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; }));
  for (const sl of P.slots) {
    const p = toPage(CL + sl[0] * S, CT + sl[1] * S);
    await pg.mouse.click(p.x, p.y);
    await sleep(380);
  }
  await sleep(700);
  console.log('拆后:', await stat(), '| rName:', await pg.evaluate(() => document.getElementById('rName').textContent));
  await shot(`p${idx}_3done.png`);
  console.log('成品:', await pg.evaluate(() => document.getElementById('rName').textContent));

  // 重置
  await pg.evaluate(() => location.reload());
  await sleep(600);
  await pg.evaluate(() => {
    const c = document.getElementById('cv').getBoundingClientRect();
    return null;
  });
  // reload 后 rect 可能变，重取
  const r2 = await pg.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
  Object.assign(rect, r2);
}

console.log('\nERRORS:', errs.length ? errs : 'none');
await b.close();
