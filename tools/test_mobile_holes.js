const path = require("path");
const puppeteer = require("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--allow-file-access-from-files"],
  });
  const pg = await b.newPage();
  await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));

  await pg.goto("file://" + path.resolve(__dirname, "../games/papercut.html?debug=1"), { waitUntil: "load" });
  await sleep(800);
  await pg.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  await sleep(300);

  const info = await pg.evaluate(() => {
    const r = document.getElementById("cv").getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height) };
  });
  console.log("画布显示:", JSON.stringify(info), "| 1 内部单位 =", (info.w / 1000).toFixed(2), "px");

  const lines = await pg.evaluate(() =>
    window.__P__.lines.map((l) => ({
      closed: !!l.closed,
      name: l.name,
      pts: l.map((p) => ({ x: p.x, y: p.y })),
    }))
  );

  // 洞在屏幕上的直径
  for (const l of lines) {
    if (!l.closed) continue;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of l.pts) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    const k = info.w / 1000;
    console.log(`  ${l.name}: 屏幕尺寸 ${Math.round((x1 - x0) * k)} x ${Math.round((y1 - y0) * k)} px`);
  }

  const toPage = (x, y) =>
    pg.evaluate((x, y) => {
      const cv = document.getElementById("cv");
      const r = cv.getBoundingClientRect();
      return { x: r.left + (x / 1000) * r.width, y: r.top + (y / 560) * r.height };
    }, x, y);

  // 模拟手指：偏 ±5px 抖动
  async function trace(pts, jitter) {
    let first = true;
    for (const p of pts) {
      const q = await toPage(p.x + (Math.random() - 0.5) * jitter, p.y + (Math.random() - 0.5) * jitter);
      if (first) { await pg.mouse.move(q.x, q.y); await pg.mouse.down(); first = false; }
      else await pg.mouse.move(q.x, q.y, { steps: 1 });
    }
    await pg.mouse.up();
    await sleep(100);
  }

  for (const [i, jit] of [[0, 3], [1, 3], [2, 3]]) {
    await trace(lines[i].pts, jit);
    const st = await pg.evaluate(() => ({
      rates: window.__P__.lines.map((l) => Math.round((l.filter((p) => p.done).length / l.length) * 100)),
      ready: window.__P__.ready,
    }));
    console.log(`剪完第 ${i + 1} 条（抖动 ±${jit}px）→ 各线 ${st.rates.join("%/")}%  ready=${st.ready}`);
  }

  await pg.screenshot({ path: "out/pc_m_guide.png" });
  console.log("报错:", errs.length ? errs : "无");
  await b.close();
})();
