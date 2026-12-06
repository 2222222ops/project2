import path from 'path';
import {fileURLToPath} from 'url';
import puppeteer from 'puppeteer-core';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
const pg=await b.newPage(); await pg.setViewport({width:1280,height:1180,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push('PE:'+e.message));
pg.on('console',m=>{if(m.type()==='error')errs.push('CE:'+m.text());});
await pg.goto('file://'+path.resolve(__dirname,'../games/tiedye.html'),{waitUntil:'load'});
await sleep(700);

const W=1000,H=620;
const toPage=async(x,y)=>pg.evaluate((x,y)=>{
  const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/620)*r.height};},x,y);

async function tap(x,y){const q=await toPage(x,y);await pg.mouse.move(q.x,q.y);await pg.mouse.down();await sleep(60);await pg.mouse.up();await sleep(120);}

// 1. 扎：用螺旋扎放三个
await pg.evaluate(()=>[...document.querySelectorAll('#tabs button')][1].click());
await sleep(150);
await tap(340,250); await tap(650,220); await tap(500,420);
console.log('扎完:', await pg.evaluate(()=>document.getElementById('stat').textContent));

// 2. 去染
await pg.click('#actToDye'); await sleep(400);
await pg.screenshot({path:path.join(__dirname,'out','td_1_tie.png')});
console.log('hint:', await pg.evaluate(()=>document.getElementById('hint').textContent));

// 3. 浸两次靛蓝
await pg.click('#actDip'); await sleep(1000);
await pg.click('#actDip'); await sleep(1000);
// 4. 换茜草点染
await pg.evaluate(()=>document.querySelectorAll('#dyes .dye')[2].click());
await sleep(100);
// 拖一条红染带
{
  const a=await toPage(360,300), b=await toPage(700,470);
  await pg.mouse.move(a.x,a.y); await pg.mouse.down();
  for(let i=1;i<=40;i++){ await pg.mouse.move(a.x+(b.x-a.x)*i/40, a.y+(b.y-a.y)*i/40); await sleep(25); }
  await pg.mouse.up(); await sleep(150);
}
await pg.screenshot({path:path.join(__dirname,'out','td_2_dye.png')});
console.log('染后:', await pg.evaluate(()=>document.getElementById('stat').textContent));

// 5. 拆线
await pg.click('#actUntie'); await sleep(700);
await pg.screenshot({path:path.join(__dirname,'out','td_3_untie.png')});
await sleep(1400);
await pg.screenshot({path:path.join(__dirname,'out','td_4_done.png')});
console.log('结果:', await pg.evaluate(()=>({
  name:document.getElementById('rName').textContent,
  note:document.getElementById('rNote').textContent,
  phase:document.body.dataset.phase,
  done:document.body.dataset.done,
  again:getComputedStyle(document.getElementById('actAgain')).display,
})));

// 6. 再扎一轮
await pg.click('#actAgain'); await sleep(400);
await pg.evaluate(()=>[...document.querySelectorAll('#tabs button')][4].click());
await sleep(120);
await tap(300,350); await tap(700,380);
await pg.click('#actToDye'); await sleep(300);
await pg.evaluate(()=>document.querySelectorAll('#dyes .dye')[2].click());
await sleep(100);
await pg.click('#actDip'); await sleep(1000);
await pg.screenshot({path:path.join(__dirname,'out','td_5_r2.png')});
await pg.click('#actUntie'); await sleep(2200);
await pg.screenshot({path:path.join(__dirname,'out','td_6_r2done.png')});
console.log('二轮:', await pg.evaluate(()=>({
  name:document.getElementById('rName').textContent,
  note:document.getElementById('rNote').textContent,
  again:getComputedStyle(document.getElementById('actAgain')).display,
})));

console.log('ERRORS:', errs.length?errs:'none');
await b.close();
})();
