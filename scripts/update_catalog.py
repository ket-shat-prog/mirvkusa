"""Ежедневное обновление каталога с mir-vkusa.ru.
Берёт товары в наличии из списков разделов, цены и фото; описания скачивает только для новых позиций
(остальные берёт из прошлого catalog.json), чтобы не нагружать сайт."""
import re, json, html, time, datetime, urllib.request, ssl
B = 'https://mir-vkusa.ru'
CATS = ['vino','shampanskoe','viski','konyak','vodka','dzhin','rom','tekila','liker','vermuty_aperitivy','pivo','sidr',
        'spirtnoy_napitok','bezalkogolnaya_produktsiya','gastronomiya','soputstvuyushchie_tovary']
LIMIT = 800   # пробная версия: сколько позиций держать в приложении (0 = все)
UA = {'User-Agent': 'Mozilla/5.0 (compatible; MirVkusaApp/1.0)'}

def get(u):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(B + u, headers=UA), timeout=40) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as e:
            time.sleep(5 * (i + 1))
    return ''

def txt(s): return html.unescape(re.sub(r'<[^>]+>', ' ', s)).replace('\xa0', ' ').strip()
def num(s): d = re.sub(r'\D', '', txt(s)); return int(d) if d else None

def listing(c):
    seen, items = set(), []
    for p in range(1, 80):
        h = get(f'/catalog/{c}/?PAGEN_1={p}')
        new = 0
        for cd in h.split('<div class="product-item">')[1:]:
            m = re.search(r'class="product-item__link"\s+href="([^"]+)"\s*>(.*?)</a>', cd, re.S)
            if not m or m.group(1) in seen: continue
            seen.add(m.group(1)); new += 1
            pr = re.search(r'price__(?:ordinary|current)"\s*>(.*?)</span>', cd, re.S)
            old = re.search(r'price__old"\s*>(.*?)</span>', cd, re.S)
            img = re.search(r'data-src=["\']([^"\']+)', cd)
            art = re.search(r'product-item__article"\s*>\s*(\d+)', cd)
            y = {'u': m.group(1), 'n': re.sub(r'\s+', ' ', txt(m.group(2))), 'p': num(pr.group(1)) if pr else None,
                 'i': img.group(1) if img else '', 'a': art.group(1) if art else '', 'c': c,
                 'd': [txt(x) for x in re.findall(r'product-item__color"\s*>(.*?)</span>', cd, re.S) if txt(x)]}
            vip = re.search(r'price__vip"\s*>\s*<span>(.*?)</span>', cd, re.S)
            if vip and num(vip.group(1)):          # цена по скидочной карте: обычная цена = зачёркнутая
                y['pv'] = num(vip.group(1))
                if y['p'] is None and old: y['p'] = num(old.group(1))
            elif old and num(old.group(1)): y['po'] = num(old.group(1))
            items.append(y)
        if new == 0: break
        time.sleep(0.5)
    return items

def detail(u):
    h = get(u); d = {}
    for n, v in re.findall(r'char-short__name"\s*>(.*?)</span>\s*<span\s+class="char-short__value"\s*>(.*?)</span>', h, re.S):
        d[txt(n).rstrip(':')] = re.sub(r'\s+', ' ', txt(v))
    m = re.search(r'catalog-product__main-char-title"\s*>(.*?)</div>', h, re.S)
    if m: d['desc'] = re.sub(r'\s*\n\s*', '\n', html.unescape(re.sub(r'<br\s*/?>', '\n', m.group(1))).replace('\xa0', ' ')).strip()
    big = re.search(r'["\'](/upload/iblock/[^"\']+\.(?:jpe?g|png|webp))', h)
    if big: d['img'] = big.group(1)
    return d

def main():
    try: old = {x['u']: x for x in json.load(open('catalog.json'))['items']}
    except Exception: old = {}
    items = []
    for c in CATS:
        got = listing(c); print(c, len(got), flush=True); items += got
    if len(items) < 300:
        raise SystemExit('Слишком мало товаров, сайт не ответил. Каталог не трогаю.')
    if LIMIT: items = items[:LIMIT]
    new = 0
    for y in items:
        o = old.get(y['u'])
        keys = ('co', 'rg', 'gr', 'tt', 'pa', 'ds', 'bi')
        if o and any(k in o for k in keys):
            for k in keys:
                if k in o: y[k] = o[k]
            continue
        d = detail(y['u']); new += 1; time.sleep(1)
        for k, kk in (('Страна','co'),('Регион','rg'),('Сорт винограда','gr'),('Вкус','tt'),('Подходит к','pa'),('desc','ds'),('img','bi')):
            if d.get(k): y[kk] = d[k][:1500] if kk == 'ds' else d[k]
    json.dump({'updated': datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC'), 'items': items},
              open('catalog.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    try:
        sh = json.loads(get('/local/ajax/json-shops.php?site=s1'))[0]['iva']['shops']
        if len(sh) > 5:
            json.dump([{k: s[k] for k in ('id','description','location','premium_vine','phones')} for s in sh],
                      open('shops.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    except Exception as e: print('shops', e)
    print('готово:', len(items), 'товаров, новых описаний', new)

if __name__ == '__main__': main()
