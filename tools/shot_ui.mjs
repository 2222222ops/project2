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
const errs = [];

async function open(w, h, dsf) {
  const pg = await b.newPage();
  await pg.setViewport({ width: w, height: h, deviceScaleFactor: dsf });
  pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg', { waitUntil: 'load' });
  await sleep(700);
  return pg;
}

// 桌面：缝到一半
{
  const pg = await open(1280, 1250, 2);
  await pg.evaluate(() => { [...document.querySelectorAll('#tabs button')][2].click(); });
  await sleep(350);
  const r = await pg.evaluate(() => {
    const c = document.getElementById('cv').getBoundingClientRect();
    return { l: c.left, t: c.top, w: c.width, h: c.height };
  });
  const toPage = (x, y) => ({ x: r.l + (x / 940) * r.w, y: r.t + (y / 720) * r.h });
  const cx = 470, cy = 60 + 0.48 * 600, rad = 0.18 * 600;
  await pg.mouse.move(...Object.values(toPage(cx + rad, cy)));
  await pg.mouse.down();
  for (let i = 0; i <= 26; i++) {
    const a = (i / 54) * Math.PI * 2;      // 只走半圈多一点
    const p = toPage(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    await pg.mouse.move(p.x, p.y, { steps: 2 });
    await sleep(14);
  }
  await pg.mouse.up();
  await sleep(300);
  console.log('半圈 stat:', await pg.evaluate(() => document.getElementById('stat').textContent.trim()));
  console.log('半圈 sewn:', await pg.evaluate(() => window.__dbg.state().units.map((u) => u.sewn)));
  console.log('按钮:', await pg.evaluate(() => document.getElementById('actToDye').textContent));
  await (await pg.$('#cv')).screenshot({ path: path.join(OUT, 'ui_half.png') });
  // 补满
  await pg.mouse.move(...Object.values(toPage(cx - rad, cy)));
  await pg.mouse.down();
  for (let i = 27; i <= 54; i++) {
    const a = (i / 54) * Math.PI * 2;
    const p = toPage(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    await pg.mouse.move(p.x, p.y, { steps: 2 });
    await sleep(14);
  }
  await pg.mouse.up();
  await sleep(500);
  console.log('补满 sewn:', await pg.evaluate(() => window.__dbg.state().units.map((u) => u.sewn)));
  await pg.evaluate(() => { window.__dbg.sew(); window.__dbg.toDye(); });
  await sleep(300);
  await pg.evaluate(() => { window.__dbg.quickDip('靛蓝', 'all'); window.__dbg.quickDip('茜草', 'left'); });
  await sleep(400);
  await pg.screenshot({ path: path.join(OUT, 'ui_dye_full.png'), fullPage: true });
  await pg.close();
}

// 手机：染阶段整页
{
  const pg = await open(390, 844, 2);
  await pg.evaluate(() => { window.__dbg.sew(); window.__dbg.toDye(); window.__dbg.quickDip('靛蓝', 'all'); window.__dbg.quickDip('茜草', 'left'); });
  await sleep(400);
  await pg.screenshot({ path: path.join(OUT, 'ui_mobile.png'), fullPage: true });
  await pg.close();
}

console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await b.close();
