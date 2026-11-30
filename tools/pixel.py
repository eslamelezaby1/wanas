from PIL import Image
import base64, io, math, sys

def hexc(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2],16), int(h[2:4],16), int(h[4:6],16), a)

def mix(c, t, k):
    return tuple(int(c[i]*(1-k)+t[i]*k) for i in range(3)) + (c[3],)

BLACK = (20,10,6,255); WHITE = (255,250,240,255)

class Sprite:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.px = [[None]*w for _ in range(h)]
        s.mat = [[None]*w for _ in range(h)]
    def put(s, x, y, c, m=None):
        x, y = int(x), int(y)
        if 0 <= x < s.w and 0 <= y < s.h:
            s.px[y][x] = c; s.mat[y][x] = m
    def rect(s, x, y, w, h, c, m=None):
        for j in range(h):
            for i in range(w): s.put(x+i, y+j, c, m)
    def ell(s, cx, cy, rx, ry, c, m=None):
        for y in range(s.h):
            for x in range(s.w):
                if ((x+0.5-cx)/rx)**2 + ((y+0.5-cy)/ry)**2 <= 1: s.put(x, y, c, m)
    def shade(s):
        out = [row[:] for row in s.px]
        for y in range(s.h):
            for x in range(s.w):
                m = s.mat[y][x]
                if not m: continue
                same = lambda dx, dy: 0 <= x+dx < s.w and 0 <= y+dy < s.h and s.mat[y+dy][x+dx] == m
                base = s.px[y][x]
                if not same(1,0) or not same(2,0) or not same(0,1):
                    out[y][x] = mix(base, (40,20,40), 0.28)
                elif not same(-1,0) or not same(0,-1):
                    out[y][x] = mix(base, (255,250,230), 0.30)
        s.px = out
    def outline(s):
        add = []
        for y in range(s.h):
            for x in range(s.w):
                if s.px[y][x]: continue
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    xx, yy = x+dx, y+dy
                    if 0 <= xx < s.w and 0 <= yy < s.h and s.px[yy][xx] and s.px[yy][xx][3] == 255:
                        add.append((x, y, mix(s.px[yy][xx], BLACK, 0.72))); break
        for x, y, c in add: s.px[y][x] = c

def blit(img, sp, ox, oy, alpha=1.0):
    for y in range(sp.h):
        for x in range(sp.w):
            c = sp.px[y][x]
            if not c: continue
            X, Y = ox+x, oy+y
            if 0 <= X < img.width and 0 <= Y < img.height:
                a = c[3]/255*alpha
                b = img.getpixel((X, Y))
                img.putpixel((X, Y), tuple(int(c[i]*a + b[i]*(1-a)) for i in range(3)) + (255,))

# ---------------- Uncle Sayed ----------------
def sayed():
    s = Sprite(28, 44)
    SK = hexc('#C98A52'); GAL = hexc('#A9C3D6'); HAIR = hexc('#1E1A18')
    s.rect(9, 36, 3, 5, SK, 'skin2'); s.rect(15, 36, 3, 5, SK, 'skin2')
    s.rect(7, 40, 6, 2, hexc('#6B4226'), 'slip'); s.rect(14, 40, 6, 2, hexc('#6B4226'), 'slip')
    for y in range(17, 38):
        t = (y-17)/20
        hw = 6.5 + t*2.5 + (1.5*math.sin(t*math.pi) if t < 0.85 else 0)
        for x in range(28):
            if abs(x+0.5-13.5) <= hw: s.put(x, y, GAL, 'gal')
    s.rect(3, 19, 4, 12, GAL, 'arm'); s.ell(5, 32, 2.2, 2.2, SK, 'hand')
    s.rect(20, 12, 4, 9, GAL, 'arm2'); s.ell(22, 11, 2.3, 2.3, SK, 'hand2')
    s.rect(11, 15, 5, 3, SK, 'neck')
    s.ell(13.5, 9.5, 7.2, 8, SK, 'skin')
    s.ell(6.2, 10, 1.4, 2, SK, 'ear'); s.ell(20.8, 10, 1.4, 2, SK, 'ear2')
    for y in range(0, 9):
        for x in range(28):
            if s.mat[y][x] == 'skin' and (y < 5 or (y < 8 and (x < 8 or x > 19))):
                s.put(x, y, HAIR, 'hair')
    s.shade()
    # glass of tea in raised hand
    s.rect(20, 3, 5, 7, hexc('#E4EEF0'), 'glass')
    s.rect(21, 5, 3, 4, hexc('#A3431A')); s.put(21, 5, hexc('#C8642E')); s.rect(20, 3, 5, 1, hexc('#FFFFFF'))
    s.put(24, 4, hexc('#FFFFFF')); s.ell(22, 11, 2.3, 2.3, SK)
    # face details
    D = hexc('#141414')
    for x in (9,10,11): s.put(x, 7, D)
    for x in (16,17,18): s.put(x, 7, D)
    s.put(10, 9, WHITE); s.put(11, 9, D); s.put(11, 10, D)
    s.put(17, 9, WHITE); s.put(16, 9, D); s.put(16, 10, D)
    s.put(13, 11, mix(SK, BLACK, 0.3)); s.put(14, 12, mix(SK, BLACK, 0.3)); s.put(13, 12, mix(SK, WHITE, 0.2))
    s.put(9, 12, hexc('#D9785A')); s.put(18, 12, hexc('#D9785A'))
    for x in range(9, 19): s.put(x, 13, D)
    for x in range(10, 18): s.put(x, 12, D) if x not in (13, 14) else None
    for x in (8, 9, 10, 11, 16, 17, 18, 19): s.put(x, 14, D)
    s.put(8, 15, D); s.put(19, 15, D)
    s.put(12, 15, hexc('#7A2E1E')); s.put(13, 15, hexc('#7A2E1E')); s.put(14, 15, hexc('#7A2E1E'))
    s.put(13, 16, hexc('#5A1E12'))
    GD = mix(GAL, BLACK, 0.35)
    s.put(13, 17, GD); s.put(13, 18, GD); s.put(13, 19, GD); s.put(12, 18, GD); s.put(14, 18, GD)
    for y in (22, 25): s.put(13, y, hexc('#F2F2EA'))
    for x in range(28):
        if s.mat[37][x] == 'gal': s.put(x, 37, mix(GAL, BLACK, 0.3))
    s.outline(); return s

# ---------------- Avatar ----------------
def avatar(hair, skin, shirt, pants, shoes, long_hair=False, asleep=False, glass=False, glasses=False):
    s = Sprite(24, 40)
    HA, SK, SH, PA, SO = map(hexc, (hair, skin, shirt, pants, shoes))
    s.rect(7, 27, 4, 10, PA, 'leg'); s.rect(13, 27, 4, 10, PA, 'leg2')
    s.rect(6, 36, 5, 2, SO, 'shoe'); s.rect(13, 36, 6, 2, SO, 'shoe2')
    for y in range(16, 28):
        hw = 6 if y < 26 else 5.5
        for x in range(24):
            if abs(x+0.5-12) <= hw: s.put(x, y, SH, 'shirt')
    s.rect(3, 17, 3, 9, SH, 'arm'); s.ell(4.5, 27, 2, 2, SK, 'hand')
    if glass:
        s.rect(18, 17, 3, 5, SH, 'arm2'); s.ell(18.5, 22, 2, 2, SK, 'hand2')
    else:
        s.rect(18, 17, 3, 9, SH, 'arm2'); s.ell(19.5, 27, 2, 2, SK, 'hand2')
    s.rect(10, 14, 4, 3, SK, 'neck')
    s.ell(12, 8.5, 6.6, 7.4, SK, 'skin')
    for y in range(0, 16):
        for x in range(24):
            m = s.mat[y][x]
            if m == 'skin' and (y < 5 or (y < 7 and (x < 7 or x > 17))): s.put(x, y, HA, 'hair')
    s.ell(12, 3.2, 7, 3.6, HA, 'hair')
    if long_hair:
        s.rect(4, 4, 3, 13, HA, 'hairL'); s.rect(17, 4, 3, 13, HA, 'hairR')
    s.shade()
    D = hexc('#141414')
    if asleep:
        for x in (8, 9): s.put(x, 9, D)
        for x in (14, 15): s.put(x, 9, D)
        s.put(11, 12, mix(SK, BLACK, 0.4)); s.put(12, 12, mix(SK, BLACK, 0.4))
    else:
        s.put(8, 8, WHITE); s.put(9, 8, D); s.put(9, 9, D)
        s.put(15, 8, WHITE); s.put(14, 8, D); s.put(14, 9, D)
        s.put(10, 12, hexc('#7A2E1E')); s.put(11, 13, hexc('#7A2E1E')); s.put(12, 13, hexc('#7A2E1E')); s.put(13, 12, hexc('#7A2E1E'))
    if glasses:
        G = hexc('#2C2C2A')
        for x in range(7, 11): s.put(x, 7, G); s.put(x, 10, G)
        for x in range(13, 17): s.put(x, 7, G); s.put(x, 10, G)
        for y in (8, 9): s.put(7, y, G); s.put(10, y, G); s.put(13, y, G); s.put(16, y, G)
        s.put(11, 8, G); s.put(12, 8, G)
    s.put(7, 11, mix(SK, hexc('#E06A5A'), 0.4)); s.put(16, 11, mix(SK, hexc('#E06A5A'), 0.4))
    for y in range(16, 26): pass
    if glass:
        s.rect(17, 16, 5, 6, hexc('#E4EEF0'))
        s.rect(18, 18, 3, 3, hexc('#A3431A')); s.rect(17, 16, 5, 1, WHITE); s.put(18, 18, hexc('#C8642E'))
        s.ell(18.5, 22, 2, 2, SK)
    s.outline(); return s

# ---------------- Tea cart ----------------
def cart():
    s = Sprite(56, 40)
    WOOD = hexc('#9A6234'); DW = hexc('#6E4220'); TOP = hexc('#7A4A24')
    s.rect(2, 18, 48, 3, TOP, 'top')
    s.rect(3, 21, 46, 11, WOOD, 'box')
    s.rect(49, 18, 6, 2, TOP, 'handle')
    s.rect(4, 13, 10, 5, hexc('#3E3B39'), 'stove')
    s.rect(4, 4, 9, 9, hexc('#B9BEC2'), 'kettle'); s.ell(8.5, 5, 4.5, 2.5, hexc('#B9BEC2'), 'kettle')
    s.rect(13, 6, 3, 2, hexc('#B9BEC2'), 'spout'); s.rect(7, 1, 3, 2, hexc('#8D9296'), 'lid')
    s.rect(31, 10, 5, 8, hexc('#F1EFE8'), 'jar'); s.rect(31, 8, 5, 2, hexc('#D85A30'), 'jarlid')
    s.ell(42, 14, 4.2, 3.5, hexc('#5E9A2C'), 'mint')
    s.ell(8, 34, 5, 5, hexc('#3A2A1E'), 'wheel'); s.ell(43, 34, 5, 5, hexc('#3A2A1E'), 'wheel2')
    s.shade()
    for x in range(3, 49):
        s.put(x, 24, DW); s.put(x, 28, DW)
    for (px, py) in ((12, 22), (30, 26), (20, 30), (40, 22)): s.put(px, py, DW)
    for x in (3, 48):
        for y in range(21, 32): s.put(x, y, DW)
    for gx in (17, 22, 27):
        s.rect(gx, 12, 3, 6, hexc('#E4EEF0')); s.rect(gx, 14, 3, 4, hexc('#A3431A')); s.rect(gx, 12, 3, 1, WHITE)
    s.put(5, 12, hexc('#F7B32B')); s.put(7, 12, hexc('#E2522E')); s.put(9, 12, hexc('#F7B32B')); s.put(11, 12, hexc('#E2522E'))
    s.put(6, 6, WHITE); s.put(6, 7, WHITE)
    s.put(41, 12, hexc('#8CC84B')); s.put(43, 13, hexc('#8CC84B'))
    for wx in (8, 43):
        s.put(wx, 34, hexc('#C4C8CC')); s.put(wx-1, 34, hexc('#C4C8CC')); s.put(wx, 33, hexc('#C4C8CC'))
        for d in (-3, -2, 2, 3): s.put(wx+d, 34, hexc('#6E5A4A')); s.put(wx, 34+d, hexc('#6E5A4A'))
    s.outline(); return s

def bubble(img, x, y, w, h, tail_x):
    W = (255,255,255,255); O = (60,50,46,255)
    for j in range(h):
        for i in range(w):
            corner = (i in (0, w-1)) and (j in (0, h-1))
            if corner: continue
            edge = i in (0, w-1) or j in (0, h-1) or ((i in (1, w-2)) and (j in (1, h-2)))
            img.putpixel((x+i, y+j), O if (i in (0, w-1) or j in (0, h-1)) else W)
    for i in (1, w-2):
        for j in (1, h-2): img.putpixel((x+i, y+j), O)
    for k in range(4):
        for i in range(-3+k, 4-k):
            img.putpixel((tail_x+i, y+h-1+k), O if abs(i) == 3-k else W)
    img.putpixel((tail_x, y+h+3), O)

