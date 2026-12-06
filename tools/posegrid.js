const path=require('path'),fs=require('fs'),puppeteer=require('puppeteer-core');
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:1000,height:620,deviceScaleFactor:1});
pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.goto('file://'+path.join(__dirname,'render/stage.html'),{waitUntil:'load'});
await pg.waitForFunction('window.R&&window.R.POSES');
const names=await pg.evaluate(()=>Object.keys(R.POSES));
for(const n of names){
  await pg.evaluate(n=>R.renderPose(n,0),n);
  const b64=await pg.evaluate(()=>document.getElementById('cv').toDataURL('image/png').slice(22));
  fs.writeFileSync(path.join(__dirname,'out','pose_'+n+'.png'),Buffer.from(b64,'base64'));
}
console.log(names.join(' '));
await b.close();
})();
