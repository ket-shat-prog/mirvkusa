#!/usr/bin/env python3
"""Вырезает белый фон у фото бутылок: заливка от краёв по почти белым пикселям → прозрачность. Результат b/<id>.webp."""
import hashlib, io, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFilter, ImageChops

SITE = 'https://mir-vkusa.ru'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'b'
os.makedirs(OUT, exist_ok=True)

def bid(u): return hashlib.md5(u.encode()).hexdigest()[:12]

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=30) as r: return r.read()

def cutout(data):
    im = Image.open(io.BytesIO(data)).convert('RGBA')
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
    if im.mode == 'RGBA':
        im = Image.alpha_composite(bg, im)
    rgb = im.convert('RGB')
    w, h = rgb.size
    work = rgb.copy(); px = work.load()
    seeds = [(x, 0) for x in range(0, w, 8)] + [(x, h - 1) for x in range(0, w, 8)] + [(0, y) for y in range(0, h, 8)] + [(w - 1, y) for y in range(0, h, 8)]
    for s in seeds:
        r, g, b = px[s]
        if min(r, g, b) >= 232 and px[s] != (255, 0, 255):
            ImageDraw.floodfill(work, s, (255, 0, 255), thresh=22)
    # маска: залитое = фон
    r, g, b = work.split()
    m = Image.merge('RGB', (r, g, b)).point(lambda v: v)
    diff = ImageChops.difference(work, Image.new('RGB', work.size, (255, 0, 255))).convert('L')
    alpha = diff.point(lambda v: 0 if v < 3 else 255)
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    if alpha.getbbox() is None: return None
    out = rgb.convert('RGBA'); out.putalpha(alpha)
    bb = alpha.point(lambda v: 255 if v > 20 else 0).getbbox()
    if not bb: return None
    out = out.crop((max(0, bb[0] - 4), max(0, bb[1] - 4), min(w, bb[2] + 4), min(h, bb[3] + 4)))
    out.thumbnail((420, 520))
    # заглушка «нет фото»: почти ничего не осталось
    cov = out.getchannel('A').point(lambda v: 255 if v > 128 else 0).histogram()[255] / (out.size[0] * out.size[1] or 1)
    return out, cov

def work(x):
    i = bid(x['u']); path = f'{OUT}/{i}.webp'
    if os.path.exists(path): return x['u'], i, 'cached'
    for src in [x.get('i'), x.get('bi')]:
        if not src: continue
        try:
            data = get(src if src.startswith('http') else SITE + src)
            res = cutout(data)
            if not res: continue
            img, cov = res
            if cov < 0.04: return x['u'], None, 'empty'
            img.save(path, 'WEBP', quality=78, method=4)
            return x['u'], i, 'ok'
        except Exception as e:
            err = str(e)[:60]
    return x['u'], None, 'fail'

if __name__ == '__main__':
    # python cutout.py catalog.json b   → вырезает фон у новых товаров и проставляет поле b в catalog.json
    cat_path = sys.argv[1]
    cat = json.load(open(cat_path))
    items = cat['items']
    lim = time.time() + float(os.environ.get('TLIM', '900'))
    todo = [x for x in items if not os.path.exists(f'{OUT}/{bid(x["u"])}.webp')]
    stats = {}
    with ThreadPoolExecutor(4) as ex:
        futs = [ex.submit(work, x) for x in todo]
        for f in futs:
            left = lim - time.time()
            if left <= 0: break
            try:
                u, i, st = f.result(timeout=max(1, left)); stats[st] = stats.get(st, 0) + 1
            except Exception: break
        ex.shutdown(wait=False, cancel_futures=True)
    n = 0
    for x in items:
        i = bid(x['u'])
        if os.path.exists(f'{OUT}/{i}.webp'): x['b'] = i; n += 1
        else: x.pop('b', None)
    json.dump(cat, open(cat_path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('новых:', len(todo), stats, '| с вырезанным фото:', n, 'из', len(items))
