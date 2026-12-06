const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
const pg=await b.newPage(); await pg.setViewport({width:1366,height:860,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
pg.on('console',m=>{if(m.type()==='error')errs.push('C:'+m.text());});
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html?debug=1'),{waitUntil:'load'});
await sleep(1100); await pg.click('#go'); await sleep(800);

const st=await pg.evaluate(()=>{const f=window.__W__.film;return{muted:f.muted,vol:f.volume,dur:f.duration,rs:f.readyState};});
console.log('音轨:',JSON.stringify(st));

const open=()=>pg.evaluate(()=>{const q=window.__W__.qte;return q&&!q.resolved?{key:q.cue.key,at:q.cue.at}:null;});
const t=()=>pg.evaluate(()=>window.__W__.t);

let pressed=[];
for(let i=0;i<300;i++){
  const q=await open();
  if(q){ await sleep(250); console.log(`  闸门 @${(await t()).toFixed(2)}s 按 ${q.key}`); await pg.keyboard.press(q.key); pressed.push(q.key); await sleep(300); }
  const ct=await t();
  if(ct>37.3) break;
  await sleep(120);
}
const fin=await t();
await sleep(1200);
console.log('结束 t=',fin.toFixed(2),'按过:',pressed.join(','),'报错:',errs.length?errs:'无');
await pg.screenshot({path:'out/final_audio.png'});
await b.close();
})();
