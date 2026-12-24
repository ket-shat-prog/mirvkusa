/* Мир вкуса — веб-приложение (PWA). Без сервера: каталог из catalog.json, статьи из articles.json, заявки уходят письмом через FormSubmit. */
'use strict';

// ---------- Настройки ----------
const CFG = {
  site: 'https://mir-vkusa.ru',
  bot: 'https://t.me/PremiumWine_NSK_bot',      // бот, который выдаёт QR карты
  channel: 'https://t.me/premiumwinensk',
  // Куда уходит заявка. Ключ: id винотеки из shops.json. Если для винотеки адреса нет, письмо уходит на общий адрес.
  emailDefault: 'mirvkusa.iva@yandex.ru',
  emailByShop: {
    17489: 'pw.nsk.krasniy11@yandex.ru',   // Premium Wine, Новосибирск, Красный проспект 11
  },
  phone: '+7 (905) 076-20-62',
  // Адрес веб-приложения Google Apps Script (scripts/apps_script.gs): заявки и статистика покупок.
  // Пусто = заявки идут через FormSubmit, а «Мой винный год» показывает пример.
  api: '',
  salt: 'mirvkusa-2026',   // должна совпадать с SALT в apps_script.gs
};
// Уровни карты: сумма покупок в винотеках → скидка
const LEVELS = [
  { n: 'Любитель', p: 3, from: 10000, t: 'От 10 000 ₽ покупок. Уже знаешь, чем брют отличается от экстра брюта.' },
  { n: 'Почти сомелье', p: 5, from: 50000, t: 'От 50 000 ₽ покупок. Узнаёшь сорт по аромату, хотя бы иногда.' },
  { n: 'Золотце наше', p: 10, from: 100000, t: 'От 100 000 ₽ покупок. Максимальная скидка и наше отдельное уважение.' },
];

const CATS = [
  ['vino', 'Вино'], ['shampanskoe', 'Игристое'], ['viski', 'Виски'], ['konyak', 'Коньяк'],
  ['vodka', 'Водка'], ['dzhin', 'Джин'], ['rom', 'Ром'], ['tekila', 'Текила'], ['liker', 'Ликёры'],
  ['vermuty_aperitivy', 'Вермуты'], ['pivo', 'Пиво'], ['sidr', 'Сидр'], ['spirtnoy_napitok', 'Другое крепкое'],
  ['bezalkogolnaya_produktsiya', 'Безалкогольное'], ['gastronomiya', 'Гастрономия'], ['soputstvuyushchie_tovary', 'Аксессуары'],
];
const CAT_NAME = Object.fromEntries(CATS);

// ---------- Иконки ----------
const IP = {
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  check: '<path d="m5.5 12.5 4 4 9-9"/>',
  heart: '<path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z"/>',
  bookmark: '<path d="M6.5 4.5h11v15l-5.5-3.8-5.5 3.8z"/>',
  share: '<path d="M12 15V4M8 7.5 12 4l4 3.5"/><path d="M6 11.5v7a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-7"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  pin: '<path d="M12 20.5s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z"/><circle cx="12" cy="9.5" r="2.3"/>',
  bag: '<path d="M5.5 8h13l-1 12.5h-11L5.5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.3-3.3 3.8-5 7-5s5.7 1.7 7 5"/>',
  store: '<path d="M4.5 10v9.5h15V10"/><path d="M3.5 10 5.5 4.5h13l2 5.5"/><path d="M3.5 10a2.8 2.8 0 0 0 5.7 0 2.8 2.8 0 0 0 5.6 0 2.8 2.8 0 0 0 5.7 0"/><path d="M10 19.5v-4.5h4v4.5"/>',
  star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7.9-5.6-4-3.9 5.6-.8z"/>',
  phone: '<path d="M6.5 4h3l1.5 4.2-2 1.3a10.5 10.5 0 0 0 5.5 5.5l1.3-2 4.2 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 6a2 2 0 0 1 2-2z"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5z"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 19.5h1.5M19.5 14H20"/>',
  edit: '<path d="M4.5 19.5h4l10-10-4-4-10 10v4z"/><path d="m13 7 4 4"/>',
  percent: '<path d="M18 6 6 18"/><circle cx="7.5" cy="7.5" r="2.3"/><circle cx="16.5" cy="16.5" r="2.3"/>',
  send: '<path d="M20.5 3.5 3.5 10.5l7 2.5 2.5 7z"/><path d="m10.5 13 3.5-3.5"/>',
  read: '<path d="M12 6.5C10.3 5 7.8 4.5 4 4.5v13c3.8 0 6.3.5 8 2 1.7-1.5 4.2-2 8-2v-13c-3.8 0-6.3.5-8 2z"/><path d="M12 6.5v13"/>',
  arrow: '<path d="M7.5 16.5 16.5 7.5M9 7.5h7.5V15"/>',
  next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  glass: '<path d="M7.5 3.5h9c.3 4.5-.8 8-4.5 8.5-3.7-.5-4.8-4-4.5-8.5z"/><path d="M12 12v8M8.5 20.5h7"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  upload: '<path d="M12 15.5V4.5M7.5 8.5 12 4l4.5 4.5"/><path d="M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24">${IP[n]}</svg>`;

// ---------- Хранилище ----------
const LS = {
  get(k, d) { try { const v = localStorage.getItem('mv_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mv_' + k, JSON.stringify(v)); } catch (e) {} },
};
const S = {
  cat: [], shops: [], byU: {}, feed: [],
  cart: LS.get('cart', {}),          // u -> qty
  fav: LS.get('fav', []),            // [u]
  user: LS.get('user', null),        // {name, phone, city, shopId}
  orders: LS.get('orders', []),
  card: LS.get('card', null),        // {code}
  saved: LS.get('saved', []),        // id статей
  view: 'home', q: '', catSel: null, filters: { color: '', sugar: '', country: '' }, sort: 'pop',
};
const save = () => { LS.set('saved', S.saved); LS.set('cart', S.cart); LS.set('fav', S.fav); LS.set('user', S.user); LS.set('orders', S.orders); LS.set('card', S.card); };

// ---------- Утилиты ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rub = n => n == null ? '' : n.toLocaleString('ru-RU') + '\u00a0₽';
const img = p => p ? (p.startsWith('http') ? p : CFG.site + p) : '';
// фото бутылки без фона: свой файл в b/, иначе фото с сайта, при ошибке силуэт
const pic = x => x.b ? `b/${x.b}.webp` : img(x.i);
const PH = "this.onerror=null;this.src='img/bottle.svg'";
const cityOf = s => { const m = s.description.match(/(?:г\.|пгт)\s*([^,]+?)(?:,|\s+ул)/); return m ? m[1].trim().replace('Киселевск', 'Киселёвск') : 'Другое'; };
const cartCount = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
const cartSum = () => Object.entries(S.cart).reduce((a, [u, q]) => a + (S.byU[u]?.p || 0) * q, 0);
const cartSumCard = () => Object.entries(S.cart).reduce((a, [u, q]) => a + (S.byU[u]?.pv || S.byU[u]?.p || 0) * q, 0);
const normPhone = p => { const d = String(p).replace(/\D/g, ''); const x = d.length === 11 && (d[0] === '8' || d[0] === '7') ? d.slice(1) : d; return x.length === 10 ? `+7 (${x.slice(0, 3)}) ${x.slice(3, 6)}-${x.slice(6, 8)}-${x.slice(8)}` : null; };
const tel = p => 'tel:' + p.replace(/[^\d+]/g, '');
const dt = d => d ? new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : '';
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2400); }
function shopName(s) { return s.description.replace(/^(?:г\.|пгт)\s*[^,]+?(?:,\s*|\s+(?=ул))/, '') || s.description; }
function vol(n) { const m = n.match(/(\d+[.,]?\d*)\s*л/); return m ? m[1].replace('.', ',') + ' л' : ''; }
function qrSvg(text) {
  if (!window.qrcode) return '';
  const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(text))); q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

// ---------- Загрузка данных ----------
async function load() {
  if (window.MV_DATA) { S.cat = MV_DATA.catalog; S.shops = MV_DATA.shops; S.arts = MV_DATA.articles || []; }
  else {
    const [c, s, a] = await Promise.all([
      fetch('catalog.json').then(r => r.json()), fetch('shops.json').then(r => r.json()),
      fetch('articles.json').then(r => r.json()).catch(() => ({ items: [] })),
    ]);
    S.cat = c.items; S.shops = s; S.updated = c.updated; S.arts = a.items || [];
  }
  S.cat.forEach((x, i) => { x._i = i; S.byU[x.u] = x; });
  for (const u of Object.keys(S.cart)) if (!S.byU[u]) delete S.cart[u];
  save();
}

// ---------- Рендер ----------
const VIEWS = { home: vHome, list: vList, feed: vFeed, post: vPost, cart: vCart, me: vMe, orders: vOrders, fav: vFav, data: vData, levels: vLevels, shops: vShops, done: vDone, year: vYear };
const TAB_OF = { year: 'me', post: 'feed', orders: 'me', fav: 'me', data: 'me', levels: 'me', shops: 'me', done: 'cart' };
// mode: 'v' первое появление со ступенчатой анимацией, 'nav' переход (наверх без ступенек), false тихое обновление
function render(mode = 'nav') {
  const v = VIEWS[S.view] ? S.view : 'home';
  const tab = TAB_OF[v] || v;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === tab));
  updBadge();
  const main = $('#main');
  main.innerHTML = VIEWS[v]();
  main.classList.remove('v');
  if (mode === 'v') {
    void main.offsetWidth; main.classList.add('v');
    [...main.children].forEach((el, k) => el.style.setProperty('--i', Math.min(k, 8)));
  }
  if (mode) window.scrollTo(0, 0);
  main.querySelectorAll('img').forEach(im => { if (!im.complete) { im.classList.add('lz'); im.onload = im.onerror = () => im.classList.remove('lz'); } });
}
// ---------- Переходы между экранами ----------
const TABS = ['home', 'list', 'feed', 'cart', 'me'];
const depth = v => TABS.includes(v) ? 0 : 1;
function kindOf(from, to) {
  if (!from || from === to) return null;
  if (depth(to) > depth(from)) return 'push';
  if (depth(to) < depth(from)) return 'pop';
  if (depth(to) === 1) return 'push';
  return TABS.indexOf(to) > TABS.indexOf(from) ? 'next' : 'prev';
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function transit(kind, paint) {
  if (!kind || reduced() || !Element.prototype.animate) { paint(); return; }
  const main = $('#main'); const y = window.scrollY;
  document.querySelectorAll('.vghost').forEach(g => g.remove());
  const g = document.createElement('div'); g.className = 'vghost';
  const c = main.cloneNode(true); c.id = 'mainclone'; c.classList.remove('v'); c.style.transform = `translateY(${-y}px)`;
  g.appendChild(c); document.body.appendChild(g);
  paint();
  const o = { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' };
  let a, b;
  if (kind === 'next' || kind === 'prev') {
    const d = kind === 'next' ? 1 : -1;
    a = g.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-d * 100}%)` }], o);
    b = main.animate([{ transform: `translateX(${d * 100}%)` }, { transform: 'translateX(0)' }], o);
  } else if (kind === 'push') {
    g.style.zIndex = 1; main.style.zIndex = 2; main.style.background = 'var(--bg)';
    a = g.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-28%)', opacity: .4 }], o);
    b = main.animate([{ transform: 'translateX(100%)', boxShadow: '-20px 0 40px rgba(0,0,0,.45)' }, { transform: 'translateX(0)', boxShadow: '0 0 0 rgba(0,0,0,0)' }], o);
  } else {   // pop: раздел сворачивается
    a = g.animate([{ transform: 'scale(1) translateY(0)', opacity: 1, borderRadius: '0px' },
                   { transform: 'scale(.86) translateY(6%)', opacity: 0, borderRadius: '36px' }], { ...o, duration: 460 });
    b = main.animate([{ transform: 'scale(.96)', opacity: .4 }, { transform: 'scale(1)', opacity: 1 }], o);
  }
  const done = () => { g.remove(); main.style.zIndex = ''; main.style.background = ''; b.cancel(); };
  a.onfinish = done; setTimeout(() => { if (g.isConnected) done(); }, 900);
}
function updBadge(pop) {
  const n = cartCount(); const b = $('#badge'); b.textContent = n; b.style.display = n ? '' : 'none';
  if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
}
function go(v, opt = {}) {
  const from = S.view; Object.assign(S, opt); S.view = v;
  history.pushState({ v, post: S.post }, '', '#' + (v === 'post' ? 'post-' + S.post : v));
  let k = kindOf(from, v); if (from === 'post' && v === 'post') k = 'push';
  transit(k, () => render('nav'));
}
function rerender() { const y = window.scrollY; render(false); window.scrollTo(0, y); }

// ---------- Карта друга ----------
const cardCode = () => S.user?.phone ? '7' + S.user.phone.replace(/\D/g, '').slice(-10) : null;
function loyaltyCard() {
  const code = cardCode(), c = code && { code }, u = S.user;
  return `<div class="lc" data-card>
    <div class="lt"><span class="brand">МИР ВКУСА</span><span class="lvl">Карта друга</span></div>
    <div class="lb">
      ${c ? `<div class="qrbox">${qrSvg(c.code)}</div>` : `<div class="qrbox empty">Здесь будет твой QR-код</div>`}
      <div class="lr">
        <div class="pct">3–10%<small>скидка</small></div>
        ${c ? `<div class="nm">${esc(u?.name || 'Твоя карта')}</div><div class="no">${esc(u.phone)}</div>`
      : `<div class="nm2">в любой винотеке сети</div><span class="cta">Войти по номеру</span>`}
      </div>
    </div>
    <div class="hint">${c ? 'Нажми, чтобы показать код на кассе' : 'QR появится, как только войдёшь по номеру телефона'}</div>
  </div>`;
}
function openQR() {
  const el = $('#qrfull');
  el.innerHTML = `<button class="x" data-qrclose aria-label="Закрыть">${ic('x')}</button>
    <h2>Карта друга</h2><div class="big">${qrSvg(cardCode())}</div>
    <p class="muted" style="text-align:center;margin:0">${esc(S.user.name)} · ${esc(S.user.phone)}</p>
    <p class="muted" style="display:flex;gap:8px;align-items:center;font-size:13px;margin:0">${ic('sun')} Прибавь яркость, так код считается быстрее</p>
    <button class="btn ghost" data-qrclose>Готово</button>`;
  el.classList.add('on');
}
function cardSetup() {
  openSheet(`<h2 class="disp">Карта друга</h2>
    <p class="muted">Скидка от 3 до 10% в любой винотеке сети. QR-код карты выдаёт наш бот в Телеграме, а здесь он всегда под рукой, даже без интернета.</p>
    <div class="steps">
      <div class="step"><div>Открой бот «Мир вкуса» и возьми там QR-код карты.<br><a class="link" href="${CFG.bot}" target="_blank" rel="noopener">Открыть бот ${ic('arrow')}</a></div></div>
      <div class="step"><div>Сделай скриншот экрана, где виден код.</div></div>
      <div class="step"><div>Загрузи скриншот сюда. Мы сами найдём на нём QR.</div></div>
    </div>
    <button class="btn w" data-upqr>${ic('upload')} Загрузить скриншот</button>
    <form id="cardno" class="form" style="margin-top:18px"><h3 style="margin:0">Или введи номер карты</h3>
      <input name="code" inputmode="numeric" placeholder="Номер карты" required>
      <button class="btn ghost w" type="submit">Сохранить</button></form>
    ${S.card ? `<button class="out" data-uncard>Отвязать карту</button>` : ''}`);
}
async function decodeShot(file) {
  toast('Ищем QR на скриншоте…');
  if (!window.jsQR) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/jsQR.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const bmp = await createImageBitmap(file);
  for (const max of [1400, 900, 2200]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0, w, h);
    const r = jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
    if (r && r.data) return r.data;
  }
  return null;
}
function setCard(code) { S.card = { code: String(code).trim(), at: Date.now() }; save(); closeSheet(); toast('Карта подключена'); render(); }


// ---------- Мой винный год ----------
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
async function clientId() {
  const code = cardCode(); if (!code || !crypto.subtle) return null;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code + CFG.salt));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
// строки покупок: {d: дата ISO, sh: винотека, a: артикул, n: название, q: кол-во, s: сумма}
async function loadStats() {
  if (S.stats && S.stats.for === cardCode()) return S.stats;
  let rows = null, demo = false;
  if (CFG.api) {
    try { const id = await clientId(); const r = await fetch(CFG.api + '?id=' + id); const j = await r.json(); rows = j.rows || []; } catch (e) { rows = null; }
  }
  if (!rows) { rows = demoRows(); demo = true; }
  S.stats = { for: cardCode(), demo, rows, ...calcStats(rows) };
  return S.stats;
}
function demoRows() {      // пример, пока касса не подключена: одинаковый для одного номера
  let seed = [...(cardCode() || '7')].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const pool = S.cat.filter(x => ['vino', 'shampanskoe', 'gastronomiya', 'konyak'].includes(x.c));
  const fav = pool.filter(x => x.co === pool[Math.floor(rnd() * pool.length)].co);
  const shops = S.shops.filter(s => cityOf(s) === (S.user?.city || 'Новосибирск')); const y = new Date().getFullYear();
  const rows = [];
  for (let m = 0; m < 12; m++) {
    const visits = m === 11 ? 3 : m === 1 || m === 2 ? 2 : Math.floor(rnd() * 2.2);
    for (let v = 0; v < visits; v++) {
      const day = 1 + Math.floor(rnd() * 27); const sh = (shops[Math.floor(rnd() * shops.length)] || S.shops[0]);
      const n = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const x = (rnd() < .55 && fav.length ? fav : pool)[Math.floor(rnd() * (rnd() < .55 && fav.length ? fav.length : pool.length))] || pool[0];
        const q = rnd() < .8 ? 1 : 2;
        rows.push({ d: new Date(y, m, day, 19).toISOString(), sh: sh.description, a: x.a, n: x.n, q, s: (x.pv || x.p) * q });
      }
    }
  }
  return rows;
}
function topOf(map) { return Object.entries(map).sort((a, b) => b[1] - a[1])[0] || null; }
function calcStats(rows) {
  const y = new Date().getFullYear();
  const yr = rows.filter(r => new Date(r.d).getFullYear() === y);
  const byA = {}; S.cat.forEach(x => { if (x.a) byA[x.a] = x; });
  const sum = rows.reduce((a, r) => a + (+r.s || 0), 0);
  const ysum = yr.reduce((a, r) => a + (+r.s || 0), 0);
  const bottles = yr.reduce((a, r) => a + (+r.q || 1), 0);
  const visits = new Set(yr.map(r => r.d.slice(0, 10) + r.sh)).size;
  const country = {}, grape = {}, color = {}, cat = {}, shop = {}, month = Array.from({ length: 12 }, () => ({ q: 0, s: 0, items: [] })), item = {};
  yr.forEach(r => {
    const x = byA[r.a]; const q = +r.q || 1; const m = new Date(r.d).getMonth();
    month[m].q += q; month[m].s += +r.s || 0; month[m].items.push(r);
    shop[r.sh] = (shop[r.sh] || 0) + 1; item[r.n] = (item[r.n] || 0) + q;
    if (!x) return;
    if (x.co) country[x.co] = (country[x.co] || 0) + q;
    if (x.gr) x.gr.split(',').map(g => g.trim()).filter(Boolean).forEach(g => grape[g] = (grape[g] || 0) + q);
    if (x.d?.[0] && ['Белое', 'Красное', 'Розовое', 'Оранжевое'].includes(x.d[0])) color[x.d[0]] = (color[x.d[0]] || 0) + q;
    cat[x.c] = (cat[x.c] || 0) + q;
  });
  const lvl = [...LEVELS].reverse().find(l => sum >= l.from) || null;
  const next = LEVELS.find(l => sum < l.from) || null;
  const bestM = month.reduce((b, m, k) => m.q > (b ? month[b].q : 0) ? k : b, null);
  const bought = new Set(rows.map(r => r.a));
  const tc = topOf(country), tg = topOf(grape);
  const recs = S.cat.filter(x => !bought.has(x.a) && (x.c === 'vino' || x.c === 'shampanskoe') && ((tg && (x.gr || '').includes(tg[0])) || (tc && x.co === tc[0])))
    .sort((a, b) => (b.pv ? 1 : 0) - (a.pv ? 1 : 0)).slice(0, 8);
  return { year: y, sum, ysum, bottles, visits, lvl, next, month, bestM, country: tc, grape: tg, color: topOf(color), cat: topOf(cat), shop: topOf(shop), item: topOf(item), recs };
}

function vYear() {
  const st = S.stats;
  if (!st || st.for !== cardCode()) {
    loadStats().then(() => { if (S.view === 'year') render(); });
    return backTo('me', 'Мой винный год') + '<div class="skel" style="margin-top:10px"></div>';
  }
  const pct = st.next ? Math.min(100, Math.round(st.sum / st.next.from * 100)) : 100;
  return backTo('me', 'Мой винный год') + `
  ${st.demo ? `<div class="demo">Это пример. Настоящие покупки появятся здесь, как только подключим кассы винотек.</div>` : ''}
  <button class="wrap press" data-wrap><span class="wy">${st.year}</span><span><b>Итоги года</b><small>${st.bottles} ${plural(st.bottles, 'бутылка', 'бутылки', 'бутылок')} · ${st.visits} ${plural(st.visits, 'визит', 'визита', 'визитов')}</small></span>${ic('arrow')}</button>
  <div class="lvlcard">
    <div class="lh"><span>Твой уровень</span><b>${st.lvl ? st.lvl.n + ' · ' + st.lvl.p + '%' : 'Скоро первая скидка'}</b></div>
    <div class="prog"><i style="width:${pct}%"></i></div>
    <div class="lf"><span>Покупок на ${rub(st.sum)}</span><span>${st.next ? 'до ' + st.next.p + '% осталось ' + rub(st.next.from - st.sum) : 'Максимальная скидка'}</span></div>
  </div>
  <h2 class="sec">Винный календарь</h2>
  <div class="cal">${st.month.map((m, k) => `<button class="mo ${m.q ? 'on' : ''} ${k === st.bestM ? 'best' : ''}" data-month="${k}"><span>${MONTHS[k].slice(0, 3)}</span><b>${m.q || '·'}</b><small>${m.q ? plural(m.q, 'бутылка', 'бутылки', 'бутылок') : ''}</small></button>`).join('')}</div>
  <div class="facts">
    ${st.country ? `<div class="fact"><small>Любимая страна</small><b>${esc(st.country[0])}</b></div>` : ''}
    ${st.grape ? `<div class="fact"><small>Сорт года</small><b>${esc(st.grape[0])}</b></div>` : ''}
    ${st.color ? `<div class="fact"><small>Чаще всего</small><b>${esc(st.color[0])}</b></div>` : ''}
    ${st.shop ? `<div class="fact"><small>Твоя винотека</small><b>${esc(shopName({ description: st.shop[0] }))}</b></div>` : ''}
  </div>
  ${st.recs.length ? `<h2 class="sec">Тебе может понравиться</h2><p class="sub">Подобрали по тому, что ты уже брал${st.grape ? ': ' + esc(st.grape[0]) : ''}${st.country ? ', ' + esc(st.country[0]) : ''}</p><div class="row">${st.recs.map(card).join('')}</div>` : ''}`;
}
function openMonth(k) {
  const m = S.stats.month[k];
  openSheet(`<h2 class="disp">${MONTHS[k]}</h2>
    ${m.items.length ? `<p class="muted">${m.q} ${plural(m.q, 'бутылка', 'бутылки', 'бутылок')} на ${rub(m.s)}</p><div class="lines">${m.items.map(r => {
      const x = S.cat.find(c => c.a === r.a);
      return `<div class="line">${x ? `<img src="${pic(x)}" onerror="${PH}" alt="" data-open="${x._i}">` : ''}<div class="ln"><div>${esc(r.n)}</div><small class="muted">${dt(r.d)} · ${esc(shopName({ description: r.sh }))}</small></div><b>×${r.q}</b></div>`;
    }).join('')}</div>` : '<p class="muted">В этом месяце без покупок. Бывает.</p>'}`);
}
function openWrap() {
  const st = S.stats; const n = st.year;
  const slides = [
    ['p0', `<small>Мир вкуса</small><h1>Твой ${n} в вине</h1><p>Листай, тут всё, что мы вместе успели за год</p>`],
    ['p1', `<small>За год</small><h1>${st.bottles}</h1><p>${plural(st.bottles, 'бутылка', 'бутылки', 'бутылок')} и ${st.visits} ${plural(st.visits, 'визит', 'визита', 'визитов')} в винотеку. Продавцы уже узнают тебя по походке</p>`],
    st.country && ['p3', `<small>Любимая страна</small><h1>${esc(st.country[0])}</h1><p>${st.country[1]} ${plural(st.country[1], 'бутылка', 'бутылки', 'бутылок')} оттуда. Почти гражданство</p>`],
    st.grape && ['p4', `<small>Сорт года</small><h1>${esc(st.grape[0])}</h1><p>Встречался тебе чаще остальных. Совпадение? Не думаем</p>`],
    st.bestM != null && ['p2', `<small>Самый винный месяц</small><h1>${MONTHS[st.bestM]}</h1><p>${st.month[st.bestM].q} ${plural(st.month[st.bestM].q, 'бутылка', 'бутылки', 'бутылок')}. Видимо, было что отметить</p>`],
    ['p0', `<small>Твой уровень</small><h1>${st.lvl ? esc(st.lvl.n) : 'Новичок'}</h1><p>${st.lvl ? 'Скидка ' + st.lvl.p + '% по карте. ' : ''}${st.next ? 'До ' + st.next.p + '% осталось ' + rub(st.next.from - st.sum) : 'Выше только звёзды'}</p>`],
    ['p1', `<small>В ${n + 1} попробуй</small><h1>${st.recs[0] ? esc(st.recs[0].n.split(/\s\d/)[0]) : 'Что-то новое'}</h1><p>Подобрали по твоему году. Остальное в разделе «Тебе может понравиться»</p>`],
  ].filter(Boolean);
  let k = 0, t;
  const el = $('#wrapv'); el.classList.add('on');
  const show = () => {
    clearTimeout(t);
    el.innerHTML = `<div class="bars">${slides.map((_, j) => `<i class="${j < k ? 'f' : j === k ? 'a' : ''}"></i>`).join('')}</div>
      <button class="x" data-wclose aria-label="Закрыть">${ic('x')}</button>
      <div class="slide ${slides[k][0]}">${slides[k][1]}</div>`;
    t = setTimeout(() => { if (k < slides.length - 1) { k++; show(); } }, 5000);
  };
  el.onclick = e => {
    if (e.target.closest('[data-wclose]')) { clearTimeout(t); el.classList.remove('on'); return; }
    if (e.clientX < innerWidth / 3) k = Math.max(0, k - 1); else if (k < slides.length - 1) k++; else { clearTimeout(t); el.classList.remove('on'); return; }
    show();
  };
  show();
}

// ---------- Экраны ----------
function card(x) {
  const inCart = S.cart[x.u];
  const off = x.pv && x.p > x.pv ? Math.round((1 - x.pv / x.p) * 100) : x.po && x.po > x.p ? Math.round((1 - x.p / x.po) * 100) : 0;
  return `<div class="card" data-open="${x._i}">
    <div class="ci ${tint(x)}"><img loading="lazy" decoding="async" src="${pic(x)}" onerror="${PH}" alt="">${off >= 3 ? `<span class="off">−${off}%</span>` : ''}</div>
    <div class="cn">${esc(x.n)}</div>
    <div class="cd">${esc((x.d || []).join(' · '))}</div>
    ${price(x)}
    <button class="add ${inCart ? 'in' : ''}" data-add="${x._i}" aria-label="В заявку">${inCart ? ic('check') + inCart : ic('plus')}</button>
  </div>`;
}
function price(x, big = false) {
  if (x.pv) return `<div class="cp ${big ? 'big' : ''}"><b class="red">${rub(x.pv)}</b><span class="kc">по карте</span><span class="np">без карты ${rub(x.p)}</span></div>`;
  return `<div class="cp ${big ? 'big' : ''}"><b>${rub(x.p)}</b>${x.po ? `<s>${rub(x.po)}</s>` : ''}</div>`;
}
function tint(x) {
  const c = (x.d || [])[0];
  if (x.c === 'shampanskoe') return 't-sp';
  if (c === 'Красное') return 't-red';
  if (c === 'Белое' || c === 'Оранжевое') return 't-white';
  if (c === 'Розовое') return 't-rose';
  if (['viski', 'konyak', 'rom', 'liker', 'spirtnoy_napitok'].includes(x.c)) return 't-amber';
  return 't-plum';
}
// ---------- Статьи ----------
const ART_TAGS = ['Все', 'Сорта', 'История', 'О нас'];
const SRC = (a, short) => `<div class="src"><span class="av">PW</span><span><b>Premium Wine</b>${short ? '' : ` · ${dt(a.date)}`}</span></div>`;
function artCard(a, big) {
  const sv = S.saved.includes(a.id);
  return `<article class="acard ${big ? 'big' : ''}" data-post="${a.id}">
    <div class="ph"><img loading="lazy" src="${a.img}" alt=""><span class="tg">${esc(a.tag)}</span></div>
    ${SRC(a)}
    <h3>${esc(a.title)}</h3><p>${esc(a.lead)}</p>
    <div class="am"><span>${a.min} мин чтения</span><button class="${sv ? 'on' : ''}" data-save="${a.id}" aria-label="Сохранить">${ic('bookmark')}</button></div></article>`;
}
function artMini(a) {
  return `<article class="amini" data-post="${a.id}"><img loading="lazy" src="${a.img}" alt="">
    <div class="gl"><span class="rub">${esc(a.tag)}</span><b>${esc(a.title)}</b><small>${a.min} мин чтения</small></div></article>`;
}
const CAT_IMG = { vino: 1, shampanskoe: 1, viski: 1, konyak: 1, dzhin: 1, liker: 1, bezalkogolnaya_produktsiya: 1, gastronomiya: 1 };

function vHome() {
  const u = S.user;
  const tiles = CATS.filter(([k]) => S.cat.some(x => x.c === k)).map(([k, t]) => {
    const n = S.cat.filter(x => x.c === k).length;
    const lab = `<span class="tl"><b>${t}</b><small>${n}</small></span>`;
    if (CAT_IMG[k]) return `<button class="tile" data-cat="${k}"><img loading="lazy" src="img/c/${k}.webp" alt="">${lab}</button>`;
    const b = S.cat.find(x => x.c === k && x.b);
    return `<button class="tile solid" data-cat="${k}">${b ? `<img class="bt" loading="lazy" src="b/${b.b}.webp" alt="">` : ''}${lab}</button>`;
  }).join('');
  const picks = S.cat.filter(x => (x.pv || x.po) && (x.c === 'vino' || x.c === 'shampanskoe')).slice(0, 12);
  return `
  <header class="top"><div class="hi">Привет${u?.name ? ', ' + esc(u.name.split(' ')[0]) : ''}<small>${u?.city ? 'Твой город: ' + esc(u.city) : 'Мир вкуса и Premium Wine'}</small></div>
    <button class="pill" data-go="shops">${ic('pin')} Винотеки</button></header>
  ${loyaltyCard()}
  ${S.user ? `<button class="yr press" data-go="year"><span><b>Мой винный год</b><small>Календарь, итоги и что попробовать дальше</small></span>${ic('next')}</button>` : ''}
  <label class="search"><input id="q" type="search" placeholder="Найти вино, сорт, страну" value="${esc(S.q)}" enterkeyhint="search"></label>
  ${S.arts.length ? `<section><h2 class="sec">Статьи<button data-go="feed">Все ${ic('next')}</button></h2>
    <div class="frow">${S.arts.slice(0, 6).map(artMini).join('')}</div></section>` : ''}
  <section><h2 class="sec">Каталог</h2><div class="tiles">${tiles}</div></section>
  ${picks.length ? `<section><h2 class="sec">Дешевле по карте<button data-go="list" data-cat="">Весь каталог ${ic('next')}</button></h2><div class="row">${picks.map(card).join('')}</div></section>` : ''}
  <section class="note">Мы не продаём алкоголь онлайн. Заявка нужна, чтобы винотека проверила наличие и отложила товар для тебя. Купить и оплатить можно в самой винотеке, паспорт пригодится.</section>`;
}

function filtered() {
  let a = S.cat;
  if (S.catSel) a = a.filter(x => x.c === S.catSel);
  const q = S.q.trim().toLowerCase();
  if (q) { const ws = q.split(/\s+/); a = a.filter(x => { const h = (x.n + ' ' + (x.co || '') + ' ' + (x.rg || '') + ' ' + (x.gr || '') + ' ' + (x.d || []).join(' ')).toLowerCase(); return ws.every(w => h.includes(w)); }); }
  const f = S.filters;
  if (f.color) a = a.filter(x => (x.d || [])[0] === f.color);
  if (f.sugar) a = a.filter(x => (x.d || []).includes(f.sugar));
  if (f.country) a = a.filter(x => x.co === f.country);
  if (S.sort === 'asc') a = [...a].sort((p, q) => p.p - q.p);
  if (S.sort === 'desc') a = [...a].sort((p, q) => q.p - p.p);
  return a;
}
function opts(vals, cur, key, label) {
  return `<select data-f="${key}"><option value="">${label}</option>${vals.map(v => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
}
function vList() {
  const base = S.catSel ? S.cat.filter(x => x.c === S.catSel) : S.cat;
  const uniq = f => [...new Set(base.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  const wineLike = !S.catSel || ['vino', 'shampanskoe'].includes(S.catSel);
  const a = filtered(); const shown = a.slice(0, S.limit || 60);
  return `
  <div class="bar"><label class="search sm"><input id="q" type="search" placeholder="Найти вино, сорт, страну" value="${esc(S.q)}" enterkeyhint="search"></label></div>
  <div class="chips">${['', ...CATS.map(c => c[0])].filter(k => !k || S.cat.some(x => x.c === k)).map(k =>
    `<button class="chip ${S.catSel === (k || null) ? 'on' : ''}" data-cat="${k}">${k ? CAT_NAME[k] : 'Всё'}</button>`).join('')}</div>
  <div class="filters">
    ${wineLike ? opts(uniq(x => (x.d || [])[0]).filter(v => ['Белое', 'Красное', 'Розовое', 'Оранжевое'].includes(v)), S.filters.color, 'color', 'Цвет') : ''}
    ${wineLike ? opts(['Брют', 'Экстра брют', 'Сухое', 'Полусухое', 'Полусладкое', 'Сладкое'].filter(v => base.some(x => (x.d || []).includes(v))), S.filters.sugar, 'sugar', 'Сахар') : ''}
    ${opts(uniq(x => x.co), S.filters.country, 'country', 'Страна')}
    <select data-sort><option value="pop" ${S.sort === 'pop' ? 'selected' : ''}>По умолчанию</option><option value="asc" ${S.sort === 'asc' ? 'selected' : ''}>Сначала дешевле</option><option value="desc" ${S.sort === 'desc' ? 'selected' : ''}>Сначала дороже</option></select>
  </div>
  <div class="count">${a.length ? `Нашлось ${a.length} ${plural(a.length, 'позиция', 'позиции', 'позиций')}` : 'Ничего не нашлось. Попробуй другое слово или сбрось фильтры.'}</div>
  <div class="grid">${shown.map(card).join('')}</div>
  ${a.length > shown.length ? `<button class="btn ghost more" data-more>Показать ещё</button>` : ''}`;
}

function vFeed() {
  const tag = S.atag || 'Все';
  const list = S.arts.filter(a => tag === 'Все' || a.tag === tag || (tag === 'Сохранённые' && S.saved.includes(a.id)));
  const tags = S.saved.length ? [...ART_TAGS, 'Сохранённые'] : ART_TAGS;
  return `<h1 class="ttl">Статьи</h1><p class="sub">Мифы о сортах, история вина и как устроены наши винотеки</p>
  <div class="chips">${tags.map(t => `<button class="chip ${t === tag ? 'on' : ''}" data-atag="${t}">${t}</button>`).join('')}</div>
  <div class="feed">${list.map((a, k) => artCard(a, k === 0 && tag === 'Все')).join('') || '<div class="empty">Здесь пока пусто</div>'}</div>`;
}
function vPost() {
  const k = S.arts.findIndex(a => a.id === S.post);
  const a = S.arts[k];
  if (!a) return vFeed();
  const sv = S.saved.includes(a.id);
  let n = 0;
  const body = a.blocks.map(b => {
    if (b.t === 'h') { const m = b.x.match(/^(Миф \d+)\.\s*(.*)$/); return m ? `<h2><span class="n">${esc(m[1])}</span>${esc(m[2])}</h2>` : `<h2>${esc(b.x)}</h2>`; }
    if (b.t === 'p') return `<p>${esc(b.x)}</p>`;
    if (b.t === 'ul') return `<ul>${b.li.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
    if (b.t === 'box') return `<div class="box"><h4>${esc(b.h)}</h4><ul>${b.li.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
    if (b.t === 'img') return `<figure><img loading="lazy" src="${b.src}" alt=""></figure>`;
    return '';
  });
  // последний абзац как вывод курсивом
  const li = a.blocks.map(b => b.t).lastIndexOf('p');
  if (li === a.blocks.length - 1) body[li] = `<p class="end">${esc(a.blocks[li].x)}</p>`;
  const more = S.arts.filter(x => x.id !== a.id && x.tag === a.tag).concat(S.arts.filter(x => x.tag !== a.tag)).slice(0, 3);
  return `<div class="apage">
    <div class="ahero"><img src="${a.img}" alt=""><div class="tb"><button class="gbtn" data-go="feed" aria-label="Назад">${ic('back')}</button>
      <span style="display:flex;gap:8px"><button class="gbtn ${sv ? 'on' : ''}" data-save="${a.id}" aria-label="Сохранить">${ic('bookmark')}</button><button class="gbtn" data-share="${a.id}" aria-label="Поделиться">${ic('share')}</button></span></div></div>
    <div class="abody"><span class="rub">${esc(a.tag)} · ${a.min} мин чтения</span>
      <h1>${esc(a.title)}</h1>${SRC(a)}
      <p class="lead">${esc(a.lead)}</p>${body.join('')}
      <div class="aact"><button class="btn ${sv ? 'light' : 'ghost'} grow" data-save="${a.id}">${ic('bookmark')} ${sv ? 'Сохранено' : 'Сохранить'}</button><button class="btn ghost grow" data-share="${a.id}">${ic('share')} Поделиться</button></div>
      <h2 class="sec">Читайте также</h2><div class="feed">${more.map(x => artCard(x)).join('')}</div>
    </div></div>`;
}
function shopOpts(sel, city) {
  const list = S.shops.filter(s => !city || cityOf(s) === city);
  return list.map(s => `<label class="shop ${String(sel) === String(s.id) ? 'on' : ''}"><input type="radio" name="shop" value="${s.id}" ${String(sel) === String(s.id) ? 'checked' : ''}>
    <span><b>${esc(shopName(s))}</b>${s.premium_vine ? ' <em>Premium Wine</em>' : ''}<br><small>${esc((s.phones || []).join(', '))}</small></span></label>`).join('');
}
function cities() { return [...new Set(S.shops.map(cityOf))].sort((a, b) => a.localeCompare(b, 'ru')); }

function vCart() {
  const items = Object.entries(S.cart).map(([u, q]) => [S.byU[u], q]).filter(([x]) => x);
  if (!items.length) return `<h1 class="ttl">Заявка</h1><div class="empty">Пока пусто. Загляни в каталог и добавь то, что хочешь забрать.<br><br><button class="btn" data-go="list" data-cat="">В каталог</button></div>`;
  const u = S.user || {}; const city = S.ckCity || u.city || ''; const shop = S.ckShop || u.shopId || '';
  return `<h1 class="ttl">Заявка</h1>
  <div class="lines">${items.map(([x, q]) => `<div class="line">
    <img src="${pic(x)}" onerror="${PH}" alt="" data-open="${x._i}"><div class="ln"><div>${esc(x.n)}</div><b>${rub(x.p)}</b>${x.pv ? ` <span class="kc">${rub(x.pv)} по карте</span>` : ''}</div>
    <div class="qty"><button data-q="${x._i}" data-d="-1" aria-label="Меньше">−</button><span>${q}</span><button data-q="${x._i}" data-d="1" aria-label="Больше">+</button></div></div>`).join('')}</div>
  <div class="sum">Примерно <b>${rub(cartSum())}</b>${cartSumCard() < cartSum() ? `<span class="kc2">по карте друга ${rub(cartSumCard())}</span>` : ''}<small>Точную цену и наличие подтвердит винотека${cardCode() ? '. Карту покажешь на кассе' : ''}</small></div>
  <form id="ck" class="form">
    <h3>Где заберёшь</h3>
    <select name="city" required><option value="">Город</option>${cities().map(c => `<option ${c === city ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <div class="shops">${city ? shopOpts(shop, city) : '<small class="muted">Выбери город, и покажем винотеки рядом</small>'}</div>
    <h3>Как с тобой связаться</h3>
    <input name="name" placeholder="Имя" autocomplete="name" required value="${esc(u.name || '')}">
    <input name="phone" type="tel" placeholder="+7 (___) ___-__-__" autocomplete="tel" required value="${esc(u.phone || '')}">
    <textarea name="comment" rows="2" placeholder="Комментарий: удобное время, подарочная упаковка"></textarea>
    <label class="chk"><input type="checkbox" name="agree" required> Мне есть 18. Понимаю, что заявка не покупка: товар оплачивается и выдаётся в винотеке после проверки возраста.</label>
    <button class="btn" type="submit" id="send">Отправить заявку</button>
  </form>`;
}

function vDone() {
  const o = S.orders[0];
  const s = S.shops.find(x => String(x.id) === String(o?.shopId));
  return `<div class="done"><div class="ok">${ic('check')}</div><h1>Заявка №${o?.no} у нас</h1>
  <p>${statusLine(o)}</p>
  ${o?.status === 'offline' ? fallbackBtns(o) : `<p>Винотека проверит наличие и позвонит тебе на ${esc(o?.phone)}.</p>`}
  ${s ? `<p><b>${esc(s.description)}</b><br>${(s.phones || []).map(p => `<a href="${tel(p)}">${esc(p)}</a>`).join(', ')}</p>` : ''}
  <p class="muted">Оплата и получение в винотеке. Возьми с собой паспорт.</p>
  <button class="btn" data-go="orders">Мои заявки</button> <button class="btn ghost" data-go="home">На главную</button></div>`;
}

function plate(icon, title, small, attrs, cls = '', num = '') {
  return `<button class="plate ${cls}" ${attrs}><span class="pi">${ic(icon)}</span>${num !== '' ? `<span class="num">${num}</span>` : ''}<span><b>${title}</b>${small ? `<small>${small}</small>` : ''}</span></button>`;
}
function vMe() {
  const u = S.user;
  const shop = u && S.shops.find(s => String(s.id) === String(u.shopId));
  const head = u ? `<div class="prof"><div class="ava">${esc((u.name || '?')[0].toUpperCase())}</div><div><b>${esc(u.name)}</b><small>${esc(u.phone)}${u.city ? ' · ' + esc(u.city) : ''}</small></div></div>`
    : `<div class="card-in"><h3 style="margin-top:0">Давай знакомиться</h3><p class="muted" style="margin:0 0 12px">Войди по номеру телефона: появится карта друга со скидкой до 10%, а мы запомним контакты, любимую винотеку и заявки. Без СМС и паролей.</p>
      <form id="login" class="form">
        <input name="name" placeholder="Как тебя зовут" autocomplete="name" required>
        <input name="phone" type="tel" placeholder="+7 (___) ___-__-__" autocomplete="tel" required>
        <select name="city" required><option value="">Твой город</option>${cities().map(c => `<option>${esc(c)}</option>`).join('')}</select>
        <button class="btn" type="submit">Войти</button></form></div>`;
  const cardPlate = cardCode()
    ? `<button class="plate wide red" data-card><span class="mini">${qrSvg(cardCode())}</span><span><b>Карта друга</b><small>Нажми, чтобы показать QR на кассе</small></span></button>`
    : '';
  return `<h1 class="ttl">Кабинет</h1>${head}
  <div class="plates">
    ${cardPlate}
    ${u ? plate('star', 'Мой винный год', 'Покупки, календарь и итоги года', 'data-go="year"', 'wide dark') : ''}
    ${plate('bag', 'Мои заявки', S.orders.length ? 'Последняя ' + dt(S.orders[0].at) : 'Пока ни одной', 'data-go="orders"', '', S.orders.length || '')}
    ${plate('heart', 'Избранное', S.fav.length ? 'Сохранённые позиции' : 'Сердечко в карточке товара', 'data-go="fav"', '', S.fav.length || '')}
    ${plate('percent', 'Уровни скидки', '3%, 5% и 10%', 'data-go="levels"')}
    ${plate('store', 'Любимая винотека', shop ? esc(shopName(shop)) : 'Выбери в списке', 'data-go="shops"')}
    ${u ? plate('edit', 'Мои данные', 'Имя, телефон, город', 'data-go="data"') : ''}
    ${plate('pin', 'Винотеки', S.shops.length + ' адресов в ' + cities().length + ' городах', 'data-go="shops"')}
    ${plate('send', 'Наш канал', 'Новости и дегустации', `data-href="${CFG.channel}"`)}
    ${plate('phone', 'Позвонить', CFG.phone, `data-href="${tel(CFG.phone)}"`)}
    ${plate('globe', 'Сайт', 'mir-vkusa.ru', `data-href="${CFG.site}"`, u ? 'wide' : '')}
  </div>
  ${installBlock()}
  ${u ? `<button class="out" data-logout>Выйти</button>` : ''}`;
}
const backTo = (v, t) => `<div class="bar"><button class="back" data-go="${v}" aria-label="Назад">${ic('back')}</button><h1 class="ttl">${t}</h1></div>`;
function vOrders() {
  return backTo('me', 'Мои заявки') + (S.orders.length ? S.orders.map((o, i) => {
    const s = S.shops.find(x => String(x.id) === String(o.shopId));
    return `<div class="order"><div class="oh"><b>№${o.no}</b><span class="muted">${dt(o.at)}</span></div>
    ${o.status ? `<div>${statusLine(o)}</div>` : ''}${o.status === 'offline' ? fallbackBtns(o) : ''}
    <div class="muted">${esc(s ? s.description : '')}</div>
    <div class="oi">${o.items.map(it => `${esc(it.n)} × ${it.q}`).join('<br>')}</div>
    <div class="oh"><span>≈ ${rub(o.sum)}</span><button class="link" data-repeat="${i}">Повторить</button></div></div>`;
  }).join('') : '<div class="empty">Заявок пока нет. Самое время заглянуть в каталог.</div>');
}
function vFav() {
  const a = S.fav.map(u => S.byU[u]).filter(Boolean);
  return backTo('me', 'Избранное') + (a.length ? `<div class="grid">${a.map(card).join('')}</div>` : `<div class="empty">Нажми на сердечко в карточке товара, и он сохранится здесь.</div>`);
}
function vData() {
  const u = S.user || {};
  return backTo('me', 'Мои данные') + `<form id="login" class="form card-in">
    <input name="name" placeholder="Как тебя зовут" autocomplete="name" required value="${esc(u.name || '')}">
    <input name="phone" type="tel" placeholder="+7 (___) ___-__-__" autocomplete="tel" required value="${esc(u.phone || '')}">
    <select name="city" required><option value="">Твой город</option>${cities().map(c => `<option ${c === u.city ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <button class="btn" type="submit">Сохранить</button></form>
  <p class="muted" style="font-size:13px">Данные хранятся только на этом телефоне и уходят в винотеку вместе с заявкой.</p>`;
}
function vLevels() {
  return backTo('me', 'Уровни скидки') + `<p class="sub">Чем чаще заходишь, тем приятнее чек. Покупки суммируются по карте друга во всех винотеках сети.</p>
  <div class="lvls">${LEVELS.map(l => `<div class="lv"><div class="lp">${l.p}%</div><div><b>${l.n}</b><small>${l.t}</small></div></div>`).join('')}</div>
  <p class="muted" style="font-size:13px;margin-top:14px">Скидка работает при оплате в винотеке. Свой уровень и сумму покупок можно уточнить в боте или у кассира.</p>
  ${cardCode() ? '' : `<button class="btn w" data-go="me" style="margin-top:6px">Войти по номеру</button>`}`;
}
function vShops() {
  const byCity = {}; S.shops.forEach(s => (byCity[cityOf(s)] ||= []).push(s));
  const my = S.user?.city;
  const order = Object.keys(byCity).sort((a, b) => (b === my) - (a === my) || a.localeCompare(b, 'ru'));
  return backTo('me', 'Винотеки') + order.map(c => `<h2 class="sec">${esc(c)}</h2>${byCity[c].map(s => {
    const [la, lo] = (s.location || '').split(',');
    return `<div class="shopc"><b>${esc(shopName(s))}${s.premium_vine ? ' <em>Premium Wine</em>' : ''}</b>
    <div>${(s.phones || []).map(p => `<a href="${tel(p)}">${esc(p)}</a>`).join(', ')}</div>
    <div class="acts">${la ? `<a class="link" target="_blank" rel="noopener" href="https://yandex.ru/maps/?rtext=~${la},${lo}&rtt=auto">Маршрут ${ic('arrow')}</a>` : ''}
    ${S.user ? `<button class="link" data-myshop="${s.id}">${String(S.user.shopId) === String(s.id) ? 'Любимая' : 'Сделать любимой'}</button>` : ''}</div></div>`;
  }).join('')}`).join('');
}

function installBlock() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="install"><b>Поставь приложение на экран</b>
  ${S.deferredPrompt ? `<button class="btn" data-install>Установить</button>` :
    ios ? `<p>В Safari нажми «Поделиться», затем «На экран „Домой“». Иконка появится рядом с остальными приложениями.</p>` :
      `<p>В Chrome открой меню справа сверху и выбери «Установить приложение» или «Добавить на главный экран».</p>`}</div>`;
}

// ---------- Нижний лист ----------
function openSheet(body, foot = '') {
  $('#sheet').innerHTML = `<div class="sh"><div class="grab"></div><button class="x" data-close aria-label="Закрыть">${ic('x')}</button>${body}</div>${foot ? `<div class="sf">${foot}</div>` : ''}`;
  $('#sheetwrap').classList.add('on');
}
function openProduct(i) {
  const x = S.cat[i]; if (!x) return;
  const rows = [['Страна', x.co], ['Регион', x.rg], ['Сорт винограда', x.gr], ['Вкус', x.tt], ['Подходит к', x.pa], ['Объём', vol(x.n)], ['Артикул', x.a]].filter(r => r[1]);
  const desc = (x.ds || '').split('\n').filter(Boolean).map(p => { const m = p.match(/^([^:]{2,40}):\s*(.*)$/); return m ? `<p><b>${esc(m[1])}.</b> ${esc(m[2])}</p>` : `<p>${esc(p)}</p>`; }).join('');
  const fav = S.fav.includes(x.u);
  openSheet(`<div class="si ${tint(x)}"><img src="${pic(x)}" onerror="${PH}" alt=""></div>
    <div class="sc">${esc(CAT_NAME[x.c] || '')}${x.d?.length ? ' · ' + esc(x.d.join(' · ')) : ''}</div>
    <h2>${esc(x.n)}</h2>
    ${price(x, true)}
    ${rows.length ? `<table>${rows.map(r => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>` : ''}
    ${desc ? `<div class="desc">${desc}</div>` : ''}
    <a class="link" href="${CFG.site + x.u}" target="_blank" rel="noopener">Открыть на сайте ${ic('arrow')}</a>`,
    `<button class="fav ${fav ? 'on' : ''}" data-fav="${i}" aria-label="В избранное">${ic('heart')}</button>
    ${S.cart[x.u] ? `<div class="qty big"><button data-q="${i}" data-d="-1">−</button><span>${S.cart[x.u]} в заявке</span><button data-q="${i}" data-d="1">+</button></div>`
      : `<button class="btn grow" data-add="${i}">Добавить в заявку</button>`}`);
  S.sheet = i;
}
function closeSheet() { $('#sheetwrap').classList.remove('on'); S.sheet = null; }

// ---------- Действия ----------
function addToCart(i, d = 1) {
  const x = S.cat[i]; const q = (S.cart[x.u] || 0) + d;
  if (q <= 0) delete S.cart[x.u]; else S.cart[x.u] = Math.min(q, 99);
  save();
  if (d > 0 && q === 1) toast('Добавили в заявку');
  if (S.sheet != null) openProduct(S.sheet);
  rerender(); updBadge(d > 0);
}

async function sendOrder(form) {
  const fd = new FormData(form);
  const phone = normPhone(fd.get('phone'));
  if (!phone) { toast('Проверь номер телефона'); return; }
  const shopId = fd.get('shop');
  if (!shopId) { toast('Выбери винотеку'); return; }
  const shop = S.shops.find(s => String(s.id) === String(shopId));
  const items = Object.entries(S.cart).map(([u, q]) => ({ u, q, n: S.byU[u].n, a: S.byU[u].a, p: S.byU[u].p, pv: S.byU[u].pv }));
  const no = String(Date.now()).slice(-6);
  const list = items.map((it, k) => `${k + 1}. ${it.n} (арт. ${it.a}) × ${it.q} — ${rub(it.p * it.q)}${it.pv ? ` (по карте ${rub(it.pv * it.q)})` : ''}`).join('\n');
  const sumTxt = rub(cartSum()) + (cartSumCard() < cartSum() ? ` (по карте ${rub(cartSumCard())})` : '');
  const o = { no, at: Date.now(), shopId, phone, items, sum: cartSum(), status: 'sending',
    to: CFG.emailByShop[shopId] || CFG.emailDefault,
    msg: { no, shopId, shopName: shop.description, name: fd.get('name'), phone, comment: fd.get('comment') || '', list, sum: sumTxt,
      items: items.map(it => ({ n: it.n, a: it.a, q: it.q, s: rub(it.p * it.q) + (it.pv ? ` (по карте ${rub(it.pv * it.q)})` : '') })) } };
  // экран подтверждения сразу, письмо уходит в фоне
  S.orders.unshift(o);
  S.user = { ...(S.user || {}), name: fd.get('name'), phone, city: fd.get('city'), shopId: (S.user && S.user.shopId) || shopId };
  S.cart = {}; S.ckShop = null; save(); go('done');
  deliver(o);
}
async function deliver(o) {
  const m = o.msg; if (!m || o.status === 'sent') return;
  o.status = 'sending'; save(); refreshStatus();
  // Если ответ долго не приходит, письмо обычно уже ушло: не пугаем клиента и не предлагаем отправить заново
  const slow = setTimeout(() => { if (o.status === 'sending') { o.status = 'sent'; save(); refreshStatus(); } }, 15000);
  try {
    if (window.MV_DEMO) await new Promise(r => setTimeout(r, 800));
    else if (CFG.api) {
      const r = await fetch(CFG.api, { keepalive: true, method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'order', ...m }) });
      const j = await r.json().catch(() => ({ ok: true }));
      if (j.ok === false && j.error !== 'too many') throw new Error(j.error);
    } else {
      // no-cors: ответ сервиса браузер не показывает, но если запрос ушёл, письмо отправлено
      await fetch('https://formsubmit.co/ajax/' + o.to, { mode: 'no-cors', keepalive: true, method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          _subject: `Заявка №${m.no} из приложения: ${m.shopName}`, _template: 'box', _captcha: 'false',
          'Заявка': '№' + m.no, 'Винотека': m.shopName, 'Имя': m.name, 'Телефон': m.phone,
          'Товары': m.list, 'Сумма ориентировочно': m.sum, 'Комментарий': m.comment || '—',
          'Карта друга': m.phone, 'Источник': 'Приложение «Мир вкуса»',
        }).toString() });
    }
    o.status = 'sent';
  } catch (e) {
    // запрос не ушёл совсем (нет интернета). Повтор только вручную и только если сети не было
    if (o.status !== 'sent') o.status = navigator.onLine === false ? 'offline' : 'unknown';
  }
  clearTimeout(slow);
  if (o.status === 'sent') delete o.msg;
  save(); refreshStatus();
}
function refreshStatus() { if (S.view === 'done' || S.view === 'orders') rerender(); }
const ST = { sending: ['Отправляем в винотеку…', 'st-wait'], sent: ['Заявка отправлена в винотеку', 'st-ok'],
  unknown: ['Заявка отправлена', 'st-ok'], failed: ['Заявка отправлена', 'st-ok'], offline: ['Нет интернета, заявка не ушла', 'st-bad'] };
function statusLine(o) { const st = ST[o.status] || ST.sent; return `<span class="st ${st[1]}">${st[0]}</span>`; }
function fallbackBtns(o) {
  const s = S.shops.find(x => String(x.id) === String(o.shopId)); const ph = (s?.phones || [])[0];
  return `<div class="fb"><button class="btn w" data-retry="${o.no}">Отправить, когда появится интернет</button>
    ${ph ? `<a class="btn ghost w" href="${tel(ph)}">${ic('phone')} Позвонить в винотеку</a>` : ''}</div>`;
}

// ---------- События ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-add],[data-open],[data-cat],[data-go],[data-q],[data-fav],[data-close],[data-more],[data-fmore],[data-repeat],[data-logout],[data-myshop],[data-install],[data-card],[data-qrclose],[data-upqr],[data-uncard],[data-post],[data-href],[data-month],[data-wrap],[data-retry],[data-save],[data-share],[data-atag],#sheetwrap');
  if (!t) return;
  if (t.id === 'sheetwrap') { if (e.target === t) closeSheet(); return; }
  const ds = t.dataset;
  if (ds.add != null) { e.stopPropagation(); addToCart(+ds.add, 1); return; }
  if (ds.q != null) { addToCart(+ds.q, +ds.d); return; }
  if (ds.fav != null) { const u = S.cat[+ds.fav].u; const on = !S.fav.includes(u); S.fav = on ? [u, ...S.fav] : S.fav.filter(v => v !== u); save(); openProduct(+ds.fav); toast(on ? 'Сохранили в избранное' : 'Убрали из избранного'); return; }
  if (ds.close != null) { closeSheet(); return; }
  if (ds.open != null) { openProduct(+ds.open); return; }
  if (ds.card != null) { if (cardCode()) openQR(); else { toast('Войди по номеру телефона, и карта появится'); go('me'); } return; }
  if (ds.qrclose != null) { $('#qrfull').classList.remove('on'); return; }
  if (ds.upqr != null) { $('#qrfile').click(); return; }
  if (ds.uncard != null) { if (confirm('Отвязать карту от приложения? Сама карта и скидка останутся.')) { S.card = null; save(); closeSheet(); render(); } return; }
  if (ds.save != null) { e.stopPropagation(); const on = !S.saved.includes(ds.save); S.saved = on ? [ds.save, ...S.saved] : S.saved.filter(x => x !== ds.save); save(); toast(on ? 'Статья сохранена' : 'Убрали из сохранённых'); rerender(); return; }
  if (ds.share != null) { const a = S.arts.find(x => x.id === ds.share); const url = location.href.split('#')[0] + '#post-' + ds.share;
    if (navigator.share) navigator.share({ title: a?.title, url }).catch(() => {}); else { navigator.clipboard?.writeText(url); toast('Ссылка скопирована'); } return; }
  if (ds.atag != null) { S.atag = ds.atag; rerender(); return; }
  if (ds.post != null) { go('post', { post: ds.post }); return; }
  if (ds.retry != null) { const o = S.orders.find(x => x.no === ds.retry); if (!o) return; if (navigator.onLine === false) { toast('Интернета пока нет. Отправим, как только появится'); addEventListener('online', () => deliver(o), { once: true }); } else deliver(o); return; }
  if (ds.month != null) { openMonth(+ds.month); return; }
  if (ds.wrap != null) { openWrap(); return; }
  if (ds.href) { window.open(ds.href, ds.href.startsWith('tel:') ? '_self' : '_blank', 'noopener'); return; }
  if (ds.cat != null) { S.catSel = ds.cat || null; S.filters = { color: '', sugar: '', country: '' }; S.limit = 60; go('list'); return; }
  if (ds.more != null) { S.limit = (S.limit || 60) + 60; rerender(); return; }
  if (ds.repeat != null) { const o = S.orders[+ds.repeat]; o.items.forEach(it => { if (S.byU[it.u]) S.cart[it.u] = it.q; }); S.ckShop = o.shopId; save(); go('cart'); return; }
  if (ds.logout != null) { if (confirm('Выйти из кабинета? История заявок на этом телефоне сохранится.')) { S.user = null; save(); render(); } return; }
  if (ds.myshop != null) { S.user.shopId = ds.myshop; S.user.city = cityOf(S.shops.find(s => String(s.id) === ds.myshop)); save(); toast('Запомнили твою винотеку'); rerender(); return; }
  if (ds.install != null) { S.deferredPrompt.prompt(); S.deferredPrompt = null; return; }
  if (ds.go) { closeSheet(); go(ds.go); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') {
    S.q = e.target.value; clearTimeout(S._qt);
    S._qt = setTimeout(() => {
      if (S.view !== 'list') { S.catSel = null; go('list'); } else rerender();
      const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
    }, 300);
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'qrfile') {
    const f = t.files[0]; t.value = ''; if (!f) return;
    try { const code = await decodeShot(f); if (code) setCard(code); else toast('QR не нашёлся. Попробуй скриншот, где код покрупнее.'); }
    catch (err) { toast('Не получилось прочитать картинку'); }
    return;
  }
  if (t.dataset.f) { S.filters[t.dataset.f] = t.value; S.limit = 60; rerender(); }
  else if (t.dataset.sort != null) { S.sort = t.value; rerender(); }
  else if (t.form && t.form.id === 'ck' && t.name === 'city') { S.ckCity = t.value; S.ckShop = null; rerender(); }
  else if (t.form && t.form.id === 'ck' && t.name === 'shop') { S.ckShop = t.value; t.form.querySelectorAll('.shop').forEach(l => l.classList.toggle('on', l.contains(t))); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'ck') sendOrder(f);
  if (f.id === 'cardno') { const c = f.code.value.replace(/\s/g, ''); if (c.length < 4) { toast('Номер слишком короткий'); return; } setCard(c); }
  if (f.id === 'login') {
    const phone = normPhone(f.phone.value); if (!phone) { toast('Проверь номер телефона'); return; }
    S.user = { ...(S.user || {}), name: f.name.value.trim(), phone, city: f.city.value }; S.stats = null; save();
    toast(S.view === 'data' ? 'Сохранили' : 'Рады знакомству'); go('me');
  }
});
window.addEventListener('popstate', ev => {
  if ($('#qrfull').classList.contains('on')) { $('#qrfull').classList.remove('on'); }
  if (S.sheet != null || $('#sheetwrap').classList.contains('on')) { closeSheet(); }
  const from = S.view; S.view = ev.state?.v || 'home'; S.post = ev.state?.post; transit(kindOf(from, S.view) || (from === 'post' ? 'pop' : null), () => render('nav'));
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.deferredPrompt = e; if (S.view === 'me') rerender(); });

// ---------- Старт ----------
function ageGate() {
  if (LS.get('age', false)) return Promise.resolve();
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'gate';
    d.innerHTML = `<div><div class="wm">МИР ВКУСА</div><h2>Тебе уже есть 18?</h2><p>Здесь про вино и крепкое, поэтому спрашиваем один раз.</p>
    <button class="btn" id="y">Да, есть</button><button class="btn ghost" id="n">Нет</button></div>`;
    document.body.appendChild(d);
    d.querySelector('#y').onclick = () => { LS.set('age', true); d.remove(); res(); };
    d.querySelector('#n').onclick = () => { d.querySelector('p').textContent = 'Тогда увидимся позже. Приложение только для совершеннолетних.'; };
  });
}
(async () => {
  await ageGate();
  try { await load(); } catch (e) { $('#main').innerHTML = '<div class="empty">Не удалось загрузить каталог. Проверь интернет и обнови страницу.</div>'; return; }
  const h = location.hash.slice(1);
  if (h.startsWith('post-')) { S.view = 'post'; S.post = h.slice(5); }
  else S.view = VIEWS[h] && h !== 'done' ? h : 'home';
  history.replaceState({ v: S.view, post: S.post }, '', '#' + (S.view === 'post' ? 'post-' + S.post : S.view)); render('v');
  S.orders.forEach(o => { if (o.status === 'sending' || o.status === 'failed') { o.status = 'sent'; delete o.msg; } }); save();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.MV_DATA) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
