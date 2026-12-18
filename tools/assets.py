# Builds img/ (4K + 1920 webp, phone bands) and film/ (8-frame sprite atlases) from the approved KASANE assets.
# Run from the repo root: python tools/assets.py   (PIL + cv2, no ffmpeg)
import cv2, sys
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
A = 'C:/Users/uriya/fb-reels/wa/sites/japanese/assets/'
ZW = 0.84                                   # phone band: share of the frame width (keeps the whole nori / plate)
FOC = {'j1': .50, 'j2': .50, 'j3': .55}     # phone focal x per hold (brief)
CLIPS = {'k1': ('j1', 'j2'), 'k2': ('j2', 'j3')}
PER, COLS = 8, 4

def band(im, fx, out_w):
    S, H = im.size; cw = ZW * S; x0 = max(0, min(S - cw, fx * S - cw / 2))
    b = im.crop((round(x0), 0, round(x0 + cw), H))
    return b.resize((out_w, round(H * out_w / cw)), Image.LANCZOS)

def still(n):
    im = Image.open(A + n + '.png').convert('RGB'); assert im.size == (3840, 2160)
    im.save(f'img/{n}-3840.webp', quality=86, method=6)
    im.resize((1920, 1080), Image.LANCZOS).save(f'img/{n}-1920.webp', quality=84, method=6)
    band(im, FOC[n], 1440).save(f'img/{n}-m1440.webp', quality=86, method=6)
    band(im, FOC[n], 960).save(f'img/{n}-m960.webp', quality=84, method=6)
    if n == 'j3': im.resize((1200, 675), Image.LANCZOS).crop((0, 22, 1200, 652)).save('img/og.jpg', quality=86)
    return n

def save_atlas(frames, path, q):
    w, h = frames[0].size; rows = (len(frames) + COLS - 1) // COLS
    at = Image.new('RGB', (w * COLS, h * rows))
    for j, fr in enumerate(frames): at.paste(fr, ((j % COLS) * w, (j // COLS) * h))
    at.save(path, quality=q, method=4)

def clip(k):
    cap = cv2.VideoCapture(A + k + '.mp4'); n = int(cap.get(7)); a, b = FOC[CLIPS[k][0]], FOC[CLIPS[k][1]]
    D, M = [], []
    for i in range(n):
        ok, fr = cap.read()
        if not ok: break
        im = Image.fromarray(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB))
        D.append(im.filter(ImageFilter.UnsharpMask(1.2, 40, 2)))
        t = i / max(1, n - 1); t = t * t * (3 - 2 * t)
        M.append(band(im, a + (b - a) * t, 960).filter(ImageFilter.UnsharpMask(1, 40, 2)))
    for x in range(0, len(D), PER):
        save_atlas(D[x:x + PER], f'film/d/{k}_a{x // PER:02d}.webp', 82)
        save_atlas(M[x:x + PER], f'film/m/{k}_a{x // PER:02d}.webp', 80)
    return k, len(D), M[0].size

if __name__ == '__main__':
    with ProcessPoolExecutor(5) as ex:
        print(list(ex.map(still, ['j1', 'j2', 'j3'])))
        print(list(ex.map(clip, ['k1', 'k2'])))
