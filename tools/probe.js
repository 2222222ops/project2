const path=require('path'),puppeteer=require('puppeteer-core');
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu']});
const pg=await b.newPage();
await pg.setViewport({width:1000,height:620,deviceScaleFactor:1});
pg.on('pageerror',e=>console.error('ERR',e.message));
await pg.goto('file://'+path.join(__dirname,'render/stage.html'),{waitUntil:'load'});
await pg.waitForFunction('window.R&&window.R.shots');
for (const [n,t] of [['01_enter',3.6],['02_raise',1.6],['03_pounce1',2.5]]) {
  await pg.evaluate((n,t)=>R.render(n,t),n,t);
  const s=await pg.evaluate(()=>R.state());
  console.log(n,t,JSON.stringify(s));
}
await b.close();
})();
