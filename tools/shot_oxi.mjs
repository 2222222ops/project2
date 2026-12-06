import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 940, H = 720, S = 600, CL = 170, CT = 60;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-gpu','--allow-file-access-from-files'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 1250, deviceScaleFactor: 2 });
await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html'), { waitUntil: 'load' });
await sleep(700);
// 直接用鱼鳞，缝最简单
const r = await pg.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
const toPage = (x, y) => ({ x: r.l + (x / W) * r.w, y: r.t + (y / H) * r.h });

// 三条横线
for (const fy of [0.215, 0.5, 0.785]) {
  const cy = CT + fy * S;
  const p0 = toPage(CL + 0.1 * S, cy), p1 = toPage(CL + 0.9 * S, cy);
  await pg.mouse.move(p0.x, p0.y); await pg.mouse.down(); await sleep(40);
  for (let i = 1; i <= 26; i++) {
    await pg.mouse.move(p0.x + (p1.x - p0.x) * i / 26, p0.y, { steps: 2 });
    await sleep(14);
  }
  // 走回来再走一遍，把判定点踩满
  for (let i = 1; i <= 26; i++) {
    await pg.mouse.move(p1.x - (p1.x - p0.x) * i / 26, p0.y, { steps: 2 });
    await sleep(14);
  }
  await pg.mouse.up(); await sleep(420);
}
console.log('缝:', await pg.evaluate(() => document.getElementById('stat').textContent.trim()));
await pg.evaluate(() => document.getElementById('actToDye').click());
await sleep(350);
await pg.evaluate(() => document.getElementById('actDip').click());
// 从下缸开始连拍
const frames = [];
for (let i = 0; i < 16; i++) {
  await sleep(230);
  const f = path.join(__dirname, 'out', `oxi_${String(i).padStart(2,'0')}.png`);
  await (await pg.$('#cv')).screenshot({ path: f });
  frames.push(f);
}
console.log('frames', frames.length);
await b.close();
