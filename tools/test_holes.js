const path = require("path");
const puppeteer = require("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--allow-file-access-from-files",
           "--autoplay-policy=no-user-gesture-required"],
  });
  const pg = await b.newPage();
  await pg.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 1 });
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  pg.on("console", (m) => { if (m.type() === "error") errs.push("C:" + m.text()); });

  await pg.goto("file://" + path.resolve(__dirname, "../games/papercut.html?debug=1"), {
    waitUntil: "load",
  });
  await sleep(600);

  const KEY = process.argv[2] || "cat";
  await pg.evaluate((k) => window.__P__.setTemplate(k), KEY);
  await sleep(300);
  console.log("模板:", KEY);

  const toPage = (x, y) =>
    pg.evaluate((x, y) => {
      const cv = document.getElementById("cv");
      const r = cv.getBoundingClientRect();
      return { x: r.left + (x / 1000) * r.width, y: r.top + (y / 560) * r.height };
    }, x, y);

  const state = () =>
    pg.evaluate(() => ({
      ready: window.__P__.ready,
      dis: document.getElementById("unfoldBtn").disabled,
      btn: document.getElementById("unfoldBtn").textContent,
      hint: document.getElementById("hint").textContent,
      rates: window.__P__.lines.map((l) => ({
        name: l.name || "轮廓",
        closed: !!l.closed,
        pct: Math.round((l.filter((p) => p.done).length / l.length) * 100),
      })),
    }));

  // 沿一条线真实拖动鼠标
  async function trace(pts, jitter = 0) {
    let first = true;
    for (const p of pts) {
      const q = await toPage(p.x + (Math.random() - 0.5) * jitter, p.y + (Math.random() - 0.5) * jitter);
      if (first) { await pg.mouse.move(q.x, q.y); await pg.mouse.down(); first = false; }
      else await pg.mouse.move(q.x, q.y, { steps: 1 });
    }
    await pg.mouse.up();
    await sleep(120);
  }

  const lines = await pg.evaluate(() =>
    window.__P__.lines.map((l) => ({
      closed: !!l.closed,
      name: l.name || "",
      pts: l.map((p) => ({ x: p.x, y: p.y })),
    }))
  );
  console.log("线数:", lines.length, "| 各线点数:", lines.map((l) => l.pts.length).join("/"));

  // ① 只剪外轮廓，洞一刀不碰
  await trace(lines[0].pts, 1.5);
  console.log("① 只剪外轮廓 →", JSON.stringify(await state()));
  await pg.screenshot({ path: `out/pc_guide_${KEY}.png` });

  // ② 绕眼睛剪一圈（故意不闭合，差一点）
  await trace(lines[1].pts.slice(0, Math.floor(lines[1].pts.length * 0.55)), 1.5);
  console.log("② 眼睛剪一半 →", JSON.stringify(await state()));

  // ③ 眼睛补齐
  await trace(lines[1].pts, 1.5);
  console.log("③ 眼睛剪满 →", JSON.stringify(await state()));

  // ④ 耳朵剪满
  await trace(lines[2].pts, 1.5);
  const s4 = await state();
  console.log("④ 耳朵剪满 →", JSON.stringify(s4));

  if (s4.dis) {
    console.log("!! 全部剪完按钮仍是灰的");
    await b.close();
    return;
  }

  await pg.click("#unfoldBtn");
  await sleep(430);
  const el0 = await pg.$(".canvas-box");
  await el0.screenshot({ path: `out/pc_fall_${KEY}.png` });
  await sleep(1400);
  const el = await pg.$(".canvas-box");
  await el.screenshot({ path: `out/pc_holes_${KEY}.png` });

  const after = await pg.evaluate(() => ({
    solved: document.getElementById("unfoldBtn").textContent,
    hint: document.getElementById("hint").textContent,
  }));
  console.log("展开后:", JSON.stringify(after), "| 报错:", errs.length ? errs : "无");
  await b.close();
})();
