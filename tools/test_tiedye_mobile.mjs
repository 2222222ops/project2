import path from 'path';
import {fileURLToPath} from 'url';
import puppeteer from 'puppeteer-core';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const errs=[]; pg.on('pageerror',e=>errs.push('PE:'+e.message));
await pg.goto('file://'+path.resolve(__dirname,'../games/tiedye.html'),{waitUntil:'load'});
await sleep(700);
await pg.screenshot({path:path.join(__dirname,'out','td_m1.png'),fullPage:true});

const toPage=async(x,y)=>pg.evaluate((x,y)=>{
  const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/620)*r.height};},x,y);
async function tap(x,y){const q=await toPage(x,y);await pg.touchscreen.tap(q.x,q.y);await sleep(150);}

await tap(360,240); await tap(640,240); await tap(500,420); await tap(300,470);
await sleep(200);
// 扎完，看按钮是否在视口内
const act=await pg.evaluate(()=>{const r=document.getElementById('actToDye').getBoundingClientRect();return {top:r.top,h:r.height,ih:innerHeight};});
console.log('主按钮位置:', JSON.stringify(act));
await pg.screenshot({path:path.join(__dirname,'out','td_m2.png'),fullPage:true});

await pg.evaluate(()=>document.getElementById('actToDye').click());
await sleep(400);
await pg.evaluate(()=>document.getElementById('actDip').click());
await sleep(1200);
await pg.evaluate(()=>document.getElementById('actDip').click());
await sleep(1200);
await pg.screenshot({path:path.join(__dirname,'out','td_m3.png'),fullPage:true});
await pg.evaluate(()=>document.getElementById('actUntie').click());
await sleep(2400);
await pg.screenshot({path:path.join(__dirname,'out','td_m4.png'),fullPage:true});
console.log('纹样名:', await pg.evaluate(()=>document.getElementById('rName').textContent));
console.log('ERRORS:', errs.length?errs:'none');
await b.close();
})();
