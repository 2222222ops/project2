import path from 'path';
import {fileURLToPath} from 'url';
import puppeteer from 'puppeteer-core';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files']});
const pg=await b.newPage(); await pg.setViewport({width:1280,height:1180,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push('PE:'+e.message));
await pg.goto('file://'+path.resolve(__dirname,'../games/tiedye.html'),{waitUntil:'load'});
await sleep(600);
const toPage=async(x,y)=>pg.evaluate((x,y)=>{
  const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/620)*r.height};},x,y);
// 拖动连扎一排（鱼子纹的做法）
const a=await toPage(260,420), c2=await toPage(740,420);
await pg.mouse.move(a.x,a.y); await pg.mouse.down();
for(let i=1;i<=20;i++){ await pg.mouse.move(a.x+(c2.x-a.x)*i/20, a.y+(c2.y-a.y)*i/20); await sleep(35); }
await pg.mouse.up(); await sleep(300);
console.log('拖动连扎:', await pg.evaluate(()=>document.getElementById('stat').textContent));
await pg.screenshot({path:path.join(__dirname,'out','td_drag.png')});
// 撤销
await pg.evaluate(()=>document.getElementById('actUndo').click());
await sleep(150);
console.log('撤销后:', await pg.evaluate(()=>document.getElementById('stat').textContent));
// 完整走完
await pg.evaluate(()=>document.getElementById('actToDye').click());
await sleep(300);
await pg.evaluate(()=>document.getElementById('actDip').click());
await sleep(1100);
await pg.evaluate(()=>document.getElementById('actUntie').click());
await sleep(2400);
await pg.screenshot({path:path.join(__dirname,'out','td_final.png')});
console.log('命名:', await pg.evaluate(()=>document.getElementById('rName').textContent));
console.log('hint空:', JSON.stringify(await pg.evaluate(()=>document.getElementById('hint').textContent)));
console.log('ERRORS:', errs.length?errs:'none');
await b.close();
