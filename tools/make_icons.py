"""Generates the tray icons and the app icon from the same pixel-art code."""
import sys; sys.path.insert(0, 'tools')
from PIL import Image
from pixel import sayed, hexc, mix

# tray: a tea glass silhouette
def glass(size, color, tea=None):
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y in range(3, 15):
        inset = 0 if y < 13 else 1
        for x in range(4 + inset, 12 - inset):
            edge = x in (4 + inset, 11 - inset) or y in (3, 14)
            c = color if (edge or not tea) else (tea if y > 6 else (0, 0, 0, 0))
            if not tea and not edge and y > 6: c = color
            if not tea and not edge and y <= 6: c = (0, 0, 0, 0)
            im.putpixel((x, y), c)
    for (x, y) in ((6, 0), (7, 1), (9, 0), (10, 1)):
        im.putpixel((x, y), color)
    return im.resize((size, size), Image.NEAREST)

black = (0, 0, 0, 255)
glass(16, black).save('src/assets/trayTemplate.png')
glass(32, black).save('src/assets/trayTemplate@2x.png')
glass(16, (60, 50, 46, 255), (163, 67, 26, 255)).save('src/assets/tray.png')
glass(32, (60, 50, 46, 255), (163, 67, 26, 255)).save('src/assets/tray@2x.png')

# app icon: Uncle Sayed's head on a warm tile
s = sayed()
tile = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
bg = hexc('#E9C98F'); bd = hexc('#6E2A12')
for y in range(32):
    for x in range(32):
        corner = (x < 2 or x > 29) and (y < 2 or y > 29)
        if corner: continue
        tile.putpixel((x, y), bd if x in (0, 31) or y in (0, 31) or ((x in (1, 30)) and (y in (1, 30))) else bg)
for y in range(0, 26):
    for x in range(s.w):
        c = s.px[y][x]
        if c and 2 <= x + 2 < 30 and y + 5 < 30:
            tile.putpixel((x + 2, y + 5), c)
tile.resize((1024, 1024), Image.NEAREST).save('build/icon.png')
print('ok')
