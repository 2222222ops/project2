import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 940, H = 720, S = 600, CL = 170, CT = 60, TAU = Math.PI * 2;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-gpu','--allow-file-access-from-files'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 1250, deviceScaleFactor: 2 });
await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html'), { waitUntil: 'load' });
await sleep(800);

const rect = async () => pg.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
const shot = async (n) => (await pg.$('#cv')).screenshot({ path: path.join(__dirname, 'out', n + '.png') });

// 切到十二瓣花
await pg.evaluate(() => [...document.querySelectorAll('#tabs button')][1].click());
await sleep(400);
await shot('st1_sketch');

// 中心圆缝到一半（松手），保留线迹
{
  const r = await rect();
  const cx = CL + 0.5 * S, cy = CT + 0.5 * S, R = 0.185 * S;
  const P = (a) => ({ x: r.l + ((cx + Math.cos(a) * R) / W) * r.w, y: r.t + ((cy + Math.sin(a) * R) / H) * r.h });
  const p0 = P(-Math.PI / 2);
  await pg.mouse.move(p0.x, p0.y); await pg.mouse.down(); await sleep(40);
  for (let i = 1; i <= 30; i++) {
    const p = P(-Math.PI / 2 + (i / 56) * TAU);
    await pg.mouse.move(p.x, p.y, { steps: 2 });
    await sleep(16);
  }
  await shot('st2_stitching');
  await pg.mouse.up();
  await sleep(500);
}

// 把五处都缝上
for (const sl of [[.5,.5,.185],[.238,.248,.112],[.762,.248,.112],[.238,.752,.112],[.762,.752,.112]]) {
  const r = await rect();
  const cx = CL + sl[0] * S, cy = CT + sl[1] * S, R = sl[2] * S;
  const P = (a) => ({ x: r.l + ((cx + Math.cos(a) * R) / W) * r.w, y: r.t + ((cy + Math.sin(a) * R) / H) * r.h });
  const p0 = P(-Math.PI / 2);
  await pg.mouse.move(p0.x, p0.y); await pg.mouse.down(); await sleep(40);
  for (let i = 1; i <= 56; i++) {
    const p = P(-Math.PI / 2 + (i / 56) * TAU);
    await pg.mouse.move(p.x, p.y, { steps: 2 });
    await sleep(13);
  }
  await pg.mouse.move(p0.x, p0.y, { steps: 3 });
  await sleep(40);
  await pg.mouse.up(); await sleep(450);
}
console.log('缝完:', await pg.evaluate(() => document.getElementById('stat').textContent.trim()));
await shot('st3_knots');

// 浸染：抓黄绿和氧化中
await pg.evaluate(() => document.getElementById('actToDye').click());
await sleep(350);
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(1300);
await shot('st4_green');
await sleep(1600);
await shot('st5_oxi');

await sleep(2600);
// 拆线
await pg.evaluate(() => document.getElementById('actUntie').click());
await sleep(250);
for (const sl of [[.5,.5],[.238,.248],[.762,.248],[.238,.752],[.762,.752]]) {
  const r = await rect();
  await pg.mouse.click(r.l + ((CL + sl[0] * S) / W) * r.w, r.t + ((CT + sl[1] * S) / H) * r.h);
  await sleep(420);
}
await sleep(900);
await shot('st6_done');
console.log('成品:', await pg.evaluate(() => document.getElementById('rName').textContent));
await b.close();
