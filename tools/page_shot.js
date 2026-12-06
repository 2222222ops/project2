const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files','--mute-audio']});
const pg=await b.newPage();
await pg.setViewport({width:1440,height:1100,deviceScaleFactor:1});
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html?t=33'),{waitUntil:'load'});
await sleep(3800);
await pg.screenshot({path:'out/page_end.png',fullPage:true});
// 再看一遍
const again=await pg.$('#btnAgain');
if(again){ const on=await pg.evaluate(()=>document.querySelector('#again').classList.contains('on')); console.log('again on?',on); }
await b.close();
})();
