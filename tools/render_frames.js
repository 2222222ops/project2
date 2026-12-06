const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const HERE = __dirname;
const OUT = path.join(HERE, "out");
const FPS = 30;
const DPR = 1.6;

const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => fs.existsSync(p));

async function main() {
  const args = process.argv.slice(2);
  const mode = args[0] || "all";
  fs.mkdirSync(OUT, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--allow-file-access-from-files", "--font-render-hinting=none"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 620, deviceScaleFactor: DPR });
  page.on("console", (m) => { if (m.type() === "error") console.error("PAGE:", m.text()); });
  page.on("pageerror", (e) => console.error("ERR:", e.message));
  await page.goto("file://" + path.join(HERE, "render/stage.html"), { waitUntil: "load" });
  await page.waitForFunction("window.R && window.R.shots", { timeout: 15000 });

  const list = await page.evaluate(() => window.R.list());
  console.log("分镜：", list.map((s) => s.name + "(" + s.dur + "s)").join(" "));

  if (mode === "test") {
    const name = args[1] || list[0].name;
    const t = parseFloat(args[2] || "1");
    await page.evaluate((n, tt) => window.R.render(n, tt), name, t);
    const b64 = await page.evaluate(() => document.getElementById("cv").toDataURL("image/png").slice(22));
    const f = path.join(OUT, "test.png");
    fs.writeFileSync(f, Buffer.from(b64, "base64"));
    console.log("已出图：", f);
    await browser.close();
    return;
  }

  if (mode === "film") {
    const info = await page.evaluate(() => ({ dur: window.R.FILM_DUR }));
    const dir = path.join(OUT, "film");
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const n = Math.round(info.dur * FPS);
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      await page.evaluate((tt) => window.R.render("FILM", tt), i / FPS);
      const b64 = await page.evaluate(() => document.getElementById("cv").toDataURL("image/png").slice(22));
      fs.writeFileSync(path.join(dir, "f" + String(i).padStart(4, "0") + ".png"), Buffer.from(b64, "base64"));
      if (i % 60 === 0) process.stdout.write("\r  film " + i + "/" + n + "  ");
    }
    console.log("\r  film 完成 " + n + " 帧，" + ((Date.now() - t0) / 1000).toFixed(0) + "s      ");
    await browser.close();
    return;
  }

  const only = args[0] === "one" ? args[1] : null;
  for (const s of list) {
    if (only && s.name !== only) continue;
    const dir = path.join(OUT, s.name);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const n = Math.round(s.dur * FPS);
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      await page.evaluate((nm, tt) => window.R.render(nm, tt), s.name, i / FPS);
      const b64 = await page.evaluate(() => document.getElementById("cv").toDataURL("image/png").slice(22));
      fs.writeFileSync(path.join(dir, "f" + String(i).padStart(4, "0") + ".png"), Buffer.from(b64, "base64"));
      if (i % 30 === 0) process.stdout.write("\r  " + s.name + " " + i + "/" + n);
    }
    console.log("\r  " + s.name + " 完成 " + n + " 帧，" + ((Date.now() - t0) / 1000).toFixed(0) + "s      ");
  }
  await browser.close();
  console.log("全部渲染完成");
}

main().catch((e) => { console.error(e); process.exit(1); });
