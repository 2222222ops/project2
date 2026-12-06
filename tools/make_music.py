# -*- coding: utf-8 -*-
"""
给《武松打虎》配乐 v2：锣鼓经 + 弹拨。

和上一版最大的区别：**一个持续音都没有**。
上一版用了板胡长音、低频虎啸、低频风声，那三种声音叠在一起就是
一路"呜呜呜"的嗡嗡声，听着像有人在幕后哭。这一版全部删掉：

  × 板胡 / 弦乐长音        （呜呜的主犯）
  × 低频滑音虎啸           （第二个呜呜）
  × 低通风声               （第三个呜呜）

只留敲击与拨弦，靠节奏和力度讲故事：
  大锣、小锣、板鼓、堂鼓、钹、梆子（木鱼）、碰铃、琵琶。
声音都是"咚 · 仓 · 镲 · 叮 · 嗒"，敲完就散，不留尾巴。

用法:  python3 make_music.py <秒> <out.wav> [fail]
"""
import numpy as np
import wave, sys

SR = 44100
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 38.46
N = int(SR * DUR) + SR
L = np.zeros(N)
R = np.zeros(N)

rng = np.random.default_rng(11)

# 整体"收一点"：钹是唯一一个刺耳的东西，单独压下去，别的地方不动
CY = 0.58


# ------------------------------------------------------------------ 基础
def add(t, sig, gain=1.0, pan=0.0):
    """把一段声音叠到时间轴上，pan: -1 左 / +1 右"""
    i = int(t * SR)
    if i < 0 or i >= N:
        return
    n = min(len(sig), N - i)
    gl = gain * (0.5 - 0.5 * pan) * 2 ** 0.5
    gr = gain * (0.5 + 0.5 * pan) * 2 ** 0.5
    L[i:i + n] += sig[:n] * gl
    R[i:i + n] += sig[:n] * gr


def env(n, a=0.004, r=0.2, curve=3.0, hold=0.0):
    """击打型包络：极快起音 + 指数衰减（敲一下就没）"""
    t = np.arange(n) / SR
    e = np.exp(-np.maximum(t - hold, 0) * curve)
    ai = max(1, int(a * SR))
    e[:min(ai, n)] *= np.linspace(0, 1, min(ai, n))
    return e


def bandpass(nz, lo, hi):
    """粗糙带通：先滑动平均做低通，再一阶差分做高通"""
    if lo > 0:
        k = max(2, int(SR / lo))
        nz = np.convolve(nz, np.ones(k) / k, mode="same")
        nz = np.concatenate([[0], np.diff(nz)]) * (k ** 0.5)
    if hi > 0:
        k = max(2, int(SR / hi))
        nz = np.convolve(nz, np.ones(k) / k, mode="same")
    return nz


# ------------------------------------------------------------------ 打击乐
def drum(amp=1.0, dur=0.42, f0=130, tight=9.0):
    """堂鼓 / 板鼓：低频扫频 + 敲击噪声"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    f = f0 * np.exp(-x * 7.0) + 46
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-x * tight)
    click = (rng.random(n) * 2 - 1) * np.exp(-x * 110.0) * 0.4
    return (body + click) * amp


def gong(amp=1.0, dur=1.8, f0=150.0, bright=1.0):
    """锣：调高音区的不谐和分音，衰减快，不当低音炮用"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    sig = np.zeros(n)
    for k, a in [(1, 1.0), (1.51, .66), (2.14, .5), (2.73, .34),
                 (3.86, .3 * bright), (5.2, .2 * bright), (6.9, .12 * bright)]:
        sig += a * np.sin(2 * np.pi * f0 * k * x + rng.random() * 6.28)
    sig /= 2.6
    sig *= np.exp(-x * (2.1 if f0 > 180 else 1.6))
    sig += bandpass(rng.random(n) * 2 - 1, 900, 0) * np.exp(-x * 26) * 0.42
    return sig * amp


def cymbal(amp=1.0, dur=0.85):
    """钹：高频噪声，干脆"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    nz = bandpass(rng.random(n) * 2 - 1, 2200, 0)
    sig = nz * np.exp(-x * 8.0)
    for k, a in [(1, .10), (1.71, .07), (2.43, .05)]:
        sig += a * np.sin(2 * np.pi * 3100 * k * x) * np.exp(-x * 5.0)
    return sig * amp * 0.3 * CY


def wood(f=880.0, amp=1.0, dur=0.14):
    """梆子 / 木鱼：短促的木质敲击"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * x) * 0.7 +
         np.sin(2 * np.pi * f * 2.41 * x) * 0.3)
    s += (rng.random(n) * 2 - 1) * np.exp(-x * 320) * 0.5
    return s * np.exp(-x * 42) * amp


def bell(f=1320.0, amp=1.0, dur=1.0):
    """碰铃：清脆的一声，不拖"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    s = np.zeros(n)
    for k, a in [(1, 1.0), (2.02, .45), (3.01, .22), (4.16, .12)]:
        s += a * np.sin(2 * np.pi * f * k * x)
    s /= 1.8
    return s * np.exp(-x * 5.5) * amp


def hiss(dur=0.28, amp=1.0, lo=1400, hi=6000):
    """气口：只留中高频的气声，一听就是"呼"，不是"呜"（fail 用）"""
    n = int(dur * SR)
    nz = bandpass(rng.random(n) * 2 - 1, lo, hi)
    return nz * env(n, 0.006, 0, 16.0) * amp * 0.9


def pluck(f, dur, amp=1.0, damp=0.9955, bright=0.75):
    """Karplus-Strong：琵琶 / 月琴拨弦"""
    n = int(dur * SR)
    Nn = max(2, int(SR / f))
    buf = (rng.random(Nn) * 2 - 1)
    out = np.zeros(n)
    prev = 0.0
    for i in range(n):
        v = buf[i % Nn]
        nv = damp * 0.5 * (v + prev)
        prev = v
        buf[i % Nn] = nv
        out[i] = v
    out *= np.exp(-np.arange(n) / SR * 2.2)
    ai = max(1, int(0.002 * SR))
    out[:ai] *= np.linspace(0, 1, ai)
    return out * amp


def hall(x, wet=0.16):
    """极简多抽头延迟：给敲击一点空间，不是混响尾音"""
    out = x.copy()
    for d, g in [(0.021, 0.55), (0.037, 0.44), (0.059, 0.34), (0.091, 0.24)]:
        di = int(d * SR)
        y = np.zeros_like(x)
        y[di:] = x[:-di] * g
        out += y
    return out * (1.0 / (1.0 + wet * 3))


# ------------------------------------------------------------------ 时间表
S = {
    "wine": 0.00, "up": 7.60, "raise": 12.00,
    "pounce1": 14.60, "dodge": 18.955, "pounce2": 21.555,
    "jump": 26.152, "strike": 28.652, "end": 32.052,
}

# 五声音阶（D 宫）
D3, F3, G3, A3, C4, D4, F4, G4, A4, C5, D5 = (
    146.83, 174.61, 196.00, 220.00, 261.63,
    293.66, 349.23, 392.00, 440.00, 523.25, 587.33,
)

# ================================================================ 一 · 酒家
# 小店里的闲板：小锣开场，梆子打拍，琵琶碎句。轻快，不煽情。
add(0.02, gong(0.30, 1.6, 250), 1.0, -0.2)
add(0.03, wood(760, 0.55), 0.9, -0.1)
add(0.30, bell(1480, 0.30, 0.9), 0.7, 0.25)

# 琵琶：D A C A | G A C D | C A G · F G A C D
_mel = [
    (0.55, D4, .50), (0.95, A3, .34), (1.35, C4, .30), (1.75, A3, .26),
    (2.32, G3, .36), (2.72, A3, .30), (3.10, C4, .30), (3.46, D4, .38),
    (3.92, C4, .28), (4.28, A3, .30), (4.66, G3, .32),
    (5.12, F3, .28), (5.50, G3, .28), (5.88, A3, .32), (6.28, C4, .36),
    (6.70, D4, .44), (7.04, A3, .30),
]
for i, (tt, f, a) in enumerate(_mel):
    add(tt, pluck(f, 1.4), 0.46 * a * 2.2, (i % 3 - 1) * 0.30)
    add(tt, pluck(f * 2, 0.7), 0.10 * a, (i % 3 - 1) * -0.2)

# 梆子：稳的四四拍；每小节一记板鼓
for i in range(9):
    tt = 0.55 + i * 0.79
    add(tt, wood(690, 0.42), 1.0, -0.15)
    if i % 2 == 1:
        add(tt + 0.40, wood(880, 0.26), 1.0, 0.2)
for i in range(4):
    add(0.55 + i * 1.58, drum(amp=0.24, dur=0.30, f0=165), 1.0, 0.05)

# 抱拳、上酒：两声小锣
add(2.30, gong(0.16, 1.2, 300), 1.0, 0.25)
add(2.88, cymbal(0.26, 0.6), 1.0, 0.3)
add(2.90, wood(920, 0.40), 1.0, 0.25)
# 喝下三碗：三口"嗒"，越喝越醒
for i, tt in enumerate([3.50, 4.36, 5.22]):
    add(tt, drum(amp=0.16, dur=0.22, f0=240, tight=22), 1.0, 0.1)
    add(tt + 0.06, bell(1180 + i * 90, 0.22, 0.8), 0.8, -0.15)
add(5.30, cymbal(0.30, 0.7), 1.0, -0.2)
# 提棒起身：梆子催起来
for i in range(7):
    add(6.60 + i * 0.152, wood(700 + i * 22, 0.28 + i * 0.02), 1.0, (-1) ** i * 0.25)

# ================================================================ 二 · 上冈
# 空山：只有脚步和更点。没有风声——风声就是那团"呜呜"。
add(7.30, gong(0.26, 1.8, 210), 1.0, 0.1)
for i, tt in enumerate([7.62, 8.30, 8.98, 9.66, 10.34]):
    add(tt, drum(amp=0.26, dur=0.34, f0=150), 1.0, (-1) ** i * 0.15)
    add(tt + 0.02, hiss(0.10, 0.10, 2000, 7000), 1.0, 0.2)   # 脚踩落叶
for i, tt in enumerate([8.00, 8.86, 9.72, 10.58]):
    add(tt, wood(820, 0.34), 1.0, -0.25)
    add(tt + 0.28, wood(640, 0.22), 1.0, 0.2)
# 远处一声：小锣 + 碰铃，孤零零的
add(9.20, bell(1560, 0.26, 1.4), 0.7, 0.3)
add(10.20, gong(0.18, 1.4, 330), 1.0, -0.3)
# 心跳：板鼓点四下，越来越急（只是比喻，用的是鼓）
for i, tt in enumerate([11.10, 11.48, 11.80, 12.06]):
    add(tt, drum(amp=0.28 + i * 0.07, dur=0.26, f0=190, tight=18), 1.0, 0.0)

# ================================================================ 三 · 提棒
add(12.10, drum(amp=0.50, dur=0.6, f0=120), 1.0, 0.0)
add(12.12, gong(0.30, 1.6, 190), 1.0, 0.1)
for i in range(9):
    add(12.14 + i * 0.27, wood(720 + (i % 3) * 90, 0.28 + i * 0.015), 1.0,
        (-1) ** i * 0.22)
    if i % 2 == 0:
        add(12.14 + i * 0.27, drum(amp=0.15 + i * 0.012, dur=0.16, f0=230, tight=24),
            1.0, 0.0)
add(12.56, cymbal(0.30, 0.75), 1.0, 0.2)
add(14.20, cymbal(0.34, 0.7), 1.0, -0.2)

# ================================================================ 四 · 虎出
# 急急风：大锣一记"仓"，紧接着板鼓和钹成串
add(14.55, gong(0.60, 2.2, 128), 1.0, -0.1)
add(14.57, drum(amp=0.66, dur=0.9, f0=100), 1.0, 0.0)
add(14.58, cymbal(0.42, 0.9), 1.0, 0.2)
for i in range(18):
    tt = 14.72 + i * 0.104
    if tt > 16.62:
        break
    add(tt, drum(amp=0.08 + i * 0.012, dur=0.11, f0=250, tight=30), 1.0, 0.05)
    if i % 3 == 0:
        add(tt, wood(900, 0.18), 1.0, -0.3)
    if i % 9 == 8:
        add(tt, cymbal(0.16, 0.5), 1.0, 0.3)
# 按键窗口：连敲"仓 才 仓 才"
add(16.62, gong(0.32, 1.5, 268), 1.0, 0.3)
for i in range(9):
    tt = 16.68 + i * 0.152
    add(tt, drum(amp=0.17, dur=0.12, f0=270, tight=30), 1.0, (-1) ** i * 0.3)
    add(tt, cymbal(0.12, 0.35) if i % 2 else wood(980, 0.20), 1.0, (-1) ** i * -0.25)

# ================================================================ 五 · 闪过去
add(18.96, cymbal(0.80, 1.0), 1.0, 0.25)
add(18.96, drum(amp=0.62, dur=0.8, f0=105), 1.0, 0.0)
add(18.98, gong(0.30, 1.4, 240), 1.0, 0.15)
add(19.40, drum(amp=0.50, dur=1.1, f0=72, tight=6.5), 1.0, -0.2)   # 虎砸在地上
add(19.42, wood(430, 0.5, 0.3), 1.0, -0.1)
add(19.44, hiss(0.22, 0.22, 800, 4200), 1.0, 0.25)                 # 尘土
for i, tt in enumerate([20.10, 20.62, 21.10]):
    add(tt, pluck(A3, 0.9), 0.32, 0.2)
    add(tt, wood(760, 0.26), 1.0, -0.2)
# 武松调整步子：两下轻梆子
add(19.90, wood(660, 0.28), 1.0, 0.1)
add(20.34, wood(660, 0.24), 1.0, 0.1)

# ================================================================ 六 · 贴地扫来
add(21.54, drum(amp=0.44, dur=0.8, f0=110), 1.0, 0.0)
add(21.56, gong(0.24, 1.6, 175), 1.0, 0.0)
for i in range(13):
    tt = 21.70 + i * 0.150
    if tt > 23.62:
        break
    add(tt, drum(amp=0.08 + i * 0.007, dur=0.11, f0=240, tight=30), 1.0,
        (-1) ** i * 0.25)
    if i % 3 == 0:
        add(tt, wood(840, 0.16), 1.0, 0.3)
# 按键窗口
add(23.84, gong(0.32, 1.5, 262), 1.0, -0.3)
for i in range(10):
    tt = 23.90 + i * 0.145
    add(tt, drum(amp=0.16, dur=0.11, f0=265, tight=30), 1.0, (-1) ** i * 0.3)
    add(tt, cymbal(0.11, 0.32) if i % 2 else wood(950, 0.18), 1.0, (-1) ** i * -0.25)

# ================================================================ 七 · 腾空
add(26.15, cymbal(0.58, 0.95), 1.0, -0.2)
add(26.17, drum(amp=0.56, dur=0.7, f0=120), 1.0, 0.0)
add(26.19, gong(0.26, 1.5, 235), 1.0, 0.25)
add(26.44, wood(560, 0.44, 0.2), 1.0, 0.3)                          # 虎从脚下过去
add(26.46, hiss(0.20, 0.20, 900, 5000), 1.0, 0.3)
add(26.95, drum(amp=0.38, dur=0.8, f0=90, tight=8.0), 1.0, 0.0)     # 落地
for i, tt in enumerate([27.40, 27.70, 28.00, 28.28, 28.52]):
    add(tt, drum(amp=0.14 + i * 0.03, dur=0.12, f0=280, tight=32), 1.0,
        (-1) ** i * 0.2)                                            # 举棒前的蓄势

# ================================================================ 八 · 一棒
# 留半拍空，劈下去才有劲
add(29.18, cymbal(0.26, 0.5), 1.0, 0.0)
add(29.18, wood(1000, 0.34), 1.0, 0.0)
# 落棒：锣 · 钹 · 鼓 齐鸣（全片唯一一次三个一起）
add(29.59, gong(0.95, 3.0, 112), 1.0, 0.0)
add(29.59, cymbal(0.95, 1.3), 1.0, 0.0)
add(29.59, drum(amp=0.80, dur=1.2, f0=66, tight=5.5), 1.0, 0.0)
add(29.61, hiss(0.30, 0.26, 700, 4000), 1.0, -0.2)                   # 棒风
add(29.80, wood(400, 0.5, 0.35), 1.0, 0.1)                          # 棒落在虎背上
# 收势：琵琶慢慢落下来，三个单音
add(30.20, pluck(D4, 1.4), 0.40, -0.15)
add(30.80, pluck(A3, 1.4), 0.36, -0.10)
add(31.45, pluck(G3, 1.8), 0.34, 0.0)
add(30.60, bell(1240, 0.22, 1.2), 0.6, 0.2)

# ================================================================ 九 · 谢幕
add(32.05, gong(0.78, 3.4, 96), 1.0, 0.0)
add(32.08, drum(amp=0.38, dur=1.0, f0=92), 1.0, 0.0)
add(32.10, cymbal(0.30, 0.9), 1.0, 0.15)
# 慢板主题，琵琶弹：D F G A D
for i, (tt, f) in enumerate([(32.8, D4), (33.5, F4), (34.2, G4), (34.9, A4), (35.6, D5)]):
    add(tt, pluck(f, 1.9), 0.46, (i % 2 - 0.5) * 0.25)
    add(tt, pluck(f / 2, 1.6), 0.16, (i % 2 - 0.5) * -0.2)
    add(tt, bell(f * 2, 0.14, 1.0), 0.5, (i % 2 - 0.5) * 0.3)
# 板（梆子）伴着一拍一拍
for i in range(8):
    add(32.8 + i * 0.7, wood(700, 0.22), 1.0, -0.2)
add(36.35, gong(0.30, 2.2, 200), 1.0, 0.0)
add(36.40, cymbal(0.26, 0.8), 1.0, -0.15)
add(37.10, bell(1320, 0.28, 1.6), 0.7, 0.0)

# ================================================================ 失败插片
if len(sys.argv) > 3 and sys.argv[3] == "fail":
    # 挨了一下：没有哀乐，就是"咣"一下，再加两下闷梆子
    L[:] = 0
    R[:] = 0
    add(0.00, drum(amp=0.85, dur=1.0, f0=74, tight=6.0), 1.0, 0.0)
    add(0.00, cymbal(0.50, 0.9), 1.0, 0.1)
    add(0.00, gong(0.36, 1.4, 180), 1.0, -0.1)
    add(0.02, hiss(0.26, 0.28, 800, 4500), 1.0, 0.2)
    add(0.55, wood(520, 0.40, 0.22), 1.0, 0.15)
    add(0.95, wood(480, 0.34, 0.22), 1.0, -0.15)
    add(1.35, wood(450, 0.28, 0.22), 1.0, 0.1)
    add(1.60, drum(amp=0.20, dur=0.4, f0=150), 1.0, 0.0)
    add(1.90, pluck(D3, 1.2), 0.34, 0.0)

# ================================================================ 收尾
fade_in = int(0.15 * SR)
L[:fade_in] *= np.linspace(0, 1, fade_in)
R[:fade_in] *= np.linspace(0, 1, fade_in)

# 一点空间感（多抽头延迟，不产生持续尾音）
L = hall(L)
R = hall(R)

tail = int(1.1 * SR)
L[-tail:] *= np.linspace(1, 0, tail)
R[-tail:] *= np.linspace(1, 0, tail)

mix = np.stack([L, R], axis=1)[: int(SR * DUR)]
mix = np.tanh(mix * 0.85) * 0.9
peak = np.max(np.abs(mix)) or 1
mix = mix / peak * 0.84

out = np.int16(mix * 32767)
with wave.open(sys.argv[2] if len(sys.argv) > 2 else "film.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(out.tobytes())
print("写了", DUR, "秒")
