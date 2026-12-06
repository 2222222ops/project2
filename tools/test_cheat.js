const path=require("path"),puppeteer=require('puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files']});
const pg=await b.newPage(); await pg.setViewport({width:1280,height:1000});
await pg.goto('file://'+path.resolve(__dirname,'../games/papercut.html?debug=1'),{waitUntil:'load'});
await sleep(600);
const toPage=(x,y)=>pg.evaluate((x,y)=>{const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/560)*r.height};},x,y);

// 眼睛洞圆心（内部坐标）
const c=await pg.evaluate(()=>{const l=window.__P__.lines[1];let sx=0,sy=0;l.forEach(p=>{sx+=p.x;sy+=p.y;});
  return {x:sx/l.length,y:sy/l.length,n:l.length};});
console.log('眼睛洞心:',c.x.toFixed(0),c.y.toFixed(0),'点数',c.n);

const rate=async()=>pg.evaluate(()=>window.__P__.lines.map(l=>Math.round(l.filter(p=>p.done).length/l.length*100)));
console.log('初始:',(await rate()).join('%/'));

// 在圆心附近乱点 20 下
for(let i=0;i<20;i++){
  const q=await toPage(c.x+(Math.random()-0.5)*6, c.y+(Math.random()-0.5)*6);
  await pg.mouse.click(q.x,q.y);
}
console.log('圆心点 20 下后:',(await rate()).join('%/'));

// 在圆心画一个小圈（半径 40% 洞半径）
const r0=await pg.evaluate(()=>window.__P__.lines[1].holeR*0.4);
let first=true;
for(let i=0;i<=40;i++){
  const a=i/40*Math.PI*2;
  const q=await toPage(c.x+Math.cos(a)*r0, c.y+Math.sin(a)*r0);
  if(first){await pg.mouse.move(q.x,q.y);await pg.mouse.down();first=false;}
  else await pg.mouse.move(q.x,q.y,{steps:1});
}
await pg.mouse.up();
console.log('再沿小圈(40%半径)绕一周:',(await rate()).join('%/'));
await b.close();
})();
