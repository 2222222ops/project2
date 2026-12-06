  /* ================================================================
     【离线渲染驱动】把整台戏拆成一段一段的胶片，用关键帧逐帧画出来，
     再由 ffmpeg 编码成 mp4。网页端只负责播放 + 按键分支。

     动作全部是"姿势—时间"关键帧，不是弹簧。
     皮影的手感是：先顿一下 → 三四帧一把甩过去 → 定相不动。
     ================================================================ */

  const E = {
    lin: (k) => k,
    out: (k) => 1 - Math.pow(1 - k, 3),
    snap: (k) => 1 - Math.pow(1 - k, 5),
    in: (k) => k * k * k,
    io: (k) => k * k * (3 - 2 * k),
  };
  const cl = (k) => (k < 0 ? 0 : k > 1 ? 1 : k);
  /* 该按键的那两段，是真的按慢镜头拍的：虎扑过来时每一帧都留得住，
     播放时又是 1 倍速，不会掉成 16 帧。 */
  const SLOW = 0.62;

  function mix(a, b, k) {
    const o = {};
    for (const key in a) {
      const va = a[key], vb = b[key];
      if (typeof va === "number") o[key] = va + (vb - va) * k;
      else if (va && typeof va === "object") o[key] = { x: va.x + (vb.x - va.x) * k, y: va.y + (vb.y - va.y) * k };
      else o[key] = k < 0.5 ? va : vb;
    }
    return o;
  }

  function seq(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const span = keys[i][0] - keys[i - 1][0] || 1;
        const e = E[keys[i][2] || "io"](cl((t - keys[i - 1][0]) / span));
        return mix(keys[i - 1][1], keys[i][1], e);
      }
    }
    return keys[keys.length - 1][1];
  }

  /* 带种子的小随机，保证同一帧重复渲染结果一致 */
  function rnd(seed) {
    let s = seed * 9301 + 49297;
    return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  /* ---------- 姿势 ---------- */
  // 肩是分左右的：左肩在 +x 那一侧，所以左手的 x 必须也在 +x 侧，
  // 否则胳膊就得横着从胸前掏过去，看着像一根横杠。
  const own = (x) => (x < 500 ? 1000 - x : x);
  const Q = (hl, hr, fl, fr, hipY, kneeFwd, lean, rod) => ({
    handL: { x: own(hl[0]), y: hl[1] }, handR: { x: hr[0], y: hr[1] },
    footL: { x: fl[0], y: fl[1] }, footR: { x: fr[0], y: fr[1] },
    hipY: hipY || 0, kneeFwd: !!kneeFwd, lean: lean || 0,
    rodAng: rod || 0, ox: 0, oy: 0, head: 0,
  });

  const HOLD_R = Q([512, 452], [600, 344], [448, 592], [556, 592], 0, false, 0, 0.30);   // 斜持哨棒
  const STAND = Q([548, 486], [620, 470], [446, 592], [556, 592], 0, false, 0, 0.16);    // 站定
  const BAQUAN = Q([540, 402], [648, 440], [440, 592], [560, 592], 0, false, 0, 0.04);   // 抱拳亮相，棒拄在身侧
  const RAISE = Q([430, 428], [552, 218], [434, 592], [570, 592], 0, false, 0.05, 1.15); // 举棒过顶，棒横在头上
  const STEP1 = Q([418, 466], [592, 392], [398, 592], [556, 592], 0, false, 0, 0.22);    // 迈步（左前）
  const STEP2 = Q([424, 400], [566, 470], [472, 592], [604, 592], 0, false, 0, 0.18);    // 迈步（右前）
  const LOW = Q([436, 456], [568, 448], [428, 596], [558, 596], 40, true, 0.10, 0.42);   // 沉腰待击
  const CHOP = Q([470, 430], [556, 466], [414, 590], [552, 592], 14, false, 0.34, -0.88);// 一棒劈下，棒尖砸向身前
  const CHOP2 = Q([466, 442], [560, 476], [416, 592], [556, 592], 18, false, 0.26, -0.66);
  const BACK = Q([410, 400], [600, 356], [418, 592], [582, 592], 6, false, -0.14, 0.55); // 侧身闪
  const DUCK = Q([452, 428], [560, 420], [430, 596], [556, 596], 48, true, 0.16, 1.20);  // 沉身
  /* 急蹲护顶：虎从头顶掠过时的姿势。蹲得要狠，棒横在头上——这一拍是整折戏最险的地方 */
  const DUCK2 = Q([486, 372], [572, 398], [398, 598], [606, 596], 68, true, 0.34, 1.34);
  const JUMP = Q([436, 392], [572, 384], [438, 566], [560, 566], -10, false, -0.05, 0.95); // 提身跃起
  const JUMP2 = Q([452, 402], [566, 396], [470, 528], [556, 522], -26, false, -0.02, 1.05); // 腾空收腿
  const LAND = Q([480, 430], [566, 452], [404, 594], [600, 594], 62, true, 0.10, 0.55);  // 落地沉身
  /* 让开的那一下：整个人矮下去、横棒护在身前，重心往侧后送 */
  const SIDESTEP = Q([468, 436], [594, 436], [372, 594], [598, 578], 56, true, -0.20, 1.16);
  const STAG = Q([372, 398], [604, 462], [396, 592], [598, 592], 26, false, -0.22, 0.35); // 被撞后仰
  const KNEEL = Q([430, 500], [524, 476], [406, 596], [566, 590], 54, true, 0.26, 0.55); // 半跪
  const SETTLE = Q([456, 404], [640, 444], [434, 592], [566, 592], 4, false, 0.04, 0.28); // 收势
  /* 酒家：伸手取碗 → 端到唇边（头一仰，碗就遮住半张脸，这是皮影的老办法） */
  const REACH = Q([652, 468], [604, 380], [446, 592], [558, 592], 16, false, 0.16, 0.24);
  const SIP = Q([536, 340], [602, 404], [446, 592], [558, 592], 10, false, 0.02, 0.24);
  const SIP2 = Q([540, 328], [602, 408], [446, 592], [558, 592], 12, false, -0.02, 0.24);

  /* 走路：两拍一换，硬切——真皮影就是这么走的 */
  function walk(t, ox0, ox1, t0, t1, rate) {
    const k = cl((t - t0) / (t1 - t0));
    const ox = ox0 + (ox1 - ox0) * E.io(k);
    const ph = Math.floor((t - t0) / rate) % 2 === 0;
    const bob = Math.sin(((t - t0) / rate) * Math.PI) * 3;
    const p = ph ? STEP1 : STEP2;
    return { ...p, ox, oy: -bob };
  }

  /* ---------- 画一帧 ---------- */
  /* 摄像机。整条戏是一镜到底，所以 x/y/s 由全局镜头轨道给，
     分段自己的取景会被"锁"掉（CAMLOCK），只剩摇动通过。
     这样段与段之间不会出现镜头跳一下的硬切。 */
  const CAMW = { x: 500, y: 330, s: 1, shake: 0, dark: 0, light: 1 };
  let CAMLOCK = false;
  const CAMV = new Proxy(CAMW, {
    set(o, k, v) {
      if (CAMLOCK && (k === "s" || k === "x" || k === "y")) return true;
      o[k] = v; return true;
    },
  });

  function putPose(p) {
    S.handL = { x: p.handL.x, y: p.handL.y };
    S.handR = { x: p.handR.x, y: p.handR.y };
    S.footL = { x: p.footL.x, y: p.footL.y };
    S.footR = { x: p.footR.x, y: p.footR.y };
    S.hip.y = 432 + (p.hipY || 0);
    S.kneeFwd = !!p.kneeFwd;
    S.torsoAng = -Math.PI / 2 + (p.lean || 0);
    S.rodAng = p.rodAng || 0;
    S.headAng = S.torsoAng - 0.16 + (p.head || 0);
    return solve();
  }

  function stageBase(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.translate(W / 2, H / 2);
    ctx.scale(CAMV.s, CAMV.s);
    ctx.translate(-CAMV.x, -CAMV.y);
    drawStage();

    /* 灯：顶光一束，随戏走 */
    const g = ctx.createLinearGradient(0, -60, 0, H);
    g.addColorStop(0, "rgba(255,240,205,.20)");
    g.addColorStop(0.55, "rgba(255,225,170,.06)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(300, -40); ctx.lineTo(700, -40);
    ctx.lineTo(880, H); ctx.lineTo(120, H);
    ctx.closePath(); ctx.fill();
  }

  function shakeOff(t, amp) {
    if (!amp) return [0, 0];
    const r = rnd(Math.floor(t * 30) + 7);
    return [(r() - 0.5) * amp, (r() - 0.5) * amp * 0.7];
  }

  function drawPuppetFrame(p, t, o) {
    o = o || {};
    /* 整体走位：ox/oy 是这一拍整个影人被挪出去的距离。
       以前这两个值算出来了却没画，所以按键之后人始终钉在原地。 */
    const OX = p.ox || 0, OY = p.oy || 0;
    ctx.save();
    if (p.flip) {
      /* 皮影的影人是一张皮子，艺人手腕一翻，他就转过身来了 */
      ctx.translate(1000, 0); ctx.scale(-1, 1); ctx.translate(-OX, OY);
    } else {
      ctx.translate(OX, OY);
    }
    const J = putPose(p);
    /* 拉丝：把上一帧的位置浅浅叠一层。动作快了就自然拖出一道虚影，
       这跟"弹簧跟手"的糊不一样，是皮影被人一把甩过去时的那种拖。 */
    if (!o.noSmear && S.prevP && t > S.prevT && t - S.prevT < 0.05) {
      const P0 = S.prevP;
      const pv = putPose(P0);
      const dx = (J.hip.x - pv.hip.x) + ((p.ox || 0) - (P0.ox || 0));
      const dy = (J.hip.y - pv.hip.y) + ((p.oy || 0) - (P0.oy || 0));
      putPose(p);
      if (Math.abs(dx) + Math.abs(dy) > 1.6) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.translate(dx * 0.72, dy * 0.72);
        drawPuppet(pv, true);
        ctx.restore();
      }
    }
    S.prevP = p; S.prevT = t;
    /* 柔和投影：三层错位虚影叠出来的"散光"，比一道死硬的影子像灯箱 */
    const J2 = putPose(p);
    const sh = [[7, 9, 0.20], [13, 16, 0.11], [20, 24, 0.055]];
    for (let i = 0; i < sh.length; i++) {
      ctx.save();
      ctx.translate(sh[i][0], sh[i][1]);
      ctx.globalAlpha = sh[i][2];
      drawPuppet(J2, true);
      ctx.restore();
    }
    drawPuppet(J2, false);
    ctx.restore();
    return J2;
  }

  function dust(t, x, y, n, spread, seed, alpha) {
    const r = rnd(Math.floor(t * 60) + seed);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = r() * spread;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.45;
      const s = 1 + r() * 3;
      ctx.fillStyle = "rgba(255,228,180," + (alpha * (0.25 + r() * 0.6)).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(px, py, s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function spark(t, x, y, n, seed, col) {
    const r = rnd(seed * 31 + 5);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.9 + r() * Math.PI * 1.8;
      const sp = 60 + r() * 210;
      const life = 0.55 + r() * 0.5;
      const age = t;
      if (age > life) continue;
      const k = age / life;
      const px = x + Math.cos(a) * sp * age * (1 - k * 0.6);
      const py = y + Math.sin(a) * sp * age * (1 - k * 0.6) + 260 * age * age;
      ctx.globalAlpha = (1 - k) * 0.95;
      ctx.fillStyle = col || (r() > 0.5 ? "#ffd97a" : "#fff3d0");
      const s = (1.4 + r() * 2.4) * (1 - k * 0.5);
      ctx.beginPath();
      ctx.arc(px, py, s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function vignette(strength) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const v = ctx.createRadialGradient(W / 2, H * 0.46, 180, W / 2, H * 0.5, 720);
    v.addColorStop(0, "rgba(20,8,0,0)");
    v.addColorStop(1, "rgba(16,6,0," + strength + ")");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }

  /* ---------- 道具：景阳冈下的酒家 ---------- */
  /* 皮影的桌子、坛子、幌子都是另扎的"景片"，跟影人一样贴在幕上 */
  const BOWL = { x: 652, y: 468 };
  function wineProps(t, k) {
    k = k === undefined ? 1 : k;
    const sway = Math.sin(t * 1.5) * 0.035;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(-(1 - k) * 560, 0);

    /* 酒旗：一根竹竿挑一面幌子 */
    ctx.save();
    ctx.strokeStyle = "rgba(58,32,12,.92)";
    ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(196, 608); ctx.lineTo(196, 128); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(196, 136); ctx.lineTo(300, 142); ctx.stroke();

    ctx.translate(200, 146);
    ctx.rotate(sway);
    /* 幌面 */
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(92, 4);
    ctx.quadraticCurveTo(88, 120, 96, 244);
    ctx.lineTo(-2, 238);
    ctx.closePath();
    ctx.fillStyle = "rgba(238,222,186,.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(120,32,22,.85)";
    ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, 14); ctx.lineTo(84, 17); ctx.lineTo(80, 224); ctx.lineTo(6, 220);
    ctx.closePath();
    ctx.strokeStyle = "rgba(150,44,30,.55)";
    ctx.lineWidth = 2; ctx.stroke();
    ctx.save();
    ctx.translate(44, 62);
    ctx.fillStyle = "rgba(122,26,18,.95)";
    ctx.font = "58px 'Noto Serif CJK SC', serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("酒", 0, 54);
    ctx.restore();
    ctx.restore();

    /* 桌：一张素案 */
    const T = { x0: 596, x1: 838, y: 476 };
    ctx.save();
    ctx.fillStyle = "rgba(126,82,40,.95)";
    ctx.fillRect(T.x0, T.y, T.x1 - T.x0, 13);
    ctx.strokeStyle = "rgba(48,26,8,.9)"; ctx.lineWidth = 2.6;
    ctx.strokeRect(T.x0, T.y, T.x1 - T.x0, 13);
    ctx.lineWidth = 9; ctx.strokeStyle = "rgba(104,66,30,.95)";
    ctx.beginPath(); ctx.moveTo(T.x0 + 26, T.y + 12); ctx.lineTo(T.x0 + 34, 602); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(T.x1 - 26, T.y + 12); ctx.lineTo(T.x1 - 34, 602); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(48,26,8,.5)";
    ctx.beginPath(); ctx.moveTo(T.x0 + 30, 566); ctx.lineTo(T.x1 - 30, 566); ctx.stroke();
    ctx.restore();

    /* 酒坛 */
    ctx.save();
    ctx.translate(792, 476);
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.bezierCurveTo(-40, -22, -34, -52, -18, -60);
    ctx.lineTo(-14, -68); ctx.lineTo(14, -68); ctx.lineTo(18, -60);
    ctx.bezierCurveTo(34, -52, 40, -22, 26, 0);
    ctx.closePath();
    ctx.fillStyle = "rgba(110,74,42,.96)";
    ctx.fill();
    ctx.strokeStyle = "rgba(42,22,6,.9)"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = "rgba(214,188,140,.9)";
    ctx.beginPath(); ctx.ellipse(0, -68, 15, 5, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = "rgba(42,22,6,.8)"; ctx.stroke();
    ctx.fillStyle = "rgba(150,38,26,.9)";
    ctx.fillRect(-18, -40, 36, 26);
    ctx.restore();

    /* 桌上那只碗：端走之后就不在了，不然画面里会有两只碗 */
    if (!(t > 2.90 && t < 5.20)) drawBowl(BOWL.x, BOWL.y, 0, 1);
    ctx.restore();
  }

  function drawBowl(x, y, rot, k) {
    k = k || 1;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(-24, -2);
    ctx.bezierCurveTo(-21, 15, -10, 20, 0, 20);
    ctx.bezierCurveTo(10, 20, 21, 15, 24, -2);
    ctx.closePath();
    ctx.fillStyle = "rgba(240,232,212,.96)";
    ctx.fill();
    ctx.strokeStyle = "rgba(46,26,10,.9)"; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -2, 24, 7, 0, 0, 6.2832);
    ctx.fillStyle = "rgba(198,74,48,.92)"; ctx.fill();
    ctx.strokeStyle = "rgba(46,26,10,.85)"; ctx.stroke();
    ctx.restore();
  }

  /* ---------- 上冈：满台落叶，风从岭上来 ---------- */
  function leaves(t, n, alpha) {
    const r = rnd(421);
    for (let i = 0; i < n; i++) {
      const sp = 120 + r() * 210;
      const y0 = 60 + r() * 500;
      const x = 1060 - (((t * sp) + i * 231) % 1320);
      const y = y0 + Math.sin((t * 2.2 + i) * 1.6) * 26 + t * 26;
      const rot = t * sp * 0.012 + i;
      const s0 = 7 + r() * 7;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.globalAlpha = (alpha === undefined ? 1 : alpha) * (0.35 + r() * 0.5);
      ctx.fillStyle = "rgba(92,50,16,.95)";
      ctx.beginPath();
      ctx.moveTo(0, -s0);
      ctx.quadraticCurveTo(s0 * 0.9, 0, 0, s0);
      ctx.quadraticCurveTo(-s0 * 0.9, 0, 0, -s0);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- 虎 ---------- */
  function tiger(t, x, pose, shake, yOff, sc) {
    FIGHT.tigerX = x;
    FIGHT.tigerPose = pose;
    FIGHT.shake = shake || 0;
    FIGHT.phase = "warn";
    ctx.save();
    ctx.translate(0, yOff || 0);
    const k = (sc || 1) * 0.78;
    // 伏地的虎得压扁、沉下去，不然四条腿直挺挺站着，像条狗
    const flat = pose === "down" ? 0.64 : 1;
    ctx.translate(500, 566); ctx.scale(k, k * flat); ctx.translate(-500, -566);
    drawTiger(t * 1000);
    ctx.restore();
    FIGHT.phase = "idle";
    FIGHT.shake = 0;
  }

  /* ---------- 字幕（视频里不烧，留给网页盖），这里只画幕布字 ---------- */
  function endCard(t, dur) {
    const k = cl(t / 0.9);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "rgba(10,4,0," + (0.55 * k).toFixed(3) + ")";
    ctx.fillRect(0, 0, W, H);
    /* 竖排片名 */
    const fs = 58, x0 = 782, y0 = 96;
    ctx.globalAlpha = cl((t - 0.5) / 1.1);
    ctx.fillStyle = "#f4d79a";
    ctx.font = "600 " + fs + "px 'Noto Serif CJK SC', serif";
    ctx.textAlign = "center";
    const title = "武松打虎";
    for (let i = 0; i < title.length; i++) {
      ctx.fillText(title[i], x0, y0 + i * (fs + 12));
    }
    /* 落款 */
    ctx.globalAlpha = cl((t - 1.6) / 1.0) * 0.8;
    ctx.font = "22px 'Noto Serif CJK SC', serif";
    ctx.fillStyle = "#e8c48a";
    const sub = ["皮影戏 · 一折", "拿线的人：你"];
    for (let i = 0; i < sub.length; i++) ctx.fillText(sub[i], x0, y0 + 4 * (fs + 12) + 14 + i * 30);
    /* 朱印 */
    const ik = cl((t - 2.6) / 0.5);
    if (ik > 0) {
      ctx.globalAlpha = ik * 0.92;
      ctx.fillStyle = "#a8271c";
      const ix = x0 - 26, iy = y0 + 4 * (fs + 12) + 96;
      ctx.fillRect(ix, iy, 52, 52);
      ctx.globalAlpha = ik;
      ctx.fillStyle = "#f7e6c8";
      ctx.font = "34px 'Noto Serif CJK SC', serif";
      ctx.fillText("完", ix + 26, iy + 41);
    }
    ctx.globalAlpha = 1;
  }

  /* ================= 分镜 ================= */
  const SHOTS = {
    /* 〇 · 景阳冈下，酒家——先喝酒，才有后面那只虎。
       这一段是给"上一秒要酒、下一秒老虎"补的因果。 */
    "00_wine": {
      dur: 7.60,
      draw(t) {
        stageBase(t);
        wineProps(t, 1 - cl((t - 6.86) / 0.70));

        /* 武松：进店 → 抱拳 → 取碗 → 仰头饮 → 抹嘴 → 提棒出门 */
        let p;
        if (t < 1.50) p = walk(t, -560, 46, 0, 1.50, 0.22);
        else if (t < 1.82) p = seq([[1.50, walk(1.50, -560, 46, 0, 1.50, 0.22)], [1.82, { ...STAND, ox: 46 }, "io"]], t);
        else if (t < 2.32) p = seq([[1.82, { ...STAND, ox: 46 }], [2.32, { ...BAQUAN, ox: 46 }, "snap"]], t);
        else if (t < 2.90) p = seq([[2.32, { ...BAQUAN, ox: 46 }], [2.90, { ...REACH, ox: 46 }, "io"]], t);
        else if (t < 3.46) p = seq([[2.90, { ...REACH, ox: 46 }], [3.46, { ...SIP, ox: 46 }, "io"]], t);
        else if (t < 4.60) {
          /* 仰头那一下要慢：皮影喝酒，是靠"头往后倒、碗往上翻"演的 */
          const k = cl((t - 3.46) / 0.36);
          const q = mix(SIP, SIP2, E.io(k));
          p = { ...q, ox: 46, head: (q.head || 0) + Math.sin((t - 3.46) * 2.2) * 0.018 };
        }
        else if (t < 5.06) p = seq([[4.60, { ...SIP2, ox: 46 }], [5.06, { ...REACH, ox: 46 }, "io"]], t);
        else if (t < 5.46) p = seq([[5.06, { ...REACH, ox: 46 }], [5.46, { ...STAND, ox: 46 }, "io"]], t);
        else if (t < 6.14) p = seq([[5.46, { ...STAND, ox: 46 }], [6.14, { ...BAQUAN, ox: 46 }, "snap"]], t);
        else p = seq([[6.14, { ...BAQUAN, ox: 46 }], [6.74, { ...HOLD_R, ox: 46 }, "snap"], [7.60, { ...HOLD_R, ox: 46 }, "io"]], t);

        drawPuppetFrame(p, t, { prevPose: p });

        /* 碗：2.9 秒离桌，跟着左手走；4.7 秒之后放回去。端到唇边时往外一翻 */
        const a = cl((t - 2.90) / 0.26);
        const k = cl((t - 4.72) / 0.40);
        const w = a * (1 - k);
        if (w > 0.001) {
          const hx = S.handL.x + 10, hy = S.handL.y + 8;
          drawBowl(BOWL.x + (hx - BOWL.x) * w, BOWL.y + (hy - BOWL.y) * w,
            -0.50 * Math.sin(cl((t - 3.44) / 0.52) * Math.PI) * w, 0.62);
        }
        if (t < 1.6) dust(t, 500 + p.ox + 20, 592, 4, 36, 5, 0.4);
        vignette(0.44);
      },
    },

    /* 一 · 上冈，抱拳亮相 */
    "01_enter": {
      dur: 4.4,
      qte: null,
      next: "02_raise",
      draw(t) {
        CAMV.s = 1.10 - 0.10 * E.out(cl(t / 4.4));
        CAMV.x = 500; CAMV.y = 336;
        stageBase(t);
        /* 接着酒家那一步往前走：上冈的路是一步一步挪上去的 */
        let p;
        if (t < 0.86) p = walk(t, 46, 6, 0, 0.86, 0.21);
        else if (t < 1.24) p = seq([[0.86, walk(0.86, 46, 6, 0, 0.86, 0.21)], [1.24, { ...STAND, ox: 6 }, "io"]], t);
        else if (t < 1.86) p = seq([[1.24, { ...STAND, ox: 6 }], [1.86, { ...BAQUAN, ox: 6 }, "snap"]], t);
        else p = { ...BAQUAN, ox: 6 };
        /* 亮相后的呼吸与手抖 */
        if (t > 1.86) {
          const b = Math.sin(t * 2.2) * 1.6;
          p = { ...p, handL: { x: p.handL.x + b * 0.5, y: p.handL.y + b }, handR: { x: p.handR.x - b * 0.5, y: p.handR.y + b } };
        }
        if (t > 2.70 && t < 3.18) p = seq([[2.70, { ...BAQUAN, ox: 6 }], [3.18, { ...HOLD_R, ox: 6 }, "snap"]], t);
        else if (t >= 3.18) p = { ...HOLD_R, ox: 6 };
        /* 风起：岭上落叶贴着幕布翻过去 */
        const wind = cl((t - 0.6) / 2.2);
        if (wind > 0) leaves(t, 22, 0.45 + 0.5 * wind);
        drawPuppetFrame(p, t, { prevPose: p });
        if (t < 0.9) dust(t, 500 + p.ox + 20, 592, 5, 42, 3, 0.5);
        /* 虎啸传来那一下：整台幕轻轻一震 */
        if (t > 3.10 && t < 3.50) CAMV.shake = 5 * (1 - (t - 3.10) / 0.40);
        vignette(0.42 + 0.10 * wind);
      },
    },

    /* 二 · 提棒在手 */
    "02_raise": {
      dur: 2.6,
      qte: null,
      next: "03_pounce1",
      draw(t) {
        CAMV.s = 1.10 + 0.02 * Math.sin(t * 1.1);
        CAMV.x = 496; CAMV.y = 316;
        stageBase(t);
        let p;
        if (t < 0.5) p = seq([[0, { ...HOLD_R, ox: 6 }], [0.30, { ...HOLD_R, hipY: 6, ox: 6 }], [0.52, { ...RAISE, ox: 6 }, "snap"]], t);
        else p = { ...RAISE, ox: 6 };
        if (t > 0.52) {
          const b = Math.sin((t - 0.52) * 2.6) * 1.4;
          p = { ...p, handR: { x: p.handR.x + b * 0.6, y: p.handR.y + b }, ox: 6 };
        }
        drawPuppetFrame(p, t, { prevPose: p });
        vignette(0.42);
      },
    },

    /* 三 · 虎自右幕探出，逼到脸前——按键窗口在这里 */
    "03_pounce1": {
      dur: 2.70 / SLOW,
      qte: { start: 1.26 / SLOW, end: 2.42 / SLOW, keys: ["ArrowLeft"], ok: "04_dodge_l", miss: "05_hit" },
      draw(t) {
        t *= SLOW;
        CAMV.s = 1.08;
        CAMV.x = 500 + 16 * cl((t - 1.3) / 1.1);      // 虎压过来，镜头跟着推
        CAMV.y = 332;
        stageBase(t);

        /* 虎：掀幕探入 → 压步逼近 → 后坐蓄力 → 一扑到脸 */
        let tx, tpose = "crouch", ty = 0;
        if (t < 0.55) tx = 1.44 - 0.10 * E.out(cl(t / 0.55));
        else if (t < 1.10) tx = 1.34 - 0.20 * E.io(cl((t - 0.55) / 0.55));
        else if (t < 1.26) tx = 1.14 - 0.06 * E.in(cl((t - 1.10) / 0.16));
        else {
          const k = cl((t - 1.26) / 1.06);            // 前段慢、后段快，扑出来才有分量
          tx = 1.08 - 0.30 * E.in(k);
          ty = -Math.sin(k * Math.PI * 0.88) * 52;
          tpose = k > 0.06 ? "pounce" : "crouch";
        }
        CAMV.shake = t > 2.26 ? 9 * cl(1 - (t - 2.26) / 0.16) : 0;
        const [sx, sy] = shakeOff(t, CAMV.shake);
        ctx.save(); ctx.translate(sx, sy);

        /* 武松：举棒 → 沉腰 → 虎到跟前时再沉一寸、退半步 */
        let p = t < 0.55
          ? seq([[0, { ...RAISE, ox: 6 }], [0.55, { ...LOW, ox: 6 }, "snap"]], t)
          : { ...LOW, ox: 6 };
        if (t > 0.55) {
          const k = cl((t - 0.55) / 0.72);
          p = { ...p, ox: 6 - 36 * E.out(k) };
        }
        if (t > 1.26) {
          const k = cl((t - 1.26) / 1.0);
          p = { ...p, hipY: 40 + 12 * k, ox: -30, rodAng: 0.42 + 0.28 * k };
        }
        drawPuppetFrame(p, t, { prevPose: p });
        tiger(t, tx, tpose, t > 2.26 ? 7 * (1 - cl((t - 2.26) / 0.30)) : 0, ty);
        if (t > 2.30) dust(t, 620, 590, 10, 80, 11, 0.5);
        ctx.restore();
        vignette(0.46);
      },
    },

    /* 四 · 急蹲，虎从头顶扑空，一头砸进左幕 */
    "04_dodge_l": {
      dur: 2.60,
      next: "06_pounce2",
      draw(t) {
        CAMV.s = 1.07 + 0.04 * cl(t / 2.6);
        CAMV.x = 492;
        CAMV.y = 336;
        stageBase(t);

        /* 虎腾空一扑，扑了个空，砸在武松刚才站的地方 */
        let tx, tpose = "pounce", ty = 0;
        if (t < 0.10) tx = 0.78;
        else if (t < 0.38) {
          const k = cl((t - 0.10) / 0.28);
          tx = 0.78 - 0.14 * E.in(k);
          ty = -70 * Math.sin(k * Math.PI * 0.88);
        } else if (t < 0.66) {
          const k = cl((t - 0.38) / 0.28);
          tx = 0.64 - 0.05 * k;
          ty = -9 * (1 - k);
          if (k > 0.4) tpose = "down";
        } else { tx = 0.59; tpose = t > 1.35 ? "crouch" : "down"; }
        CAMV.shake = t > 0.36 && t < 0.76 ? 14 * (1 - (t - 0.36) / 0.40) : 0;
        const [sx, sy] = shakeOff(t, CAMV.shake);
        ctx.save(); ctx.translate(sx, sy);

        /* 武松：压一下 → 两帧蹲到底 → 蹲住不动 → 起身 */
        const ox = -304 * E.snap(cl((t - 0.06) / 0.34));
        const p = seq([
          [0, { ...LOW, hipY: 52, ox: -30, rodAng: 0.70 }],
          [0.06, { ...LOW, hipY: 60, ox: -40, rodAng: 0.84 }, "in"],
          [0.44, { ...SIDESTEP, ox }, "io"],
          [1.02, { ...SIDESTEP, ox, hipY: 50 }],
          [1.46, { ...LOW, ox }, "out"],
          [2.60, { ...LOW, ox: -150, hipY: 36 }, "out"],
        ], t);
        drawPuppetFrame(p, t, { prevPose: p });
        tiger(t, tx, tpose, t < 0.8 ? 0 : 0, ty);
        if (t > 0.36 && t < 1.1) dust(t, tx * W + 90, 586, 15, 105, 21, 0.62);
        ctx.restore();
        vignette(0.44);
      },
    },

    /* 五 · 没躲开，被扑个正着 */
    "05_hit": {
      dur: 2.60,
      next: "03_pounce1",
      retry: true,
      draw(t) {
        CAMV.s = 1.10 + 0.05 * cl(t / 2.6);
        CAMV.x = 500 - 46 * E.out(cl(t / 1.2));
        CAMV.y = 340;
        stageBase(t);

        let tx, tpose = "pounce", ty = 0;
        if (t < 0.26) {
          const k = cl(t / 0.26);
          tx = 0.68 - 0.16 * E.snap(k);
          ty = -18 * (1 - k);
        } else { tx = 0.52 + 0.06 * cl((t - 0.26) / 0.6); tpose = "down"; }

        const ox = -270 * E.snap(cl((t - 0.18) / 0.30));
        let p;
        if (t < 0.18) p = { ...LOW, hipY: 52 };
        else if (t < 0.55) p = { ...STAG, ox };
        else p = seq([[0.55, { ...STAG, ox }], [1.05, { ...KNEEL, ox }, "out"], [2.6, { ...KNEEL, ox }]], t);

        CAMV.shake = t > 0.18 && t < 0.72 ? 17 * (1 - (t - 0.18) / 0.54) : 0;
        const [sx, sy] = shakeOff(t, CAMV.shake);
        ctx.save(); ctx.translate(sx, sy);
        drawPuppetFrame(p, t, { prevPose: p });
        tiger(t, tx, tpose, t > 0.18 && t < 0.34 ? 6 : 0, ty);
        if (t > 0.18) dust(t, 420, 586, 18, 120, 31, 0.7);
        ctx.restore();
        if (t > 0.18 && t < 0.9) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "rgba(180,30,16," + (0.34 * (1 - (t - 0.18) / 0.72)).toFixed(3) + ")";
          ctx.fillRect(0, 0, W, H);
        }
        vignette(0.52);
      },
    },

    /* 六 · 虎贴地蹬过来，扫下三路 */
    "06_pounce2": {
      dur: 2.85 / SLOW,
      qte: { start: 1.42 / SLOW, end: 2.58 / SLOW, keys: ["ArrowUp"], ok: "07_jump", miss: "08_hit2" },
      draw(t) {
        t *= SLOW;
        CAMV.s = 1.06 + 0.05 * cl(t / 2.85);
        CAMV.x = 500 + 10 * cl((t - 1.4) / 1.1);
        CAMV.y = 338;
        stageBase(t);

        /* 低伏蹭地进来，忽然一窜——是贴着地皮扫过来的 */
        let tx, tpose = "crouch", ty = 0;
        if (t < 0.60) {
          const k = cl(t / 0.60);
          tx = 0.61 + 0.10 * E.out(k);
          tpose = "crouch";
        } else if (t < 2.05) tx = 0.71 - 0.04 * cl((t - 0.60) / 1.45);
        else {
          const k = cl((t - 2.05) / 0.52);
          tx = 0.67 + 0.05 * E.in(k);
          ty = 22 * k;
        }
        CAMV.shake = t > 2.05 ? 10 * cl(1 - (t - 2.05) / 0.2) : 0;
        const [sx, sy] = shakeOff(t, CAMV.shake);
        ctx.save(); ctx.translate(sx, sy);

        const ox6 = -150 + 150 * E.io(cl(t / 1.05));
        let p = t < 0.45
          ? seq([[0, LOW], [0.45, { ...LOW, hipY: 54, kneeFwd: true, rodAng: 0.92 }, "snap"]], t)
          : { ...LOW, hipY: 54, kneeFwd: true, rodAng: 0.92 };
        p = { ...p, ox: ox6 };
        if (t > 2.05) p = { ...p, hipY: 54 + 8 * cl((t - 2.05) / 0.6) };
        drawPuppetFrame(p, t, { prevPose: p });
        tiger(t, tx, tpose, t > 2.05 && t < 2.2 ? 5 : 0, ty);
        if (t > 2.05) dust(t, tx * W + 150, 590, 12, 80, 41, 0.55);
        ctx.restore();
        vignette(0.46);
      },
    },

    /* 七 · 蹬地腾空，虎从脚下扫过去 */
    "07_jump": {
      dur: 2.50,
      next: "09_strike",
      draw(t) {
        CAMV.s = 1.06 + 0.05 * cl(t / 2.5);
        CAMV.x = 500; CAMV.y = 316;
        stageBase(t);

        /* 虎贴着脸，一窜到脚下 */
        let tx, tpose = "crouch", ty = 12;
        if (t < 0.08) tx = 0.72;
        else if (t < 0.58) {
          const k = cl((t - 0.08) / 0.50);
          tx = 0.72 - 0.66 * E.in(k);
          ty = 24 + 10 * k;
        } else { tx = 0.06; tpose = "down"; ty = 36; }

        /* 武松：先蹲死 → 蹬地 → 腾空收腿 → 落地砸实 */
        /* 起跳是接上一段的位置，落地时人已经在空中翻了个面——
           皮影翻面只在腾空那一瞬间做，落下来就是转过身了，不显生硬 */
        const p = seq([
          [0, { ...LOW, hipY: 62, rodAng: 0.92, ox: 0, flip: false }],
          [0.10, { ...LOW, hipY: 78, kneeFwd: true, rodAng: 1.02, ox: -6, flip: false }, "in"],
          [0.26, { ...JUMP2, oy: -186, ox: -16, flip: false }, "snap"],
          [0.42, { ...JUMP2, oy: -226, hipY: -36, ox: -26, flip: true }],
          [0.62, { ...JUMP2, oy: -148, ox: -40, flip: true }, "in"],
          [0.78, { ...LAND, oy: 0, ox: -54, flip: true }, "in"],
          [1.28, { ...LOW, ox: -62, flip: true }, "out"],
          [2.50, { ...LOW, hipY: 34, ox: -62, flip: true }, "out"],
        ], t);

        drawPuppetFrame(p, t, { prevPose: p });
        tiger(t, tx, tpose, 0, ty);
        if (t > 0.10 && t < 0.9) dust(t, 600, 588, 14, 110, 51, 0.62);
        if (t > 0.74 && t < 1.1) dust(t, 500, 592, 10, 80, 53, 0.5);
        vignette(0.44);
      },
    },

    /* 八 · 被扫中脚踝，栽了 */
    "08_hit2": {
      dur: 2.50,
      next: "06_pounce2",
      retry: true,
      draw(t) {
        CAMV.s = 1.08 + 0.05 * cl(t / 2.5);
        CAMV.x = 492; CAMV.y = 342;
        stageBase(t);

        let tx, tpose = "pounce", ty = 16;
        if (t < 0.22) { const k = cl(t / 0.22); tx = 0.66 - 0.22 * E.snap(k); }
        else { tx = 0.44 + 0.06 * cl((t - 0.22) / 0.7); tpose = "down"; }

        const ox = -170 * E.out(cl((t - 0.14) / 0.36));
        const p = t < 0.14
          ? { ...LOW, hipY: 58 }
          : seq([[0.14, { ...STAG, ox, hipY: 58 }], [0.60, { ...KNEEL, ox }, "out"], [2.5, { ...KNEEL, ox }]], t);

        CAMV.shake = t > 0.14 && t < 0.7 ? 15 * (1 - (t - 0.14) / 0.56) : 0;
        const [sx, sy] = shakeOff(t, CAMV.shake);
        ctx.save(); ctx.translate(sx, sy);
        drawPuppetFrame(p, t, { prevPose: p });
        tiger(t, tx, tpose, t > 0.14 && t < 0.3 ? 5 : 0, ty);
        if (t > 0.14) dust(t, 440, 588, 16, 110, 61, 0.66);
        ctx.restore();
        if (t > 0.14 && t < 0.8) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "rgba(180,30,16," + (0.30 * (1 - (t - 0.14) / 0.66)).toFixed(3) + ")";
          ctx.fillRect(0, 0, W, H);
        }
        vignette(0.52);
      },
    },

    /* 九 · 扑上去，一棒劈落 */
    "09_strike": {
      dur: 3.40,
      next: "10_end",
      draw(t) {
        const push = cl((t - 1.05) / 1.3);
        CAMV.s = 1.04 + 0.10 * E.out(push);
        CAMV.x = 386; CAMV.y = 330;
        stageBase(t);

        /* 虎伏在地上喘，等着这一棒 */
        let tx = 0.17, tpose = "down", tsc = 1, talpha = 1;
        let tsink = 0;
        if (t > 2.10) { const k = cl((t - 2.10) / 1.10); talpha = 1 - k; tsc = 1 - 0.05 * k; tsink = 34 * k; }

        /* 武松：压步上前 → 举棒过顶（停一拍）→ 砸下 → 反弹压住 → 收势 */
        const step = -48 * E.out(cl(t / 0.45));
        const OX = (q) => ({ ...q, flip: true, ox: -62 + step });
        let p;
        if (t < 0.42) p = seq([[0, OX(SETTLE)], [0.42, OX({ ...RAISE, lean: 0.02 }), "snap"]], t);
        else if (t < 0.78) p = seq([[0.42, OX(RAISE)], [0.78, OX({ ...RAISE, hipY: -10, lean: -0.04 }), "out"]], t);
        else if (t < 0.94) p = seq([[0.78, OX({ ...RAISE, hipY: -10, lean: -0.04 })], [0.94, OX(CHOP), "in"]], t);
        else if (t < 1.26) p = seq([[0.94, OX(CHOP)], [1.26, OX(CHOP2), "out"]], t);
        else p = seq([[1.26, OX(CHOP2)], [1.9, OX({ ...CHOP2, hipY: 24 }), "out"], [2.6, OX(SETTLE), "out"]], t);

        CAMV.shake = t > 0.94 && t < 1.5 ? 18 * (1 - (t - 0.94) / 0.56) : 0;
        const [sx, sy] = shakeOff(t, CAMV.shake);
        ctx.save(); ctx.translate(sx, sy);
        ctx.globalAlpha = Math.max(0, talpha);
        tiger(t, tx, tpose, t > 0.94 && t < 1.06 ? 8 : 0, tsink, tsc);
        ctx.globalAlpha = 1;
        drawPuppetFrame(p, t, { prevPose: p });
        ctx.restore();
        if (t > 0.94 && t < 1.8) spark(t - 0.94, 400, 470, 34, 71);
        if (t > 0.94) dust(t, 400, 590, 12, 120, 81, 0.6);
        if (t > 0.94 && t < 1.08) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "rgba(255,246,214," + (0.55 * (1 - (t - 0.94) / 0.14)).toFixed(3) + ")";
          ctx.fillRect(0, 0, W, H);
        }
        vignette(0.46);
      },
    },

    /* 十 · 谢幕 */
    "10_end": {
      dur: 6.40,
      end: true,
      draw(t) {
        CAMV.s = 1.04 + 0.04 * E.out(cl(t / 6.4));
        CAMV.x = 406; CAMV.y = 306;   // 影人靠左，右边留给竖排片名
        stageBase(t);
        const F = (q) => ({ ...q, ox: -110, flip: true });
        const p = seq([[0, F(SETTLE)], [0.7, F(BAQUAN), "snap"], [6.4, F(BAQUAN)]], t);
        const b = Math.sin(t * 2.0) * 1.2;
        drawPuppetFrame({ ...p, handL: { x: p.handL.x + b * 0.4, y: p.handL.y + b }, handR: { x: p.handR.x - b * 0.4, y: p.handR.y + b } }, t, { prevPose: p });
        vignette(0.46 + 0.18 * cl(t / 3));
        endCard(t, 6.4);
        /* 最后黑场 */
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "rgba(6,2,0," + (0.9 * cl((t - 5.4) / 1.0)).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      },
    },
  };

  /* 放映机质感：亮度呼吸 + 胶片颗粒 + 边缘暗角 */
  function film(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const flick = 0.014 * Math.sin(t * 13.7) + 0.008 * Math.sin(t * 31.3);
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = flick > 0
      ? "rgba(255,240,210," + flick.toFixed(4) + ")"
      : "rgba(60,30,10," + (-flick).toFixed(4) + ")";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";

    const r = rnd(Math.floor(t * 30) + 101);
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = r() > 0.5 ? "#fff" : "#000";
      ctx.fillRect(r() * W, r() * H, 1.7, 1.7);
    }
    ctx.globalAlpha = 1;
  }

  /* ================= 整条胶片 =================
     以前是一段一段播，切段的时候人一跳，看着就"一顿一顿"。
     现在按演出的顺序拼成一条：镜头轨道从头到尾连续，段与段之间
     没有硬切。按键只是把这条片子按暂停，按对了接着往下放。 */
  const ORDER = ["00_wine", "01_enter", "02_raise", "03_pounce1", "04_dodge_l", "06_pounce2", "07_jump", "09_strike", "10_end"];
  const FILM = [];
  let ACC = 0;
  for (const k of ORDER) {
    FILM.push({ k: k, start: ACC, dur: SHOTS[k].dur });
    ACC += SHOTS[k].dur;
  }
  const FILM_DUR = ACC;

  /* 镜头轨道：一镜到底，慢慢推、慢慢摇，不跳 */
  const CKEYS = [];
  (function () {
    const at = (k) => { const f = FILM.filter((x) => x.k === k)[0]; return f ? f.start : 0; };
    CKEYS.push({ at: 0, s: 1.06, x: 500, y: 330 });
    CKEYS.push({ at: at("01_enter"), s: 1.03, x: 502, y: 334 });
    CKEYS.push({ at: at("02_raise"), s: 1.10, x: 496, y: 318 });
    CKEYS.push({ at: at("03_pounce1"), s: 1.08, x: 506, y: 332 });
    CKEYS.push({ at: at("04_dodge_l"), s: 1.09, x: 492, y: 336 });
    CKEYS.push({ at: at("06_pounce2"), s: 1.08, x: 502, y: 338 });
    CKEYS.push({ at: at("07_jump"), s: 1.06, x: 498, y: 320 });
    CKEYS.push({ at: at("09_strike"), s: 1.05, x: 474, y: 330 });
    CKEYS.push({ at: at("09_strike") + 1.30, s: 1.13, x: 392, y: 330 });
    CKEYS.push({ at: at("10_end"), s: 1.05, x: 406, y: 346 });
    CKEYS.push({ at: FILM_DUR, s: 1.02, x: 406, y: 350 });
  })();

  function camAt(gt) {
    if (gt <= CKEYS[0].at) return CKEYS[0];
    for (let i = 1; i < CKEYS.length; i++) {
      if (gt <= CKEYS[i].at) {
        const a = CKEYS[i - 1], b = CKEYS[i];
        const k = E.io(cl((gt - a.at) / (b.at - a.at || 1)));
        return { s: a.s + (b.s - a.s) * k, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      }
    }
    return CKEYS[CKEYS.length - 1];
  }

  function drawFilm(gt) {
    const g = gt < 0 ? 0 : gt > FILM_DUR - 0.001 ? FILM_DUR - 0.001 : gt;
    let seg = FILM[FILM.length - 1];
    for (let i = 0; i < FILM.length; i++) {
      if (g < FILM[i].start + FILM[i].dur) { seg = FILM[i]; break; }
    }
    const c = camAt(g);
    CAMW.s = c.s; CAMW.x = c.x; CAMW.y = c.y;
    CAMLOCK = true;
    SHOTS[seg.k].draw(g - seg.start);
    CAMLOCK = false;
    film(g);
    return seg;
  }

  /* ---------- 对外接口 ---------- */
  window.R = {
    shots: SHOTS,
    list() { return Object.keys(SHOTS).map((k) => ({ name: k, dur: SHOTS[k].dur, qte: SHOTS[k].qte || null, next: SHOTS[k].next || null, retry: !!SHOTS[k].retry })); },
    dbg(name, t) {
      const s = SHOTS[name];
      const src = s.draw.toString();
      return { name, t, dur: s.dur };
    },
    probe(p) { return p; },
    POSES: { HOLD_R, STAND, BAQUAN, RAISE, STEP1, STEP2, LOW, CHOP, CHOP2, BACK, DUCK, DUCK2, JUMP, JUMP2, LAND, STAG, KNEEL, SETTLE },
    renderPose(name, t) {
      const p = this.POSES[name];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      S.t = 0;
      CAMV.s = 1; CAMV.x = 500; CAMV.y = 330; CAMV.shake = 0;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#120800"; ctx.fillRect(0, 0, W, H);
      stageBase(0);
      drawPuppetFrame(p, 0, { noSmear: true });
      vignette(0.4);
    },
    state() { return JSON.parse(JSON.stringify({ handL:S.handL, handR:S.handR, footL:S.footL, footR:S.footR, hip:S.hip, torso:S.torsoAng, hipAng:S.headAng })); },
    FILM: FILM,
    FILM_DUR: FILM_DUR,
    /* 按键在这条片子上的时间点 */
    cues() {
      const out = [];
      for (const f of FILM) {
        const q = SHOTS[f.k].qte;
        if (q) out.push({ seg: f.k, at: f.start + q.start, end: f.start + q.end, key: q.keys[0], checkpoint: f.start });
      }
      return out;
    },
    render(name, t) {
      if (name === "FILM") {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
        S.t = t * 1000;
        CAMW.shake = 0;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = "#120800";
        ctx.fillRect(0, 0, W, H);
        drawFilm(t);
        return;
      }
      const s = SHOTS[name];
      if (!s) throw new Error("no shot " + name);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      S.t = t * 1000;
      CAMV.s = 1; CAMV.x = 500; CAMV.y = 330; CAMV.shake = 0;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#120800";
      ctx.fillRect(0, 0, W, H);
      s.draw(t < 0 ? 0 : t > s.dur ? s.dur : t);
      film(t);
    },
  };
