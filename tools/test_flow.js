const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:1440,height:810,deviceScaleFactor:1});
pg.on('pageerror',e=>console.log('PAGEERR',e.message));
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html')+'?c=03_pounce1&debug=1',{waitUntil:'load'});
const cur=()=>pg.evaluate(()=>window.__W__.cur);
const qteOn=()=>pg.evaluate(()=>document.querySelector('#qte').classList.contains('on'));
async function waitQte(to=6000){const t0=Date.now();while(Date.now()-t0<to){if(await qteOn())return true;await sleep(60);}return false;}
await sleep(900);
console.log('开:' , await cur());
console.log('等扑击按键…', await waitQte());
await pg.screenshot({path:'out/f_qte.png'});
await pg.keyboard.press('ArrowLeft'); await sleep(500);
console.log('按←后:', await cur());
await sleep(2000);
console.log('自动接:', await cur());
console.log('等扫尾按键…', await waitQte());
await pg.keyboard.press('ArrowUp'); await sleep(500);
console.log('按↑后:', await cur());
await sleep(2200); console.log('接:', await cur());
await sleep(3400); console.log('接:', await cur());
await pg.screenshot({path:'out/f_end.png'});
// 失败分支
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html')+'?c=05_hit&debug=1',{waitUntil:'load'});
await sleep(2800); console.log('失败段结束接回:', await cur());
await b.close();
})();
