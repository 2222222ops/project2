const path=require('path'),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
const pg=await b.newPage(); await pg.setViewport({width:1280,height:1000,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
pg.on('console',m=>{if(m.type()==='error')errs.push('C:'+m.text());});
await pg.goto('file://'+path.resolve(__dirname,'../games/papercut.html?debug=1'),{waitUntil:'load'});
await sleep(600);

const toPage=(x,y)=>pg.evaluate((x,y)=>{const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/560)*r.height};},x,y);
const state=()=>pg.evaluate(()=>({ready:window.__P__.ready, dis:document.getElementById('unfoldBtn').disabled,
  label:document.getElementById('unfoldBtn').textContent, hint:document.getElementById('hint').textContent,
  pct: window.__P__.total ? Math.round(window.__P__.lines.reduce((s,l)=>s+l.filter(p=>p.done).length,0)/window.__P__.total*100) : -1}));

// 沿猫的轮廓剪，但先只剪一半
await pg.evaluate(()=>window.__P__.setTemplate('cat'));
await sleep(300);
const pts = await pg.evaluate(()=>window.__P__.lines[0].map(p=>({x:p.x,y:p.y})));
const half = Math.floor(pts.length*0.5);
let first=true;
for (const p of pts.slice(0,half)) {
  const q=await toPage(p.x,p.y);
  if(first){await pg.mouse.move(q.x,q.y);await pg.mouse.down();first=false;}
  else await pg.mouse.move(q.x,q.y,{steps:1});
}
await pg.mouse.up(); await sleep(350);
console.log('剪一半:', JSON.stringify(await state()));
await pg.screenshot({path:'out/pc_half.png'});

// 剪完剩下的一半
first=true;
for (const p of pts.slice(half)) {
  const q=await toPage(p.x,p.y);
  if(first){await pg.mouse.move(q.x,q.y);await pg.mouse.down();first=false;}
  else await pg.mouse.move(q.x,q.y,{steps:1});
}
await pg.mouse.up(); await sleep(400);
console.log('剪完  :', JSON.stringify(await state()));

// 点展开
await pg.click('#unfoldBtn');
await sleep(1800);
console.log('展开后:', JSON.stringify(await state()));
const el = await pg.$(".canvas-box"); await el.screenshot({path:'out/pc_open2.png'});

// 换一个模板，检查状态是否重置
await pg.click('#pick button[data-t="flower"]');
await sleep(500);
console.log('换团花:', JSON.stringify(await state()));
console.log('报错:', errs.length?errs:'无');
await b.close();
})();
