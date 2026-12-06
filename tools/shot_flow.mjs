import path from 'path';
import {fileURLToPath} from 'url';
import puppeteer from 'puppeteer-core';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu','--allow-file-access-from-files']});
const pg=await b.newPage(); await pg.setViewport({width:1280,height:1180,deviceScaleFactor:2});
await pg.goto('file://'+path.resolve(__dirname,'../games/tiedye.html'),{waitUntil:'load'});
await sleep(700);
const toPage=async(x,y)=>pg.evaluate((x,y)=>{const cv=document.getElementById('cv'),r=cv.getBoundingClientRect();
  return {x:r.left+(x/1000)*r.width, y:r.top+(y/620)*r.height};},x,y);
const tap=async(x,y)=>{const q=await toPage(x,y);await pg.mouse.move(q.x,q.y);await pg.mouse.down();await sleep(50);await pg.mouse.up();await sleep(110);};
const shot=async(n)=>{await (await pg.$('#cv')).screenshot({path:path.join(__dirname,'out',n)});};

// 1 扎
await pg.evaluate(()=>[...document.querySelectorAll('#tabs button')][1].click());
await sleep(120);
await tap(300,240); await tap(600,210); await tap(480,400); await tap(760,400);
await sleep(300); await shot('flow1.png');

// 2 染（浸两次）
await pg.evaluate(()=>document.getElementById('actToDye').click()); await sleep(400);
await pg.evaluate(()=>document.getElementById('actDip').click()); await sleep(1400);
await pg.evaluate(()=>document.getElementById('actDip').click()); await sleep(1400);
await shot('flow2.png');

// 3 拆线中
await pg.evaluate(()=>document.getElementById('actUntie').click()); await sleep(420);
await shot('flow3.png');

// 4 成品
await sleep(2000); await shot('flow4.png');
await b.close();
