const path=require("path"),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
const pg=await b.newPage(); await pg.setViewport({width:1280,height:1400});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
pg.on('console',m=>{if(m.type()==='error')errs.push('C:'+m.text());});
await pg.goto('file://'+path.resolve(__dirname,'../games/papercut.html?debug=1'),{waitUntil:'load'});
await sleep(600);

const toPage=(x,y)=>pg.evaluate((x,y)=>{const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/560)*r.height};},x,y);

for (const key of ['cat','butterfly','flower','snow','free']) {
  await pg.evaluate(k=>window.__P__.setTemplate(k), key);
  await sleep(250);
  const lines=await pg.evaluate(()=>window.__P__.lines.map(l=>({closed:!!l.closed,name:l.name,
    pts:l.map(p=>({x:p.x,y:p.y}))})));
  let cut=0;
  for (const l of lines) {
    let first=true;
    for (const p of l.pts) {
      const q=await toPage(p.x+(Math.random()-0.5)*2, p.y+(Math.random()-0.5)*2);
      if(first){await pg.mouse.move(q.x,q.y);await pg.mouse.down();first=false;}
      else await pg.mouse.move(q.x,q.y,{steps:1});
    }
    if(!first){await pg.mouse.up(); cut++;}
    await sleep(80);
  }
  const st=await pg.evaluate(()=>({ready:window.__P__.ready,dis:document.getElementById('unfoldBtn').disabled,
    txt:document.getElementById('unfoldBtn').textContent, meter:document.querySelector('.meter span').textContent}));
  // 自由剪：随便划几刀
  if(key==='free'){
    for(let s=0;s<4;s++){
      let first=true;
      for(let i=0;i<30;i++){
        const a=i/30*Math.PI;
        const q=await toPage(500+Math.cos(a)*(60+s*30), 290+Math.sin(a)*(60+s*30));
        if(first){await pg.mouse.move(q.x,q.y);await pg.mouse.down();first=false;}
        else await pg.mouse.move(q.x,q.y,{steps:1});
      }
      await pg.mouse.up();
    }
    await sleep(200);
  }
  const st2=await pg.evaluate(()=>({ready:window.__P__.ready,dis:document.getElementById('unfoldBtn').disabled}));
  console.log(`${key.padEnd(10)} 线${lines.length} 剪${cut}  ready=${st2.ready} 禁用=${st2.dis} 进度=${st.meter}`);
  if(!st2.dis){
    await pg.click('#unfoldBtn');
    let ok=false;
    for(let i=0;i<40;i++){await sleep(150);
      const t=await pg.evaluate(()=>document.getElementById('unfoldBtn').textContent);
      if(t==='已展开'){ok=true;break;}}
    const el=await pg.$(".canvas-box"); await el.screenshot({path:`out/all_${key}.png`});
    console.log(`           展开${ok?'完成':'未完成!'} 用时约 ${((40-0)*0.15).toFixed(1)}s 内`);
  }
}
console.log('报错:', errs.length?errs:'无');
await b.close();
})();
