#!/usr/bin/env python3
"""Лента статей: забирает текстовые посты из публичного телеграм-канала (t.me/s/<канал>) и сохраняет feed.json.
Только текст: ссылки на фото из Telegram со временем перестают работать."""
import html, json, re, sys, time, urllib.request
from datetime import datetime, timezone

CHANNEL = 'premiumwinensk'
MAX_POSTS = 120          # сколько последних постов держать в ленте
MIN_LEN = 120            # короткие объявления без текста пропускаем
BAN = re.compile(r'₽|\d\s*руб|\bруб\.|цен[аыуе]\b|ценам|брон|ждём|ждем|приходите|запис[ьа]тесь|по ссылке', re.I)
UA = {'User-Agent': 'Mozilla/5.0 (compatible; MirVkusaFeed/1.0)'}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def clean(fragment):
    s = re.sub(r'<br\s*/?>', '\n', fragment)
    s = re.sub(r'<tg-emoji[^>]*>.*?</tg-emoji>', '', s, flags=re.S)
    s = re.sub(r'<i class="emoji"[^>]*>.*?</i>', '', s, flags=re.S)
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    # убрать эмодзи и пиктограммы
    s = re.sub('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D\u20E3\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF]', '', s)
    s = re.sub(r'#\S+', '', s)                 # хэштеги
    # строки с ценами, бронью и приглашениями не берём в ленту
    s = '\n'.join(l for l in s.split('\n') if not BAN.search(l))
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r' *\n *', '\n', s)
    s = re.sub(r'\n{3,}', '\n\n', s)
    return s.strip()


def parse(page):
    posts = []
    for block in re.split(r'<div class="tgme_widget_message_wrap', page)[1:]:
        m = re.search(r'data-post="[^/"]+/(\d+)"', block)
        if not m:
            continue
        pid = int(m.group(1))
        t = re.search(r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>\s*(?:<div class="tgme_widget_message_footer|<div class="tgme_widget_message_reactions|</div>)', block, re.S)
        d = re.search(r'<time datetime="([^"]+)"', block)
        posts.append({'id': pid, 'text': clean(t.group(1)) if t else '', 'date': d.group(1) if d else ''})
    return posts


def to_article(p):
    lines = [l.strip() for l in p['text'].split('\n') if l.strip()]
    if not lines:
        return None
    title = lines[0]
    body = lines[1:]
    if len(title) > 110:          # длинный первый абзац: заголовок из первого предложения
        m = re.match(r'(.{20,110}?[.!?…])\s', title + ' ')
        if m:
            body = [title[len(m.group(1)):].strip()] + body
            title = m.group(1)
        else:
            title = title[:100].rsplit(' ', 1)[0] + '…'
            body = [p['text']]
    title = title.rstrip('.:')
    text = '\n'.join(body).strip()
    words = len(p['text'].split())
    return {'id': p['id'], 'date': p['date'], 'title': title, 'text': text,
            'min': max(1, round(words / 180)), 'url': f'https://t.me/{CHANNEL}/{p["id"]}'}


def main():
    seen, before = {}, None
    for _ in range(25):
        url = f'https://t.me/s/{CHANNEL}' + (f'?before={before}' if before else '')
        posts = parse(get(url))
        if not posts:
            break
        for p in posts:
            seen[p['id']] = p
        nb = min(p['id'] for p in posts)
        if before is not None and nb >= before:
            break
        before = nb
        good = [p for p in seen.values() if len(p['text']) >= MIN_LEN]
        if len(good) >= MAX_POSTS or before <= 1:
            break
        time.sleep(1)
    good = sorted((p for p in seen.values() if len(p['text']) >= MIN_LEN), key=lambda p: -p['id'])[:MAX_POSTS]
    items = [a for a in map(to_article, good) if a]
    if len(items) < 3:
        print('Слишком мало постов, feed.json не трогаю', file=sys.stderr)
        sys.exit(0)
    out = {'updated': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'channel': CHANNEL, 'items': items}
    with open(sys.argv[1] if len(sys.argv) > 1 else 'feed.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('статей:', len(items))


if __name__ == '__main__':
    main()
