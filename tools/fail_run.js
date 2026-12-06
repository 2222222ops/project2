const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
const pg=await b.newPage(); await pg.setViewport({width:1366,height:860});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html?debug=1'),{waitUntil:'load'});
await sleep(1100); await pg.click('#go'); await sleep(800);
const t=()=>pg.evaluate(()=>window.__W__.t);
const open=()=>pg.evaluate(()=>{const q=window.__W__.qte;return q&&!q.resolved?q.cue.key:null;});
let done=false;
for(let i=0;i<200;i++){const k=await open(); if(k){await sleep(200);console.log('闸门 @',(await t()).toFixed(2),'故意按错 ArrowDown');await pg.keyboard.press('ArrowDown');done=true;break;} await sleep(100);}
if(!done) console.log('没等到闸门');
for(let i=0;i<40;i++){await sleep(200);if(i%5===0)console.log('  t=',(await t()).toFixed(2));}
console.log('失败分支后 t=',(await t()).toFixed(2),'报错:',errs.length?errs:'无');
await b.close();
})();
