/* ============================================
   拾遗 · 共用逻辑
   八种非遗 · 八种玩法
   ============================================ */

const STORE_KEY = "shiyi.progress.v1";

/** 八种非遗的数据定义 */
const ITEMS = [
  {
    id: "puppet",
    no: "其一",
    name: "皮影戏",
    cat: "传统戏剧",
    file: "games/puppet.html",
    glow: "rgba(214, 138, 46, .38)",
    desc: "整折《武松打虎》拍成了一条片子，连着演：先在冈下喝三碗酒，再上冈，虎才出来。中间两处要按键，按对了戏顺着走，按慢了这一扑从头再来。",
    tags: ["一镜到底", "互动影戏", "配乐"],
    learned: "你替武松躲过了虎的那两扑",
  },
  {
    id: "papercut",
    no: "其二",
    name: "剪纸",
    cat: "传统美术",
    file: "games/papercut.html",
    glow: "rgba(200, 66, 47, .42)",
    desc: "五个样子随你挑。外轮廓要自己走，眼睛、鼻子这些孔也要自己绕着剪一圈——剪透了才掉下来。",
    tags: ["五种图案", "自己挖孔", "对称展开"],
    learned: "折一次，就多一倍的花",
  },
  {
    id: "tiedye",
    no: "其三",
    name: "扎染",
    cat: "传统技艺",
    file: "games/tiedye.html",
    glow: "rgba(30, 80, 120, .55)",
    desc: "白布上自己缝：可以照五种老花稿扎，也可以随手画圈、画线。缝完一抽，布缩成疙瘩。十口染缸，蓝、红、黄、紫、黑，可以整幅泡，也可以半幅蘸——蓝上叠黄转绿，蓝上叠红转紫。出缸是黄绿的，氧化才转色。拆线那一下，花才露出来。",
    tags: ["自由扎 / 照花稿", "十缸套色", "出缸氧化", "拆线见花"],
    learned: "留白不是没染上，是你扎住了",
  },
  {
    id: "movable",
    no: "其四",
    name: "活字印刷",
    cat: "传统技艺",
    file: "games/movable.html",
    glow: "rgba(120, 96, 60, .45)",
    desc: "字是反的，印出来才是正的。拣字、排版、刷墨、覆纸。",
    tags: ["拖拽拣字", "反字拓印"],
    learned: "你排的这一版，字反着看，印出来才对",
  },
  {
    id: "bianzhong",
    no: "其五",
    name: "编钟",
    cat: "传统音乐",
    file: "games/bianzhong.html",
    glow: "rgba(90, 130, 120, .5)",
    desc: "敲一下，一个钟能响两个音。听两千四百年前的音阶。",
    tags: ["敲击演奏", "声波渲染"],
    learned: "一钟双音，两千四百年前就调准了",
  },
  {
    id: "mortise",
    no: "其六",
    name: "榫卯",
    cat: "传统技艺",
    file: "games/mortise.html",
    glow: "rgba(160, 110, 60, .45)",
    desc: "不用一根钉子。凸出来的叫榫，凹进去的叫卯，咬上就散不开。",
    tags: ["拖拽拼装", "结构判定"],
    learned: "榫与卯，一块木头认出了另一块",
  },
  {
    id: "kite",
    no: "其七",
    name: "潍坊风筝",
    cat: "传统技艺",
    file: "games/kite.html",
    glow: "rgba(120, 160, 200, .45)",
    desc: "扎骨架、糊纸、拴提线。做完了，得看它敢不敢飞。",
    tags: ["物理试飞", "风力模拟"],
    learned: "提线拴对位置，风才肯托住它",
  },
  {
    id: "lion",
    no: "其八",
    name: "醒狮",
    cat: "传统舞蹈",
    file: "games/lion.html",
    glow: "rgba(201, 162, 39, .42)",
    desc: "鼓点一起，狮子就得跳。站起身挥动手臂，把它舞起来。",
    tags: ["摄像头体感", "鼓点音效"],
    learned: "狮子不看路，看你",
  },
];

/* ---------- 进度存取 ---------- */
function getProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
  } catch (e) {
    return {};
  }
}

function markDone(id) {
  const p = getProgress();
  p[id] = Date.now();
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(p));
  } catch (e) {}
}

function isDone(id) {
  return !!getProgress()[id];
}

/* ---------- 完成提示 ---------- */
function showDoneToast(item, nextItem) {
  const old = document.querySelector(".done-toast");
  if (old) old.remove();

  const el = document.createElement("div");
  el.className = "done-toast";
  el.innerHTML = `
    <span class="mark">✓</span>
    <span class="txt">「${item.name}」已完成
      <small>${item.learned || "回到封面，挑下一个"}</small>
    </span>
    <a href="${nextItem ? nextItem.file : "../index.html"}">
      ${nextItem ? "下一个 · " + nextItem.name : "回到封面"} →
    </a>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));

  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 600);
  }, 7000);
}

/** 统一的通关处理：写进度 + 提示 + 可选音效 */
function completeGame(id, opts = {}) {
  markDone(id);
  const idx = ITEMS.findIndex((i) => i.id === id);
  const next = idx >= 0 && idx < ITEMS.length - 1 ? ITEMS[idx + 1] : null;
  const item = ITEMS.find((i) => i.id === id) || { name: id };

  if (opts.silent !== true) AudioKit.gong(1.6, 0.28);

  setTimeout(() => {
    showDoneToast({ name: item.name, learned: item.learned }, next);
  }, opts.delay || 850);
}

/* ---------- 首页渲染 ---------- */
function renderHome() {
  const grid = document.getElementById("grid");
  if (!grid) return;

  const done = getProgress();

  grid.innerHTML = ITEMS.map((it) => `
    <a class="card ${done[it.id] ? "done" : ""}"
       href="${it.file}"
       style="--glow:${it.glow}">
      <div class="card-top">
        <span class="card-no">${it.no}</span>
        <span class="card-cat">${it.cat}</span>
      </div>
      <h3>${it.name}</h3>
      <p>${it.desc}</p>
      <div class="card-foot">
        ${it.tags.map((t) => `<span class="tag">${t}</span>`).join("")}
      </div>
    </a>
  `).join("");

  const count = Object.keys(done).filter((k) => ITEMS.some((i) => i.id === k)).length;
  const el = document.getElementById("doneCount");
  if (el) el.textContent = count;
  const total = document.getElementById("totalCount");
  if (total) total.textContent = ITEMS.length;
}

/* ---------- 工具：简易音效（WebAudio 合成，零音频资源） ---------- */
const AudioKit = (() => {
  let ctx = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function drum(freq = 110, dur = 0.28, gain = 0.5) {
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq * 2.4, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(freq * 0.55, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  }

  function gong(dur = 1.8, gain = 0.32) {
    const c = ensure();
    if (!c) return;
    const freqs = [196, 293.7, 392, 587.3, 784];
    freqs.forEach((f, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sine";
      o.frequency.value = f * (1 + Math.random() * 0.004);
      g.gain.setValueAtTime(gain / (i + 1.6), c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur);
    });
  }

  function pluck(freq = 440, dur = 0.9, gain = 0.26) {
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    const f = c.createBiquadFilter();
    o.type = "triangle";
    o.frequency.value = freq;
    f.type = "lowpass";
    f.frequency.setValueAtTime(3200, c.currentTime);
    f.frequency.exponentialRampToValueAtTime(600, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(f).connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }

  /** 钟：两个分音叠加，模拟青铜钟的"一钟双音" */
  function bell(f1 = 261.6, f2 = 329.6, dur = 2.6, gain = 0.3) {
    const c = ensure();
    if (!c) return;
    [f1, f2, f1 * 2.02, f2 * 2.98, f1 * 3.4].forEach((f, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = i < 2 ? "sine" : "triangle";
      o.frequency.value = f;
      const gg = gain / (i * 1.9 + 1.1);
      g.gain.setValueAtTime(gg, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + dur * (1 - i * 0.12));
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur);
    });
  }

  function noise(dur = 0.16, gain = 0.2) {
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = buf;
    f.type = "highpass";
    f.frequency.value = 1400;
    g.gain.value = gain;
    s.connect(f).connect(g).connect(c.destination);
    s.start();
  }

  return { drum, gong, pluck, bell, noise, ensure };
})();

/* 供子页面使用 */
window.ShiYi = { ITEMS, markDone, isDone, showDoneToast, completeGame, AudioKit };
