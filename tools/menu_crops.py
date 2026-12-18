# Tall 3:4 crops of the approved stills for the menu's sticky picture (one per tab). Native pixels, no upscaling.
from PIL import Image
A = 'C:/Users/uriya/fb-reels/wa/sites/japanese/assets/'
CROPS = {'maki': ('j3', .66), 'omakase': ('j3', .27), 'nigiri': ('j2', .52), 'ramen': ('j1', .50)}  # (still, centre x)
for tab, (n, cx) in CROPS.items():
    im = Image.open(A + n + '.png').convert('RGB'); W, H = im.size; cw = round(H * 3 / 4)
    x0 = max(0, min(W - cw, round(cx * W - cw / 2)))
    c = im.crop((x0, 0, x0 + cw, H))
    c.save(f'img/menu-{tab}-1620.webp', quality=86, method=6)
    c.resize((810, 1080), Image.LANCZOS).save(f'img/menu-{tab}-810.webp', quality=84, method=6)
    print(tab, c.size)
