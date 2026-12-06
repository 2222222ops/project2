const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files','--mute-audio']});
const pg=await b.newPage();
await pg.setViewport({width:1366,height:900,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
pg.on('console',m=>{if(m.type()==='error')errs.push('C:'+m.text())});
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html?debug=1'),{waitUntil:'load'});
await sleep(1200);
await pg.screenshot({path:'out/t_cover.png'});
await pg.click('#go');
const st=()=>pg.evaluate(()=>({t:window.__W__.film.currentTime, qte:!!(window.__W__.qte&&!window.__W__.qte.resolved), sub:document.querySelector('#sub').textContent, on:document.querySelector('#sub').classList.contains('on'), chap:document.querySelector('#chap').textContent, paused:window.__W__.film.paused}));
async function shot(ms,name){await sleep(ms);await pg.screenshot({path:'out/t_'+name+'.png'});console.log(name,JSON.stringify(await st()));}
await shot(2500,'wine');
await shot(3000,'talk');
await shot(4500,'road');
// 等到 QTE
for(let i=0;i<200;i++){const s=await st();if(s.qte)break;await sleep(80);}
console.log('QTE at', JSON.stringify(await st()));
await pg.screenshot({path:'out/t_qte.png'});
await pg.keyboard.press('ArrowLeft');
await sleep(300);
console.log('after hit', JSON.stringify(await st()));
await sleep(900); await pg.screenshot({path:'out/t_dodge.png'});
// 第二处：故意不按，看失败分支
for(let i=0;i<300;i++){const s=await st();if(s.qte)break;await sleep(80);}
console.log('QTE2 at', JSON.stringify(await st()));
await pg.screenshot({path:'out/t_qte2.png'});
// 等它自己超时
await sleep(2200);
console.log('miss ->', JSON.stringify(await st()));
await pg.screenshot({path:'out/t_fail.png'});
await sleep(3200);
console.log('back ->', JSON.stringify(await st()));
await pg.screenshot({path:'out/t_back.png'});
console.log('errs', errs.length?errs.slice(0,3):'none');
await b.close();
})();
