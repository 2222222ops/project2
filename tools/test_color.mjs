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
await pg.setViewport({ width: 1280, height: 1300, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERR: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });

await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html') + '?dbg', { waitUntil: 'load' });
await sleep(900);

const shot = async (n) => (await pg.$('#cv')).screenshot({ path: path.join(OUT, n) });
const stat = () => pg.evaluate(() => document.getElementById('stat').textContent.trim());

// 混色算法：几个关键组合算出来的色
console.log('=== dyeMix ===');
const mixes = await pg.evaluate(() => {
  const out = {};
  const pairs = [
    ['#284d84', '#c2942c', '蓝+黄'],
    ['#284d84', '#b03a2c', '蓝+红'],
    ['#c2942c', '#b03a2c', '黄+红'],
    ['#5e2a55', '#c2942c', '紫+黄'],
    ['#7ba1c4', '#a8a02c', '月白+槐米'],
    ['#3a3a34', '#c2942c', '黑+黄'],
  ];
  for (const [a, c, name] of pairs) out[name] = window.__dbg.mix(a, c, 0.68);
  out['靛蓝 x3(复浸)'] = window.__dbg.mix('#284d84', '#284d84', 0.52);
  return out;
});
console.log(mixes);

// 进染阶段
await pg.evaluate(() => { window.__dbg.sew(); window.__dbg.toDye(); });
await sleep(400);
console.log('染料数:', (await pg.evaluate(() => window.__dbg.dyes().length)));
console.log('下法:', (await pg.evaluate(() => window.__dbg.regions())).join(','));
console.log('mixbar:', await pg.evaluate(() => document.getElementById('mixbar').textContent.trim()));

// 单色整幅
let r = await pg.evaluate(() => window.__dbg.quickDip('靛蓝', 'all'));
console.log('第1缸 整幅靛蓝 ->', r);
await sleep(200);
r = await pg.evaluate(() => window.__dbg.quickDip('茜草', 'left'));
console.log('第2缸 左半茜草 ->', r);
await sleep(200);
r = await pg.evaluate(() => window.__dbg.quickDip('栀子', 'center'));
console.log('第3缸 中心栀子 ->', r);
await sleep(300);
await shot('c1_multi.png');
console.log('stat:', await stat());

// 取布上几点的颜色
const probe = (x, y) => pg.evaluate(([px, py]) => {
  const cv = document.getElementById('cv');
  const d = window.devicePixelRatio || 1;
  const g = cv.getContext('2d');
  const p = g.getImageData(Math.round(px * d), Math.round(py * d), 1, 1).data;
  return [p[0], p[1], p[2]];
}, [x, y]);
console.log('左上(左半茜草):', await probe(230, 200));
console.log('右上(整幅靛蓝):', await probe(720, 200));
console.log('中心(栀子点):', await probe(470, 360));

// 剧本 3：蓝地半幅茜草
await pg.evaluate(() => { window.__dbg.resetDye(); window.__dbg.plan(2); });
await sleep(300);
console.log('剧本:', await pg.evaluate(() => document.getElementById('actDip').textContent.trim()));
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(5600);
console.log('剧本第1步后:', await pg.evaluate(() => window.__dbg.state()));
console.log('按钮:', await pg.evaluate(() => document.getElementById('actDip').textContent.trim()));
await pg.evaluate(() => document.getElementById('actDip').click());
await sleep(5600);
await shot('c2_plan.png');
console.log('剧本完 actDip:', await pg.evaluate(() => document.getElementById('actDip').textContent.trim()));
console.log('stat:', await stat());

console.log('\nERRORS:', errs.length ? errs.join('\n') : 'none');
await b.close();
