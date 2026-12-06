import path from 'path';
import {fileURLToPath} from 'url';
import puppeteer from 'puppeteer-core';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files']});
const pg=await b.newPage(); await pg.setViewport({width:1280,height:1180,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push('PE:'+e.message));
await pg.goto('file://'+path.resolve(__dirname,'../games/tiedye.html'),{waitUntil:'load'});
await sleep(600);
const toPage=async(x,y)=>pg.evaluate((x,y)=>{
  const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/620)*r.height};},x,y);
async function tap(x,y){const q=await toPage(x,y);await pg.mouse.move(q.x,q.y);await pg.mouse.down();await sleep(50);await pg.mouse.up();await sleep(90);}

const names=[];
for(let i=0;i<5;i++){
  await pg.evaluate(()=>location.reload());
  await sleep(600);
  await pg.evaluate(i=>[...document.querySelectorAll('#tabs button')][i].click(), i);
  await sleep(120);
  await tap(330,250); await tap(660,250); await tap(495,430);
  await pg.evaluate(()=>document.getElementById('actToDye').click());
  await sleep(300);
  await pg.evaluate(()=>document.getElementById('actDip').click());
  await sleep(1100);
  await pg.evaluate(()=>document.getElementById('actUntie').click());
  await sleep(2400);
  const nm=await pg.evaluate(()=>document.getElementById('rName').textContent);
  names.push(nm);
  await (await pg.$('#cv')).screenshot({path:path.join(__dirname,'out',`td_t${i}.png`)});
  const im=await pg.evaluate(()=>{
    const cv=document.getElementById('cv');
    return cv.toDataURL().length;
  });
  console.log(i, nm, im);
}
console.log('ERRORS:', errs.length?errs:'none');
await b.close();
})();
