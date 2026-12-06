# -*- coding: utf-8 -*-
"""
给《武松打虎》配乐：全部用代码合成，不加载任何音频素材。
鼓、板胡、琵琶、锣、钹、风声、虎啸，按胶片上真实的动作时刻落点。
输出 44.1kHz 立体声 WAV。
"""
import numpy as np
import wave, struct, sys

SR = 44100
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 38.46
N = int(SR * DUR) + SR
L = np.zeros(N)
R = np.zeros(N)

rng = np.random.default_rng(7)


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


def env(n, a=0.005, d=0.2, s=0.0, r=0.2, sus=1.0):
    """简化 ADSR"""
    t = np.arange(n) / SR
    e = np.ones(n) * sus
    ai = max(1, int(a * SR)); di = max(1, int(d * SR)); ri = max(1, int(r * SR))
    ai = min(ai, n)
    e[:ai] = np.linspace(0, 1, ai)
    if ai + di < n:
        e[ai:ai + di] = np.linspace(1, s if s > 0 else sus, di)
    if ri < n:
        e[-ri:] *= np.linspace(1, 0, ri)
    return e


def pluck(f, dur, amp=1.0, damp=0.996, bright=0.6):
    """Karplus-Strong：拨弦（琵琶、月琴）"""
    n = int(dur * SR)
    Nn = max(2, int(SR / f))
    buf = (rng.random(Nn) * 2 - 1) * bright + (1 - bright) * 0.0
    out = np.zeros(n)
    prev = 0.0
    for i in range(n):
        v = buf[i % Nn]
        nv = damp * 0.5 * (v + prev)
        prev = v
        buf[i % Nn] = nv
        out[i] = v
    return out * env(n, 0.001, 0.0, 1.0, 0.02) * amp


def bow(f, dur, amp=1.0, vib=5.4, att=0.10, harms=None):
    """板胡：锯齿味儿的加法合成，带揉弦"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    if harms is None:
        harms = [(1, 1.0), (2, 0.52), (3, 0.30), (4, 0.17), (5, 0.10), (6, 0.06)]
    v = np.sin(2 * np.pi * vib * t) * 0.010 + np.sin(2 * np.pi * vib * 0.37 * t) * 0.004
    sig = np.zeros(n)
    for k, a in harms:
        sig += a * np.sin(2 * np.pi * f * k * t * (1 + v) + rng.random() * 0.4)
    sig /= sum(a for _, a in harms)
    e = env(n, att, 0.05, 0.78, 0.18, sus=0.78)
    # 弓毛的沙沙声
    sig = sig + (rng.random(n) * 2 - 1) * 0.02
    return sig * e * amp


def drum(t=None, amp=1.0, f0=130, dur=0.42):
    """板鼓 / 大鼓：低频扫频 + 敲击噪声"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    f = f0 * np.exp(-x * 7.0) + 42
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-x * 9.0)
    click = (rng.random(n) * 2 - 1) * np.exp(-x * 90.0) * 0.35
    return (body + click) * amp


def gong(amp=1.0, dur=2.6, f0=98.0):
    """大锣：不谐和分音 + 长衰减"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    sig = np.zeros(n)
    for k, a in [(1, 1.0), (1.52, .7), (2.13, .5), (2.71, .35), (3.9, .22), (5.2, .12)]:
        sig += a * np.sin(2 * np.pi * f0 * k * x + rng.random() * 6)
    sig /= 2.4
    sig *= np.exp(-x * 1.55)
    sig += (rng.random(n) * 2 - 1) * np.exp(-x * 24) * 0.25
    return sig * amp * env(n, 0.004, 0.0, 1.0, 0.4)


def cymbal(amp=1.0, dur=1.0):
    n = int(dur * SR)
    x = np.arange(n) / SR
    nz = rng.random(n) * 2 - 1
    # 粗陋的高通：一阶差分
    hp = np.diff(np.concatenate([[0], nz]))
    sig = hp * np.exp(-x * 6.5)
    for k, a in [(1, .18), (1.71, .12), (2.43, .08)]:
        sig += a * np.sin(2 * np.pi * 2900 * k * x) * np.exp(-x * 4.0)
    return sig * amp * 0.22


def wind(dur, amp=1.0):
    n = int(dur * SR)
    x = np.arange(n) / SR
    nz = rng.random(n) * 2 - 1
    # 用滑动平均做一个粗糙的低通，频率随时间起伏
    k = 60
    ker = np.ones(k) / k
    lp = np.convolve(nz, ker, mode="same")
    mod = 0.45 + 0.55 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.17 * x + 1.1))
    mod *= 0.7 + 0.3 * np.sin(2 * np.pi * 0.43 * x)
    fade = np.minimum(1, np.minimum(x / 0.8, (dur - x) / 0.9))
    return lp * mod * np.maximum(fade, 0) * amp * 1.8


def roar(amp=1.0, dur=1.5, f0=96.0):
    """虎啸：下滑的喉音 + 喉部噪声"""
    n = int(dur * SR)
    x = np.arange(n) / SR
    f = f0 * np.exp(-x * 0.85) + 44
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.06 * np.sin(2 * np.pi * 7.5 * x))) / SR
    sig = np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.35 * np.sin(3 * ph)
    nz = rng.random(n) * 2 - 1
    k = 18
    growl = np.convolve(nz, np.ones(k) / k, mode="same")
    sig = sig * 0.55 + growl * 1.5
    e = env(n, 0.06, 0.1, 0.9, 0.5, sus=0.9)
    return sig * e * amp * 0.5


# ---------------------------------------------------------------- 时间表
# 胶片分段（秒）
S = {
    "wine": 0.00, "up": 7.60, "raise": 12.00,
    "pounce1": 14.60, "dodge": 18.955, "pounce2": 21.555,
    "jump": 26.152, "strike": 28.652, "end": 32.052,
}
def T(seg, a=0.0):
    return S[seg] + a

# 五声音阶（D 宫）
D3, F3, G3, A3, C4, D4, F4, G4, A4, C5, D5 = (
    146.83, 174.61, 196.00, 220.00, 261.63,
    293.66, 349.23, 392.00, 440.00, 523.25, 587.33,
)

# ---- 一 · 酒家：小店里的闲板 ----
add(0.05, gong(0.42, 3.0, 82), 1.0, -0.15)
add(0.05, drum(amp=0.5, f0=96, dur=1.2), 1.0, 0.0)
# 琵琶小调：D A C A | D F G A
for i, (tt, f, a) in enumerate([
    (0.55, D3, .55), (0.95, A3, .40), (1.35, C4, .34), (1.75, A3, .30),
    (2.32, G3, .40), (2.72, A3, .34), (3.10, C4, .30),
    (3.52, D4, .42), (3.92, C4, .30), (4.32, A3, .32), (4.72, G3, .34),
    (5.12, F3, .30), (5.52, G3, .30), (5.92, A3, .34), (6.34, C4, .40),
    (6.74, D4, .48), (7.06, A3, .34),
]):
    add(tt, pluck(f, 1.5, 1.0), 0.55 * a * 2.2, (i % 3 - 1) * 0.35)
# 鼓点：慢板
for tt in [0.55, 1.75, 2.32, 3.10, 4.32, 5.12, 5.92, 6.74]:
    add(tt, drum(amp=0.28, f0=150, dur=0.3), 0.9, 0.1)
# 抱拳、上酒各一记小锣
add(2.30, gong(0.20, 1.6, 210), 1.0, 0.25)
add(2.88, cymbal(0.35, 0.7), 1.0, 0.3)
# 饮酒：板胡一句
add(3.44, bow(D4, 0.62, 0.55), 0.55, -0.1)
add(4.02, bow(F4, 0.55, 0.50), 0.50, -0.05)
add(4.52, bow(G4, 0.85, 0.52), 0.52, 0.0)
add(4.70, pluck(D3, 1.2, 1.0), 0.7, 0.0)
# 提棒起身：鼓催
for i in range(6):
    add(6.74 + i * 0.145, drum(amp=0.22 + i * 0.05, f0=140, dur=0.25), 1.0, 0.0)

# ---- 二 · 上冈：风起 ----
add(7.30, wind(5.4, 0.30), 1.0, -0.2)
add(7.62, gong(0.32, 2.4, 96), 1.0, 0.1)
# 低音持续
add(7.62, bow(D3 / 2, 4.6, 0.30, 4.2, 0.6), 0.6, 0.0)
for i, tt in enumerate([8.30, 8.90, 9.50]):
    add(tt, pluck(A3, 1.4, 1.0), 0.42, -0.3)
    add(tt + 0.2, pluck(D4, 1.4, 1.0), 0.30, 0.3)
# 心跳似的板鼓，越敲越紧
for i, tt in enumerate([9.60, 10.05, 10.42, 10.70]):
    add(tt, drum(amp=0.30 + i * 0.06, f0=120, dur=0.4), 1.0, 0.0)
# 虎啸（画面上幕布一震那一下）
add(10.70, roar(1.15, 1.7), 1.0, 0.15)
add(10.70, gong(0.55, 2.8, 88), 1.0, 0.0)
add(10.72, cymbal(0.30, 0.9), 1.0, -0.25)

# ---- 三 · 提棒：紧上去 ----
add(12.00, drum(amp=0.55, f0=110, dur=0.8), 1.0, 0.0)
add(12.05, bow(A3, 2.4, 0.34, 6.0, 0.4), 0.55, -0.1)
for i in range(10):
    add(12.10 + i * 0.24, drum(amp=0.16 + i * 0.02, f0=160, dur=0.2), 1.0,
        (-1) ** i * 0.2)
# 举棒那一记
add(12.52, cymbal(0.32, 0.8), 1.0, 0.2)

# ---- 四 · 虎出 ----
add(14.55, gong(0.75, 3.0, 78), 1.0, -0.1)
add(14.58, drum(amp=0.75, f0=88, dur=1.1), 1.0, 0.0)
# 逼近：板鼓滚起来
for i in range(26):
    tt = 14.75 + i * 0.070
    if tt > 16.60:
        break
    add(tt, drum(amp=0.10 + i * 0.012, f0=190, dur=0.13), 1.0, 0.05)
# 板胡颤音
add(14.60, bow(D4, 4.2, 0.30, 7.4, 0.5), 0.5, 0.1)
# 按键窗口：一记高锣 + 更密的鼓
add(16.62, gong(0.42, 2.2, 216), 1.0, 0.3)
for i in range(12):
    add(16.66 + i * 0.115, drum(amp=0.20, f0=210, dur=0.14), 1.0, (-1) ** i * 0.3)

# ---- 五 · 闪过去 ----
add(18.96, cymbal(0.85, 1.1), 1.0, 0.25)
add(18.96, drum(amp=0.70, f0=100, dur=0.9), 1.0, 0.0)
add(19.40, drum(amp=0.55, f0=70, dur=1.2), 1.0, -0.2)   # 虎砸在地上
add(19.42, gong(0.30, 2.0, 120), 1.0, -0.1)
for i, tt in enumerate([20.10, 20.62, 21.10]):
    add(tt, pluck(A3, 1.0, 1.0), 0.34, 0.2)
add(19.10, bow(F3, 2.3, 0.28, 5.0, 0.4), 0.5, -0.15)

# ---- 六 · 贴地扫来 ----
add(21.54, drum(amp=0.45, f0=96, dur=0.9), 1.0, 0.0)
add(21.56, bow(D3, 4.4, 0.26, 6.6, 0.6), 0.55, 0.0)
for i in range(18):
    tt = 21.70 + i * 0.115
    if tt > 23.60:
        break
    add(tt, drum(amp=0.09 + i * 0.006, f0=175, dur=0.12), 1.0, (-1) ** i * 0.25)
# 按键窗口
add(23.84, gong(0.40, 2.0, 205), 1.0, -0.3)
for i in range(14):
    add(23.88 + i * 0.105, drum(amp=0.19, f0=205, dur=0.13), 1.0, (-1) ** i * 0.3)

# ---- 七 · 腾空 ----
add(26.15, cymbal(0.60, 1.0), 1.0, -0.2)
add(26.18, drum(amp=0.62, f0=115, dur=0.8), 1.0, 0.0)
add(26.42, gong(0.26, 1.8, 150), 1.0, 0.25)          # 虎从脚下过去
add(26.95, drum(amp=0.40, f0=90, dur=0.9), 1.0, 0.0)  # 落地
add(26.16, bow(A3, 2.3, 0.34, 8.0, 0.4), 0.55, 0.0)

# ---- 八 · 一棒 ----
# 先留半拍空，劈下去才有力
for i, tt in enumerate([28.70, 28.92, 29.10]):
    add(tt, drum(amp=0.16 + i * 0.05, f0=150, dur=0.2), 1.0, 0.0)
add(29.15, bow(G4, 0.45, 0.30, 7.0, 0.2), 0.5, 0.0)
# 落棒
add(29.59, gong(1.05, 3.4, 72), 1.0, 0.0)
add(29.59, cymbal(1.0, 1.4), 1.0, 0.0)
add(29.59, drum(amp=0.85, f0=64, dur=1.3), 1.0, 0.0)
add(29.62, roar(0.55, 1.1, 120), 0.7, -0.2)
# 收势：板胡慢慢落
add(30.10, bow(D4, 0.8, 0.34), 0.5, -0.1)
add(30.95, bow(A3, 0.9, 0.30), 0.48, -0.05)
add(31.75, bow(G3, 1.4, 0.26), 0.46, 0.0)

# ---- 九 · 谢幕 ----
add(32.05, gong(0.85, 4.0, 78), 1.0, 0.0)
add(32.08, drum(amp=0.42, f0=88, dur=1.2), 1.0, 0.0)
# 慢板主题：D F G A D
for i, (tt, f) in enumerate([(32.7, D4), (33.5, F4), (34.3, G4), (35.1, A4), (36.0, D5)]):
    add(tt, bow(f, 1.0, 0.30, 4.6, 0.12), 0.55, (i % 2 - 0.5) * 0.2)
for i, tt in enumerate([32.7, 33.1, 33.5, 33.9, 34.3, 34.7, 35.1, 35.5, 36.0]):
    add(tt, pluck(D3 if i % 2 == 0 else A3, 1.6, 1.0), 0.34, 0.0)
add(36.6, cymbal(0.30, 1.2), 1.0, 0.0)
add(37.0, gong(0.35, 1.6, 110), 1.0, 0.0)

# ---------------------------------------------------------------- 失败插片
if len(sys.argv) > 3 and sys.argv[3] == "fail":
    L[:] = 0
    R[:] = 0
    add(0.00, drum(amp=0.95, f0=68, dur=1.4), 1.0, 0.0)
    add(0.00, gong(0.55, 2.4, 76), 1.0, 0.0)
    add(0.02, cymbal(0.45, 1.0), 1.0, 0.1)
    add(0.06, bow(D3, 1.7, 0.34, 4.0, 0.1), 0.55, -0.1)
    add(0.30, bow(F3 * 0.5, 1.4, 0.26, 3.2, 0.2), 0.5, 0.1)
    add(0.95, drum(amp=0.30, f0=120, dur=0.5), 1.0, 0.0)
    add(1.45, drum(amp=0.24, f0=140, dur=0.4), 1.0, 0.0)
    add(1.95, pluck(D3, 1.2, 1.0), 0.4, 0.0)

# ---------------------------------------------------------------- 收尾
# 淡入淡出
fade_in = int(0.25 * SR)
L[:fade_in] *= np.linspace(0, 1, fade_in)
R[:fade_in] *= np.linspace(0, 1, fade_in)
tail = int(1.2 * SR)
L[-tail:] *= np.linspace(1, 0, tail)
R[-tail:] *= np.linspace(1, 0, tail)

mix = np.stack([L, R], axis=1)[: int(SR * DUR)]
mix = np.tanh(mix * 0.9) * 0.92
peak = np.max(np.abs(mix)) or 1
mix = mix / peak * 0.86

out = np.int16(mix * 32767)
with wave.open(sys.argv[2] if len(sys.argv) > 2 else "film.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(out.tobytes())
print("写了", DUR, "秒")
