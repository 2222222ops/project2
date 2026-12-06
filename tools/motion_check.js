/**
 * 动作检查：逐帧算相邻两帧的差异，画出"动作能量"曲线。
 * 曲线长时间贴地 = 人没动；尖峰过高 = 跳帧。
 */
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "out");

function readPng(file) {
  // 用 sharp 太重，这里直接调 ffmpeg 转 raw
  return null;
}

const { execFileSync } = require("child_process");

function frames(dir) {
  return fs.readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
}

const shots = fs
  .readdirSync(OUT)
  .filter((d) => fs.statSync(path.join(OUT, d)).isDirectory() && frames(path.join(OUT, d)).length > 4);

const report = {};
for (const s of shots) {
  const dir = path.join(OUT, s);
  const fs2 = frames(dir);
  // 一次解码整段为小尺寸灰度 raw，再逐帧算差
  const raw = execFileSync(
    "ffmpeg",
    ["-loglevel", "error", "-i", path.join(dir, "f%04d.png"), "-vf", "scale=250:155,format=gray", "-f", "rawvideo", "-"],
    { maxBuffer: 1 << 28 }
  );
  const W = 250, H = 155, N = W * H;
  const cnt = Math.floor(raw.length / N);
  const diff = [];
  for (let i = 1; i < cnt; i++) {
    let d = 0;
    for (let k = 0; k < N; k++) d += Math.abs(raw[i * N + k] - raw[(i - 1) * N + k]);
    diff.push(d / N);
  }
  const f30 = (i) => (i / 30).toFixed(2);
  // 找最长的"几乎不动"区间
  let best = { len: 0, from: 0 };
  let run = 0;
  for (let i = 0; i < diff.length; i++) {
    if (diff[i] < 0.35) { run++; if (run > best.len) best = { len: run, from: i - run + 1 }; }
    else run = 0;
  }
  const max = Math.max(...diff);
  const maxAt = diff.indexOf(max);
  report[s] = {
    frames: cnt,
    dur: (cnt / 30).toFixed(2),
    maxDiff: +max.toFixed(2),
    maxAt: f30(maxAt),
    still: { frames: best.len, at: f30(best.from), sec: +(best.len / 30).toFixed(2) },
    avg: +(diff.reduce((a, b) => a + b, 0) / diff.length).toFixed(2),
    curve: diff,
  };
}

/* 输出 ASCII 曲线，一眼看节奏 */
for (const k in report) {
  const r = report[k];
  console.log(`\n${k}  ${r.dur}s  平均 ${r.avg}  峰值 ${r.maxDiff}@${r.maxAt}s  最长静止 ${r.still.sec}s@${r.still.at}s`);
  const rows = 6;
  const cols = Math.min(78, r.curve.length);
  const step = r.curve.length / cols;
  const bars = [];
  for (let c = 0; c < cols; c++) {
    let v = 0;
    for (let i = Math.floor(c * step); i < Math.floor((c + 1) * step); i++) v = Math.max(v, r.curve[i] || 0);
    bars.push(v);
  }
  const peak = Math.max(...bars, 0.001);
  for (let row = rows; row >= 1; row--) {
    let line = "";
    for (const b of bars) line += b / peak >= row / rows ? "#" : " ";
    console.log("  |" + line);
  }
  console.log("  +" + "-".repeat(cols) + `  0 → ${r.dur}s`);
}
fs.writeFileSync(path.join(OUT, "motion.json"), JSON.stringify(report, null, 1));
