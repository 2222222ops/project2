const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
const pg=await b.newPage();
await pg.setViewport({width:1366,height:860,deviceScaleFactor:1});
const errs=[];
pg.on('pageerror',e=>errs.push(e.message));
pg.on('console',m=>{ if(m.type()==='error') errs.push('C:'+m.text()); });
await pg.goto('file://'+path.resolve(__dirname,'../games/puppet.html?debug=1'),{waitUntil:'load'});
await sleep(1200);
await pg.click('#go');
const qteOn=()=>pg.evaluate(()=>document.querySelector('#qte').classList.contains('on'));
const cur=()=>pg.evaluate(()=>window.__W__?window.__W__.cur:'?');
async function waitQte(to=9000){const t0=Date.now();while(Date.now()-t0<to){if(await qteOn())return true;await sleep(50);}return false;}
const seq=[];
async function watch(ms,label){const t0=Date.now();while(Date.now()-t0<ms){seq.push(await cur());await sleep(200);}}
await watch(5200,'01');
console.log('第一折后:',await cur());
await waitQte(); await sleep(260); await pg.keyboard.press('ArrowLeft');
await watch(4600,'04');
console.log('闪避后:',await cur());
await waitQte(); await sleep(260); await pg.keyboard.press('ArrowUp');
await watch(4600,'07');
console.log('跃起后:',await cur());
await watch(8000,'end');
console.log('结尾:',await cur());
await pg.screenshot({path:'out/final_end.png'});
const uniq=[...new Set(seq)];
console.log('经过的段落:',uniq.join(' → '));
console.log('报错:', errs.length? errs.join(' | ') : '无');
await b.close();
})();
