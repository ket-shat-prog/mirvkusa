/* Мир вкуса — веб-приложение (PWA). Без сервера: каталог из catalog.json, заявки уходят письмом через FormSubmit. */
'use strict';

// ---------- Настройки ----------
const CFG = {
  site: 'https://mir-vkusa.ru',
  // Куда уходит заявка. Ключ: id винотеки из shops.json. Если для винотеки адреса нет, письмо уходит на общий адрес.
  emailDefault: 'mirvkusa.iva@yandex.ru',
  emailByShop: {
    // 17489: 'premiumwine.nsk@example.ru',
  },
  phone: '+7 (905) 076-20-62',
};

const CATS = [
  ['vino', 'Вино'], ['shampanskoe', 'Игристое'], ['viski', 'Виски'], ['konyak', 'Коньяк'],
  ['vodka', 'Водка'], ['dzhin', 'Джин'], ['rom', 'Ром'], ['tekila', 'Текила'], ['liker', 'Ликёры'],
  ['vermuty_aperitivy', 'Вермуты'], ['pivo', 'Пиво'], ['sidr', 'Сидр'], ['spirtnoy_napitok', 'Другое крепкое'],
  ['bezalkogolnaya_produktsiya', 'Безалкогольное'], ['gastronomiya', 'Гастрономия'], ['soputstvuyushchie_tovary', 'Аксессуары'],
];
const CAT_NAME = Object.fromEntries(CATS);

// ---------- Хранилище ----------
const LS = {
  get(k, d) { try { const v = localStorage.getItem('mv_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mv_' + k, JSON.stringify(v)); } catch (e) {} },
};
const S = {
  cat: [], shops: [], byU: {},
  cart: LS.get('cart', {}),          // u -> qty
  fav: LS.get('fav', []),            // [u]
  user: LS.get('user', null),        // {name, phone, city, shopId}
  orders: LS.get('orders', []),
  view: 'home', q: '', catSel: null, filters: { color: '', sugar: '', country: '' }, sort: 'pop',
};
const save = () => { LS.set('cart', S.cart); LS.set('fav', S.fav); LS.set('user', S.user); LS.set('orders', S.orders); };

// ---------- Утилиты ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rub = n => n == null ? '' : n.toLocaleString('ru-RU') + '\u00a0₽';
const img = p => p ? (p.startsWith('http') ? p : CFG.site + p) : '';
const cityOf = s => { const m = s.description.match(/(?:г\.|пгт)\s*([^,]+?)(?:,|\s+ул)/); return m ? m[1].trim().replace('Киселевск', 'Киселёвск') : 'Другое'; };
const cartCount = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
const cartSum = () => Object.entries(S.cart).reduce((a, [u, q]) => a + (S.byU[u]?.p || 0) * q, 0);
const normPhone = p => { const d = String(p).replace(/\D/g, ''); const x = d.length === 11 && (d[0] === '8' || d[0] === '7') ? d.slice(1) : d; return x.length === 10 ? `+7 (${x.slice(0, 3)}) ${x.slice(3, 6)}-${x.slice(6, 8)}-${x.slice(8)}` : null; };
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2200); }
function shopName(s) { return s.description.replace(/^(?:г\.|пгт)\s*[^,]+?(?:,\s*|\s+(?=ул))/, '') || s.description; }
function vol(n) { const m = n.match(/(\d+[.,]?\d*)\s*л/); return m ? m[1].replace('.', ',') + ' л' : ''; }

// ---------- Загрузка данных ----------
async function load() {
  if (window.MV_DATA) { S.cat = MV_DATA.catalog; S.shops = MV_DATA.shops; }
  else {
    const [c, s] = await Promise.all([fetch('catalog.json').then(r => r.json()), fetch('shops.json').then(r => r.json())]);
    S.cat = c.items; S.shops = s; S.updated = c.updated;
  }
  S.cat.forEach((x, i) => { x._i = i; S.byU[x.u] = x; });
  // убрать из корзины то, чего больше нет
  for (const u of Object.keys(S.cart)) if (!S.byU[u]) delete S.cart[u];
  save();
}

// ---------- Рендер ----------
function render() {
  const v = S.view;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === v || (v === 'list' && t.dataset.v === 'home')));
  const n = cartCount(); const b = $('#badge'); b.textContent = n; b.style.display = n ? '' : 'none';
  const main = $('#main');
  main.innerHTML = ({ home: vHome, list: vList, fav: vFav, cart: vCart, me: vMe, shops: vShops, done: vDone }[v] || vHome)();
  main.scrollTop = 0; window.scrollTo(0, 0);
}
function go(v, opt = {}) { Object.assign(S, opt); S.view = v; history.pushState({ v }, '', '#' + v); render(); }

function card(x) {
  const inCart = S.cart[x.u];
  return `<div class="card" data-open="${x._i}">
    <div class="ci"><img loading="lazy" src="${img(x.i)}" alt=""></div>
    <div class="cn">${esc(x.n)}</div>
    <div class="cd">${esc((x.d || []).join(' · '))}</div>
    <div class="cp"><b>${rub(x.p)}</b>${x.po ? `<s>${rub(x.po)}</s>` : ''}</div>
    <button class="add ${inCart ? 'in' : ''}" data-add="${x._i}" aria-label="В заявку">${inCart ? '✓ ' + inCart : '+'}</button>
  </div>`;
}

function vHome() {
  const tiles = CATS.filter(([k]) => S.cat.some(x => x.c === k)).map(([k, t]) =>
    `<button class="tile" data-cat="${k}"><span>${t}</span><small>${S.cat.filter(x => x.c === k).length}</small></button>`).join('');
  const picks = S.cat.filter(x => x.po && (x.c === 'vino' || x.c === 'shampanskoe')).slice(0, 10);
  const city = S.user?.city;
  return `
  <header class="hero">
    <img class="logo" src="logo.svg" alt="Мир вкуса">
    <p>Выберите вина и закуски, оставьте заявку и заберите заказ в удобной винотеке. Оплата при получении.</p>
    <label class="search"><input id="q" type="search" placeholder="Поиск: шардоне, просекко, Италия…" value="${esc(S.q)}" enterkeyhint="search"></label>
    ${city ? `<button class="city" data-go="me">📍 ${esc(city)}</button>` : ''}
  </header>
  <section><h2>Каталог</h2><div class="tiles">${tiles}</div></section>
  ${picks.length ? `<section><h2>Со скидкой</h2><div class="row">${picks.map(card).join('')}</div></section>` : ''}
  <section class="note">Дистанционная продажа алкоголя не осуществляется. Заявка нужна, чтобы винотека проверила наличие и отложила товар. Покупка и оплата проходят в винотеке.</section>`;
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
  <div class="bar">
    <button class="back" data-go="home">‹</button>
    <label class="search sm"><input id="q" type="search" placeholder="Поиск" value="${esc(S.q)}" enterkeyhint="search"></label>
  </div>
  <div class="chips">${['', ...CATS.map(c => c[0])].filter(k => !k || S.cat.some(x => x.c === k)).map(k =>
    `<button class="chip ${S.catSel === (k || null) ? 'on' : ''}" data-cat="${k}">${k ? CAT_NAME[k] : 'Всё'}</button>`).join('')}</div>
  <div class="filters">
    ${wineLike ? opts(uniq(x => (x.d || [])[0]).filter(v => ['Белое', 'Красное', 'Розовое', 'Оранжевое'].includes(v)), S.filters.color, 'color', 'Цвет') : ''}
    ${wineLike ? opts(['Брют', 'Экстра брют', 'Сухое', 'Полусухое', 'Полусладкое', 'Сладкое'].filter(v => base.some(x => (x.d || []).includes(v))), S.filters.sugar, 'sugar', 'Сахар') : ''}
    ${opts(uniq(x => x.co), S.filters.country, 'country', 'Страна')}
    <select data-sort><option value="pop" ${S.sort === 'pop' ? 'selected' : ''}>По умолчанию</option><option value="asc" ${S.sort === 'asc' ? 'selected' : ''}>Сначала дешевле</option><option value="desc" ${S.sort === 'desc' ? 'selected' : ''}>Сначала дороже</option></select>
  </div>
  <div class="count">${a.length ? `Найдено: ${a.length}` : 'Ничего не нашлось. Попробуйте другое слово или сбросьте фильтры.'}</div>
  <div class="grid">${shown.map(card).join('')}</div>
  ${a.length > shown.length ? `<button class="btn ghost more" data-more>Показать ещё</button>` : ''}`;
}

function vFav() {
  const a = S.fav.map(u => S.byU[u]).filter(Boolean);
  return `<h1 class="ttl">Избранное</h1>${a.length ? `<div class="grid">${a.map(card).join('')}</div>` : `<div class="empty">Нажмите ♡ в карточке товара, чтобы сохранить его здесь.</div>`}`;
}

function shopOpts(sel, city) {
  const list = S.shops.filter(s => !city || cityOf(s) === city);
  return list.map(s => `<label class="shop ${String(sel) === String(s.id) ? 'on' : ''}"><input type="radio" name="shop" value="${s.id}" ${String(sel) === String(s.id) ? 'checked' : ''}>
    <span><b>${esc(shopName(s))}</b>${s.premium_vine ? ' <em>Premium Wine</em>' : ''}<br><small>${esc((s.phones || []).join(', '))}</small></span></label>`).join('');
}
function cities() { return [...new Set(S.shops.map(cityOf))].sort((a, b) => a.localeCompare(b, 'ru')); }

function vCart() {
  const items = Object.entries(S.cart).map(([u, q]) => [S.byU[u], q]).filter(([x]) => x);
  if (!items.length) return `<h1 class="ttl">Заявка</h1><div class="empty">Здесь пока пусто. Добавьте товары из каталога кнопкой «+».<br><br><button class="btn" data-go="list" data-cat="">Перейти в каталог</button></div>`;
  const u = S.user || {}; const city = S.ckCity || u.city || ''; const shop = S.ckShop || u.shopId || '';
  return `<h1 class="ttl">Заявка</h1>
  <div class="lines">${items.map(([x, q]) => `<div class="line">
    <img src="${img(x.i)}" alt="" data-open="${x._i}"><div class="ln"><div>${esc(x.n)}</div><b>${rub(x.p)}</b></div>
    <div class="qty"><button data-q="${x._i}" data-d="-1">−</button><span>${q}</span><button data-q="${x._i}" data-d="1">+</button></div></div>`).join('')}</div>
  <div class="sum">Ориентировочно: <b>${rub(cartSum())}</b><small>Итоговую цену и наличие подтвердит винотека</small></div>
  <form id="ck" class="form">
    <h3>Где забрать</h3>
    <select name="city" required><option value="">Город</option>${cities().map(c => `<option ${c === city ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <div class="shops">${city ? shopOpts(shop, city) : '<small class="muted">Выберите город, чтобы увидеть винотеки</small>'}</div>
    <h3>Контакты</h3>
    <input name="name" placeholder="Имя" autocomplete="name" required value="${esc(u.name || '')}">
    <input name="phone" type="tel" placeholder="+7 (___) ___-__-__" autocomplete="tel" required value="${esc(u.phone || '')}">
    <textarea name="comment" rows="2" placeholder="Комментарий: удобное время, нужна подарочная упаковка…"></textarea>
    <label class="chk"><input type="checkbox" name="agree" required> Мне есть 18 лет. Я понимаю, что заявка не является покупкой: товар оплачивается и выдаётся в винотеке после проверки возраста.</label>
    <button class="btn" type="submit" id="send">Отправить заявку</button>
  </form>`;
}

function vDone() {
  const o = S.orders[0];
  const s = S.shops.find(x => String(x.id) === String(o?.shopId));
  return `<div class="done"><div class="ok">✓</div><h1>Заявка №${o?.no} отправлена</h1>
  <p>Сотрудник винотеки проверит наличие и свяжется с вами по номеру ${esc(o?.phone)}.</p>
  ${s ? `<p><b>${esc(s.description)}</b><br>${(s.phones || []).map(p => `<a href="tel:${p.replace(/[^\d+]/g, '')}">${esc(p)}</a>`).join(', ')}</p>` : ''}
  <p class="muted">Оплата и получение — в винотеке. Возьмите с собой паспорт.</p>
  <button class="btn" data-go="me">Мои заявки</button> <button class="btn ghost" data-go="home">На главную</button></div>`;
}

function vMe() {
  const u = S.user;
  if (!u) return `<h1 class="ttl">Личный кабинет</h1>
  <form id="login" class="form"><p class="muted">Войдите по номеру телефона, чтобы сохранять контакты, любимую винотеку и историю заявок.</p>
  <input name="name" placeholder="Имя" autocomplete="name" required>
  <input name="phone" type="tel" placeholder="+7 (___) ___-__-__" autocomplete="tel" required>
  <select name="city" required><option value="">Ваш город</option>${cities().map(c => `<option>${esc(c)}</option>`).join('')}</select>
  <button class="btn" type="submit">Войти</button></form>
  ${installBlock()}`;
  const shop = S.shops.find(s => String(s.id) === String(u.shopId));
  return `<h1 class="ttl">Здравствуйте, ${esc(u.name)}</h1>
  <div class="profile"><div>${esc(u.phone)}</div><div>📍 ${esc(u.city || 'город не выбран')}</div>
  <div>Любимая винотека: ${shop ? esc(shop.description) : '<span class="muted">не выбрана</span>'}</div>
  <button class="link" data-edit>Изменить</button></div>
  <h2>Мои заявки</h2>
  ${S.orders.length ? S.orders.map((o, i) => {
    const s = S.shops.find(x => String(x.id) === String(o.shopId));
    return `<div class="order"><div class="oh"><b>№${o.no}</b><span>${new Date(o.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</span></div>
    <div class="muted">${esc(s ? s.description : '')}</div>
    <div class="oi">${o.items.map(it => `${esc(it.n)} × ${it.q}`).join('<br>')}</div>
    <div class="oh"><span>≈ ${rub(o.sum)}</span><button class="link" data-repeat="${i}">Повторить</button></div></div>`;
  }).join('') : '<div class="empty sm">Заявок пока нет.</div>'}
  <h2>Разделы</h2>
  <div class="menu"><button data-go="fav">♡ Избранное (${S.fav.length})</button><button data-go="shops">🍷 Винотеки</button>
  <a href="tel:${CFG.phone.replace(/[^\d+]/g, '')}">☎ ${CFG.phone}</a><a href="${CFG.site}" target="_blank" rel="noopener">↗ Сайт mir-vkusa.ru</a>
  <button data-logout>Выйти</button></div>
  ${installBlock()}`;
}

function vShops() {
  const byCity = {}; S.shops.forEach(s => (byCity[cityOf(s)] ||= []).push(s));
  return `<div class="bar"><button class="back" data-go="me">‹</button><h1 class="ttl in">Винотеки</h1></div>
  ${Object.keys(byCity).sort((a, b) => a.localeCompare(b, 'ru')).map(c => `<h2>${esc(c)}</h2>${byCity[c].map(s => {
    const [la, lo] = (s.location || '').split(',');
    return `<div class="shopc"><b>${esc(shopName(s))}</b>${s.premium_vine ? ' <em>Premium Wine</em>' : ''}
    <div>${(s.phones || []).map(p => `<a href="tel:${p.replace(/[^\d+]/g, '')}">${esc(p)}</a>`).join(', ')}</div>
    ${la ? `<a class="link" target="_blank" rel="noopener" href="https://yandex.ru/maps/?rtext=~${la},${lo}&rtt=auto">Маршрут</a>` : ''}
    ${S.user ? `<button class="link" data-myshop="${s.id}">${String(S.user.shopId) === String(s.id) ? '★ Любимая' : 'Сделать любимой'}</button>` : ''}</div>`;
  }).join('')}`).join('')}`;
}

function installBlock() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="install"><b>Приложение на экран телефона</b>
  ${S.deferredPrompt ? `<button class="btn" data-install>Установить</button>` :
    ios ? `<p>В Safari нажмите «Поделиться» <span class="ico">⬆︎</span>, затем «На экран „Домой“».</p>` :
      `<p>В Chrome откройте меню ⋮ и выберите «Добавить на главный экран» или «Установить приложение».</p>`}</div>`;
}

// ---------- Карточка товара (лист снизу) ----------
function openProduct(i) {
  const x = S.cat[i]; if (!x) return;
  const rows = [['Страна', x.co], ['Регион', x.rg], ['Сорт винограда', x.gr], ['Вкус', x.tt], ['Подходит к', x.pa], ['Объём', vol(x.n)], ['Артикул', x.a]].filter(r => r[1]);
  const desc = (x.ds || '').split('\n').filter(Boolean).map(p => { const m = p.match(/^([^:]{2,40}):\s*(.*)$/); return m ? `<p><b>${esc(m[1])}.</b> ${esc(m[2])}</p>` : `<p>${esc(p)}</p>`; }).join('');
  const fav = S.fav.includes(x.u);
  $('#sheet').innerHTML = `<div class="sh">
    <button class="x" data-close aria-label="Закрыть">×</button>
    <div class="si"><img src="${img(x.bi || x.i)}" alt=""></div>
    <div class="sc">${esc(CAT_NAME[x.c] || '')}${x.d?.length ? ' · ' + esc(x.d.join(' · ')) : ''}</div>
    <h2>${esc(x.n)}</h2>
    <div class="cp big"><b>${rub(x.p)}</b>${x.po ? `<s>${rub(x.po)}</s>` : ''}</div>
    ${rows.length ? `<table>${rows.map(r => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>` : ''}
    ${desc ? `<div class="desc">${desc}</div>` : ''}
    <a class="link" href="${CFG.site + x.u}" target="_blank" rel="noopener">Открыть на сайте ↗</a>
  </div>
  <div class="sf"><button class="fav ${fav ? 'on' : ''}" data-fav="${i}" aria-label="В избранное">${fav ? '♥' : '♡'}</button>
  ${S.cart[x.u] ? `<div class="qty big"><button data-q="${i}" data-d="-1">−</button><span>${S.cart[x.u]} в заявке</span><button data-q="${i}" data-d="1">+</button></div>`
      : `<button class="btn grow" data-add="${i}">Добавить в заявку</button>`}</div>`;
  $('#sheetwrap').classList.add('on'); S.sheet = i;
}
function closeSheet() { $('#sheetwrap').classList.remove('on'); S.sheet = null; }

// ---------- Действия ----------
function addToCart(i, d = 1) {
  const x = S.cat[i]; const q = (S.cart[x.u] || 0) + d;
  if (q <= 0) delete S.cart[x.u]; else S.cart[x.u] = Math.min(q, 99);
  save();
  if (d > 0 && q === 1) toast('Добавлено в заявку');
  if (S.sheet != null) openProduct(S.sheet);
  const y = window.scrollY; render(); window.scrollTo(0, y);
}

async function sendOrder(form) {
  const fd = new FormData(form);
  const phone = normPhone(fd.get('phone'));
  if (!phone) { toast('Проверьте номер телефона'); return; }
  const shopId = fd.get('shop');
  if (!shopId) { toast('Выберите винотеку'); return; }
  const shop = S.shops.find(s => String(s.id) === String(shopId));
  const items = Object.entries(S.cart).map(([u, q]) => ({ u, q, n: S.byU[u].n, a: S.byU[u].a, p: S.byU[u].p }));
  const no = String(Date.now()).slice(-6);
  const to = CFG.emailByShop[shopId] || CFG.emailDefault;
  const list = items.map((it, k) => `${k + 1}. ${it.n} (арт. ${it.a}) × ${it.q} — ${rub(it.p * it.q)}`).join('\n');
  const btn = $('#send'); btn.disabled = true; btn.textContent = 'Отправляем…';
  if (window.MV_DEMO) { await new Promise(r => setTimeout(r, 600)); toast('Демо-режим: письмо не отправлено'); } else try {
    const r = await fetch('https://formsubmit.co/ajax/' + to, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `Заявка №${no} из приложения: ${shop.description}`, _template: 'box', _captcha: 'false',
        'Заявка': '№' + no, 'Винотека': shop.description, 'Имя': fd.get('name'), 'Телефон': phone,
        'Товары': list, 'Сумма ориентировочно': rub(cartSum()), 'Комментарий': fd.get('comment') || '—',
        'Источник': 'Приложение «Мир вкуса»',
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.success === 'false' || j.success === false) throw new Error(j.message || 'Ошибка отправки');
  } catch (e) {
    btn.disabled = false; btn.textContent = 'Отправить заявку';
    toast('Не получилось отправить. Проверьте интернет или позвоните в винотеку.'); return;
  }
  S.orders.unshift({ no, at: Date.now(), shopId, phone, items, sum: cartSum() });
  S.user = { ...(S.user || {}), name: fd.get('name'), phone, city: fd.get('city'), shopId: (S.user && S.user.shopId) || shopId };
  S.cart = {}; S.ckShop = null; save(); go('done');
}

// ---------- События ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-add],[data-open],[data-cat],[data-go],[data-q],[data-fav],[data-close],[data-more],[data-repeat],[data-logout],[data-edit],[data-myshop],[data-install],#sheetwrap');
  if (!t) return;
  if (t.id === 'sheetwrap') { if (e.target === t) closeSheet(); return; }
  const ds = t.dataset;
  if (ds.add != null) { e.stopPropagation(); addToCart(+ds.add, 1); return; }
  if (ds.q != null) { addToCart(+ds.q, +ds.d); return; }
  if (ds.fav != null) { const u = S.cat[+ds.fav].u; S.fav = S.fav.includes(u) ? S.fav.filter(v => v !== u) : [u, ...S.fav]; save(); openProduct(+ds.fav); return; }
  if (ds.close != null) { closeSheet(); return; }
  if (ds.open != null) { openProduct(+ds.open); return; }
  if (ds.cat != null) { S.catSel = ds.cat || null; S.filters = { color: '', sugar: '', country: '' }; S.limit = 60; go('list'); return; }
  if (ds.more != null) { S.limit = (S.limit || 60) + 60; const y = scrollY; render(); scrollTo(0, y); return; }
  if (ds.repeat != null) { const o = S.orders[+ds.repeat]; o.items.forEach(it => { if (S.byU[it.u]) S.cart[it.u] = it.q; }); S.ckShop = o.shopId; save(); go('cart'); return; }
  if (ds.logout != null) { if (confirm('Выйти из кабинета? История заявок на этом телефоне сохранится.')) { S.user = null; save(); render(); } return; }
  if (ds.edit != null) { S.user = { ...S.user, _edit: 1 }; const u = S.user; S.user = null; render(); const f = $('#login'); f.name.value = u.name; f.phone.value = u.phone; f.city.value = u.city || ''; S._keepShop = u.shopId; return; }
  if (ds.myshop != null) { S.user.shopId = ds.myshop; S.user.city = cityOf(S.shops.find(s => String(s.id) === ds.myshop)); save(); toast('Винотека сохранена'); render(); return; }
  if (ds.install != null) { S.deferredPrompt.prompt(); S.deferredPrompt = null; return; }
  if (ds.go) { go(ds.go); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') {
    S.q = e.target.value; clearTimeout(S._qt);
    S._qt = setTimeout(() => {
      if (S.view !== 'list') { S.catSel = null; go('list'); } else render();
      const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
    }, 300);
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.f) { S.filters[t.dataset.f] = t.value; S.limit = 60; render(); }
  else if (t.dataset.sort != null) { S.sort = t.value; render(); }
  else if (t.form && t.form.id === 'ck' && t.name === 'city') { S.ckCity = t.value; S.ckShop = null; const y = scrollY; render(); scrollTo(0, y); }
  else if (t.form && t.form.id === 'ck' && t.name === 'shop') { S.ckShop = t.value; t.form.querySelectorAll('.shop').forEach(l => l.classList.toggle('on', l.contains(t))); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'ck') sendOrder(f);
  if (f.id === 'login') {
    const phone = normPhone(f.phone.value); if (!phone) { toast('Проверьте номер телефона'); return; }
    S.user = { name: f.name.value.trim(), phone, city: f.city.value, shopId: S._keepShop || null }; S._keepShop = null; save(); toast('Готово'); render();
  }
});
window.addEventListener('popstate', ev => { if (S.sheet != null) { closeSheet(); return; } S.view = ev.state?.v || 'home'; render(); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.deferredPrompt = e; if (S.view === 'me') render(); });

// ---------- Старт ----------
function ageGate() {
  if (LS.get('age', false)) return Promise.resolve();
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'gate';
    d.innerHTML = `<div><img src="logo.svg" alt="Мир вкуса"><h2>Вам есть 18 лет?</h2><p>Приложение содержит информацию об алкогольной продукции.</p>
    <button class="btn" id="y">Да, мне есть 18</button><button class="btn ghost" id="n">Нет</button></div>`;
    document.body.appendChild(d);
    d.querySelector('#y').onclick = () => { LS.set('age', true); d.remove(); res(); };
    d.querySelector('#n').onclick = () => { d.querySelector('p').textContent = 'К сожалению, приложение доступно только совершеннолетним.'; };
  });
}
(async () => {
  await ageGate();
  try { await load(); } catch (e) { $('#main').innerHTML = '<div class="empty">Не удалось загрузить каталог. Проверьте интернет и обновите страницу.</div>'; return; }
  const h = location.hash.slice(1); S.view = ['home', 'fav', 'cart', 'me', 'shops'].includes(h) ? h : 'home';
  history.replaceState({ v: S.view }, '', '#' + S.view); render();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.MV_DATA) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
