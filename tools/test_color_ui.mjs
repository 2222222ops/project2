import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg', { waitUntil: 'load' });
await sleep(800);

await pg.evaluate(() => { window.__dbg.sew(); window.__dbg.toDye(); });
await sleep(300);

// 手动：点「左半蘸」，点茜草，按浸
await pg.evaluate(() => [...document.querySelectorAll('#regions button')].find((b) => b.textContent === '左半蘸').click());
await sleep(200);
await pg.evaluate(() => [...document.querySelectorAll('#dyes button')].find((b) => b.title.startsWith('茜草')).click());
await sleep(200);
console.log('预览:', await pg.evaluate(() => document.getElementById('mixbar').textContent.trim()));
console.log('下法高亮:', await pg.evaluate(() => [...document.querySelectorAll('#regions button.on')].map((b) => b.textContent)));
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(6000);
let st = await pg.evaluate(() => window.__dbg.state());
console.log('第1缸后:', st.dips, st.base, st.region, st.target, st.dipPhase);
console.log('按钮:', await pg.evaluate(() => document.getElementById('actDip').textContent.trim()));
console.log('提示:', await pg.evaluate(() => document.getElementById('hint').textContent.trim()));

// 第二缸：同色再浸 → 再沉一层
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(6000);
st = await pg.evaluate(() => window.__dbg.state());
console.log('第2缸后（同色）:', st.dips, st.base, st.target);
console.log('预览:', await pg.evaluate(() => document.getElementById('mixbar').textContent.trim()));

// 第三缸：换栀子、整幅
await pg.evaluate(() => [...document.querySelectorAll('#regions button')][0].click());
await pg.evaluate(() => [...document.querySelectorAll('#dyes button')].find((b) => b.title.startsWith('栀子')).click());
await sleep(150);
console.log('预览:', await pg.evaluate(() => document.getElementById('mixbar').textContent.trim()));
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(6000);
st = await pg.evaluate(() => window.__dbg.state());
console.log('第3缸后:', st.dips, st.base, st.target);
console.log('stat:', await pg.evaluate(() => document.getElementById('stat').textContent.trim()));

// 拆线
await pg.evaluate(() => document.getElementById('actUntie').click());
await sleep(300);
console.log('拆线阶段:', await pg.evaluate(() => window.__dbg.state().phase));
const u = await pg.evaluate(() => window.__dbg.units().length);
for (let i = 0; i < u; i++) {
  await pg.evaluate((k) => { const q = window.__dbg.units()[k]; window.__dbg.click && 0; }, i);
}
// 直接点画布上的疙瘩
const rect = await pg.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
const us = await pg.evaluate(() => window.__dbg.units());
for (const q of us) {
  await pg.mouse.click(rect.l + (q.cx / 940) * rect.w, rect.t + (q.cy / 720) * rect.h);
  await sleep(260);
}
await sleep(700);
console.log('完成后:', await pg.evaluate(() => document.body.dataset.phase), await pg.evaluate(() => document.getElementById('rName').textContent));
console.log('结果:', await pg.$eval('#rNote', (e) => e.textContent.trim()));
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await b.close();
