const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
const pg=await b.newPage();
await pg.setViewport({width:1440,height:900});
pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.goto('file://'+path.resolve(__dirname,'../index.html'),{waitUntil:'load'});
await sleep(400);
const href=await pg.evaluate(()=>{const a=[...document.querySelectorAll('#grid a')][0];return a&&a.getAttribute('href');});
console.log('第一张卡片 ->', href);
await pg.click('#grid a');
await sleep(1500);
console.log('落到:', pg.url().split('/').slice(-2).join('/'));
await b.close();
})();
