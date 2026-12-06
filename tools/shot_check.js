const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:1366,height:860,deviceScaleFactor:1});
pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html')+'?c=03_pounce1&debug=1',{waitUntil:'load'});
const qteOn=()=>pg.evaluate(()=>document.querySelector('#qte').classList.contains('on'));
async function waitQte(to=8000){const t0=Date.now();while(Date.now()-t0<to){if(await qteOn())return true;await sleep(50);}return false;}
await sleep(700);
await waitQte();
await sleep(300);
await pg.screenshot({path:'out/w_qte.png'});
await pg.keyboard.press('ArrowLeft');
await sleep(120);
await pg.screenshot({path:'out/w_hit.png'});
await sleep(260);
await pg.screenshot({path:'out/w_dodge1.png'});
await sleep(320);
await pg.screenshot({path:'out/w_dodge2.png'});
console.log('cur', await pg.evaluate(()=>window.__W__.cur));
await b.close();
})();
