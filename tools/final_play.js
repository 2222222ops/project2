const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files','--mute-audio']});
const pg=await b.newPage();
await pg.setViewport({width:1440,height:1000,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
pg.on('console',m=>{if(m.type()==='error')errs.push('C:'+m.text())});
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html')+'?debug=1',{waitUntil:'load'});
await sleep(1500);
await pg.click('#go');
const st=()=>pg.evaluate(()=>({t:+window.__W__.film.currentTime.toFixed(2),
  qte:!!(window.__W__.qte&&!window.__W__.qte.resolved),
  sub:document.querySelector('#sub').textContent,
  chap:document.querySelector('#chap').textContent,
  done:document.querySelector('#again').classList.contains('on')}));
let press=[];
const marks=[3.0,6.5,9.0,13.5,16.9,19.5,22.5,26.6,29.7,33.0,37.5];
let mi=0;
for(let i=0;i<700;i++){
  const s=await st();
  if(s.qte){
    const k=await pg.evaluate(()=>document.querySelector('#kk').textContent);
    await sleep(150);
    const key=k==='←'?'ArrowLeft':k==='↑'?'ArrowUp':k==='→'?'ArrowRight':'ArrowDown';
    await pg.keyboard.press(key); press.push(key+'@'+s.t);
  }
  if(mi<marks.length && s.t>=marks[mi]){ await pg.screenshot({path:'out/p_'+marks[mi]+'.png'}); mi++; }
  if(s.done){ console.log('演完 at', s.t); break; }
  await sleep(100);
}
const end=await st();
console.log('end', JSON.stringify(end));
console.log('press', press.join(' '));
console.log('errs', errs.length?errs.slice(0,3):'none');
await pg.screenshot({path:'out/p_end.png'});
await b.close();
})();
