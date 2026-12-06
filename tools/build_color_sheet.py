from PIL import Image, ImageDraw, ImageFont

SERIF = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc"
SERIFB = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"
SANS = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"

BG = (16, 12, 10)
INK = (242, 233, 216)
GOLD = (201, 162, 39)
DIM = (140, 128, 112)

def F(path, size, idx=2):
    try:
        return ImageFont.truetype(path, size, index=idx)
    except Exception:
        return ImageFont.truetype(path, size)

def crop(name, size=240):
    im = Image.open(f"/workspace/shiyi/tools/out/{name}").convert("RGB")
    w, h = im.size
    box = (int(w * 170 / 940), int(h * 60 / 720), int(w * 770 / 940), int(h * 660 / 720))
    return im.crop(box).resize((size, size), Image.LANCZOS)

def center(d, xy, text, font, fill):
    x, y = xy
    w = d.textlength(text, font=font)
    d.text((x - w / 2, y), text, font=font, fill=fill)

# ---------------- 十缸染液 ----------------
names = [
    ("靛蓝", "板蓝根 · 浸七遍", "s_靛蓝.png"),
    ("花青", "板蓝根 · 浸四遍", "s_花青.png"),
    ("月白", "板蓝根 · 只浸一遍", "s_月白.png"),
    ("茜草", "茜草根", "s_茜草.png"),
    ("红花", "红花饼", "s_红花.png"),
    ("栀子", "栀子果", "s_栀子.png"),
    ("槐米", "槐米 · 偏绿黄", "s_槐米.png"),
    ("赭石", "赭石矿", "s_赭石.png"),
    ("苏木", "苏木心材", "s_苏木.png"),
    ("五倍子", "五倍子加铁 · 近黑", "s_五倍子.png"),
]

W = 1328
tw, gap = 116, 10
r1x = (W - (tw * 10 + gap * 9)) // 2
row1_y = 128
tiles = [(crop(n[2], size=tw), n[0], n[1]) for n in names]

# ---------------- 套色结果 ----------------
recipes = [
    ("plan0.png", "靛蓝 · 再浸一遍", "同一缸往下沉", "#284d84", "#22416f"),
    ("plan1.png", "靛蓝 → 栀子", "黄叠蓝上转苔绿", "#284d84", "#677244"),
    ("plan2.png", "靛蓝 → 茜草（左半）", "一块布上两个色", "#284d84", "#614144"),
    ("plan3.png", "月白 → 槐米 / 赭石", "上下各蘸一缸", "#7ba1c4", "#946f3b"),
    ("plan4.png", "苏木 → 栀子（中心一点）", "紫里透一团暖", "#5e2a55", "#915939"),
]
rw = 240
r2x = (W - (rw * 5 + 14 * 4)) // 2
row2_y = row1_y + tw + 52 + 64
row2 = [(crop(r[0], size=rw), r[1], r[2], r[3], r[4]) for r in recipes]

H = row2_y + rw + 78

im = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(im)

# 背景一点布纹质感
for i in range(0, H, 3):
    d.line([(0, i), (W, i)], fill=(18 + (i % 7), 14, 11))

f_title = F(SERIFB, 40, 0)
f_sub = F(SANS, 15, 0)
f_name = F(SERIF, 17, 0)
f_src = F(SANS, 10.5, 0)
f_tag = F(SANS, 12.5, 0)
f_note = F(SANS, 11, 0)

d.text((46, 40), "扎 染 · 十 缸 染 液", font=f_title, fill=INK)
d.text((W - 46 - d.textlength("一缸一色，色还能往上套：蓝叠黄转绿，蓝叠红转紫", font=f_sub), 58),
       "一缸一色，色还能往上套：蓝叠黄转绿，蓝叠红转紫", font=f_sub, fill=DIM)
d.line([(46, 104), (W - 46, 104)], fill=(70, 56, 34), width=1)

for i, (tile, nm, src) in enumerate(tiles):
    x = r1x + i * (tw + gap)
    im.paste(tile, (x, row1_y))
    d.rectangle([x, row1_y, x + tw - 1, row1_y + tw - 1], outline=(58, 46, 30))
    center(d, (x + tw / 2, row1_y + tw + 10), nm, f_name, GOLD)
    center(d, (x + tw / 2, row1_y + tw + 33), src, f_src, DIM)

d.text((r1x, row2_y - 40), "套 色", font=F(SERIFB, 20, 0), fill=INK)
d.text((r1x + 66, row2_y - 34), "同一块布，一缸压一缸", font=f_note, fill=DIM)

for i, (tile, nm, note, c1, c2) in enumerate(row2):
    x = r2x + i * (rw + 14)
    im.paste(tile, (x, row2_y))
    d.rectangle([x, row2_y, x + rw - 1, row2_y + rw - 1], outline=(58, 46, 30))
    # 两个小色点 + 结果
    d.ellipse([x + 2, row2_y + rw + 12, x + 16, row2_y + rw + 26], fill=c1, outline=(0, 0, 0))
    d.text((x + 20, row2_y + rw + 12), "→", font=f_tag, fill=DIM)
    d.ellipse([x + 38, row2_y + rw + 12, x + 52, row2_y + rw + 26], fill=c2, outline=(0, 0, 0))
    d.text((x + 58, row2_y + rw + 11), nm, font=f_tag, fill=INK)
    d.text((x + 2, row2_y + rw + 34), note, font=f_note, fill=DIM)

im.save("/workspace/扎染-十缸套色.png")
print("saved", im.size)

# ---------------- 两轮叠染 ----------------
a = crop("r1.png", size=360)
b = crop("r2.png", size=360)
W3, H3 = 900, 560
im3 = Image.new("RGB", (W3, H3), BG)
d3 = ImageDraw.Draw(im3)
d3.text((46, 34), "扎 染 · 两 轮 叠 染", font=F(SERIFB, 34, 0), fill=INK)
d3.text((46, 88), "第一轮的白花，是「染没上去」；第二轮的花，是「旧色没被盖住」。", font=f_sub, fill=DIM)
im3.paste(a, (70, 140))
im3.paste(b, (470, 140))
d3.rectangle([70, 140, 430, 500], outline=(58, 46, 30))
d3.rectangle([470, 140, 830, 500], outline=(58, 46, 30))
d3.text((70, 510), "① 靛蓝整幅泡一遍，拆线", font=f_tag, fill=INK)
d3.text((470, 510), "② 再缝一轮，茜草整幅泡一遍，拆线", font=f_tag, fill=INK)
d3.text((70, 532), "花是布的白", font=f_note, fill=DIM)
d3.text((470, 532), "花是底下那层靛蓝", font=f_note, fill=DIM)
im3.save("/workspace/扎染-两轮叠染.png")
print("saved", im3.size)
