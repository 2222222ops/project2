const path=require('path'),puppeteer=require('puppeteer-core');
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:1280,height:720,deviceScaleFactor:1});
pg.on('pageerror',e=>console.log('PAGEERR',e.message));
pg.on('console',m=>{ if(m.type()==='error') console.log('CONSOLE',m.text()); });
const url='file://'+path.resolve(__dirname,'../games/puppet.html')+'?c=03_pounce1&debug=1';
await pg.goto(url,{waitUntil:'load'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await sleep(1200);
console.log('cur1', await pg.evaluate(()=>window.__W__&&window.__W__.cur));
await pg.screenshot({path:'out/p1.png'});
await sleep(900);
console.log('qte?', await pg.evaluate(()=>document.querySelector('#qte').className));
await pg.screenshot({path:'out/p2.png'});
await pg.keyboard.press('ArrowLeft');
await sleep(600);
console.log('cur2', await pg.evaluate(()=>window.__W__&&window.__W__.cur));
await pg.screenshot({path:'out/p3.png'});
await b.close();
})();
