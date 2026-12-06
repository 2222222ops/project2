import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-gpu','--allow-file-access-from-files'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 1250, deviceScaleFactor: 1 });
await pg.goto('file://' + path.resolve(__dirname, '../games/tiedye.html'), { waitUntil: 'load' });
await sleep(700);
await pg.evaluate(() => document.getElementById('actToDye').click());
await sleep(300);
await pg.evaluate(() => document.getElementById('actDip').click());
const read = () => pg.evaluate(() => {
  const cv = document.getElementById('cv'), c = cv.getContext('2d');
  // 布左侧空白处（避开疙瘩）
  const d = c.getImageData(210, 380, 1, 1).data;
  return [d[0], d[1], d[2]];
});
for (let i = 0; i < 24; i++) {
  await sleep(200);
  console.log((i*0.2).toFixed(1) + 's', await read());
}
await b.close();
