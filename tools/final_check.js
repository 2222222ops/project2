const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:1440,height:900,deviceScaleFactor:1});
pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.goto('file://'+path.resolve(__dirname,'../index.html'),{waitUntil:'load'});
await sleep(500); await pg.screenshot({path:'out/c_index.png'});
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html')+'?debug=1',{waitUntil:'load'});
await sleep(1200); await pg.screenshot({path:'out/c_cover.png'});
await pg.click('#go'); await sleep(2600); await pg.screenshot({path:'out/c_play.png'});
console.log('cur', await pg.evaluate(()=>window.__W__.cur));
await b.close();
})();
