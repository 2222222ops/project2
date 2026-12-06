const path=require('path'),fs=require('fs'),puppeteer=require('puppeteer-core');
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:1000,height:620,deviceScaleFactor:1.6});
pg.on('pageerror',e=>console.log('ERR',e.message));
pg.on('console',m=>{if(m.type()==='error')console.log('C',m.text())});
await pg.goto('file://'+path.join(__dirname,'render/stage.html'),{waitUntil:'load'});
await pg.waitForFunction('window.R&&window.R.FILM');
const info=await pg.evaluate(()=>({film:R.FILM,dur:R.FILM_DUR,cues:R.cues()}));
console.log(JSON.stringify(info,null,1));
const ts=process.argv.slice(2).map(Number);
for(const t of ts){
  await pg.evaluate(t=>R.render('FILM',t),t);
  const b64=await pg.evaluate(()=>document.getElementById('cv').toDataURL('image/png').slice(22));
  fs.writeFileSync(path.join(__dirname,'out','f_'+t+'.png'),Buffer.from(b64,'base64'));
}
await b.close();
})();
