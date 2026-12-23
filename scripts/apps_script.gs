/**
 * Мир вкуса: статистика покупок для приложения («Мой винный год»).
 *
 * Где живёт: Google Таблица → Расширения → Apps Script. Вставить этот файл целиком,
 * запустить функцию setup один раз, затем «Начать развёртывание → Веб-приложение»
 * (Выполнять от моего имени, доступ: Все). Ссылку /exec вписать в app.js → CFG.statsApi.
 *
 * Телефоны в таблице не хранятся: при импорте номер превращается в код клиента
 * (SHA-256 от номера с «солью»). Приложение считает тот же код у себя и по нему
 * получает только свои покупки.
 *
 * Как покупки попадают сюда:
 *  1) лист «Импорт»: выгрузка из кассы (Телефон, Дата, Винотека, Артикул, Название, Кол-во, Сумма).
 *     Раз в 10 минут скрипт переносит строки в «Покупки» и стирает телефоны;
 *  2) POST на ссылку веб-приложения из кассовой системы:
 *     {"token":"…","rows":[{"phone":"79…","date":"2026-12-23T18:00:00","shop":"…","article":"34353","name":"…","qty":1,"sum":560}]}
 */
const SALT = 'mirvkusa-2026';                    // та же строка, что CFG.salt в app.js
const TOKEN = 'поменяй-на-длинный-секрет';        // пароль для POST из кассы
const HEAD = ['Дата', 'Винотека', 'Код клиента', 'Артикул', 'Название', 'Кол-во', 'Сумма'];
const IMPORT_HEAD = ['Телефон', 'Дата', 'Винотека', 'Артикул', 'Название', 'Кол-во', 'Сумма'];

function clientId(phone) {
  const d = String(phone).replace(/\D/g, '').slice(-10);
  if (d.length !== 10) return '';
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, '7' + d + SALT, Utilities.Charset.UTF_8);
  return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('').slice(0, 24);
}

function sheet(name, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); }
  return sh;
}

function setup() {
  sheet('Покупки', HEAD);
  sheet('Импорт', IMPORT_HEAD);
  const s = sheet('Сводка', ['Показатель', 'Значение']);
  s.getRange('A2:B6').setValues([
    ['Покупок всего, ₽', '=SUM(Покупки!G:G)'],
    ['Клиентов с покупками', '=COUNTUNIQUE(Покупки!C2:C)'],
    ['Бутылок', '=SUM(Покупки!F:F)'],
    ['Средний чек клиента за всё время, ₽', '=IFERROR(B2/B3;0)'],
    ['Обновлено', '=NOW()'],
  ]);
  s.getRange('D1').setValue('По винотекам');
  s.getRange('D2').setFormula('=QUERY(Покупки!A:G;"select B, sum(G), sum(F) where B is not null group by B order by sum(G) desc label sum(G) \'Сумма\', sum(F) \'Бутылок\'";1)');
  s.getRange('H1').setValue('По месяцам');
  s.getRange('H2').setFormula('=QUERY(Покупки!A:G;"select year(A), month(A)+1, sum(G), count(C) where A is not null group by year(A), month(A)+1 label year(A) \'Год\', month(A)+1 \'Месяц\', sum(G) \'Сумма\', count(C) \'Строк\'";1)');
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processImport').timeBased().everyMinutes(10).create();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Мир вкуса').addItem('Перенести импорт сейчас', 'processImport').addToUi();
}

function appendRows(rows) {
  if (!rows.length) return 0;
  const sh = sheet('Покупки', HEAD);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEAD.length).setValues(rows);
  return rows.length;
}

function processImport() {
  const sh = sheet('Импорт', IMPORT_HEAD);
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const data = sh.getRange(2, 1, n, IMPORT_HEAD.length).getValues();
  const rows = data.filter(r => r[0] && r[1]).map(r => [new Date(r[1]), r[2], clientId(r[0]), String(r[3]), r[4], Number(r[5]) || 1, Number(r[6]) || 0]).filter(r => r[2]);
  appendRows(rows);
  sh.getRange(2, 1, n, IMPORT_HEAD.length).clearContent();   // телефоны стираем
  return rows.length;
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Приложение: GET ?id=<код клиента> → покупки этого клиента
function doGet(e) {
  const id = String(e.parameter.id || '');
  if (!/^[0-9a-f]{24}$/.test(id)) return json({ rows: [] });
  const sh = sheet('Покупки', HEAD);
  const n = sh.getLastRow() - 1;
  if (n < 1) return json({ rows: [] });
  const rows = sh.getRange(2, 1, n, HEAD.length).getValues().filter(r => r[2] === id)
    .map(r => ({ d: new Date(r[0]).toISOString(), sh: r[1], a: String(r[3]), n: r[4], q: r[5], s: r[6] }));
  return json({ rows });
}

// Касса: POST {token, rows:[{phone,date,shop,article,name,qty,sum}]}
function doPost(e) {
  let body; try { body = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'bad json' }); }
  if (body.token !== TOKEN) return json({ ok: false, error: 'bad token' });
  const rows = (body.rows || []).map(r => [new Date(r.date || Date.now()), r.shop || '', clientId(r.phone), String(r.article || ''), r.name || '', Number(r.qty) || 1, Number(r.sum) || 0]).filter(r => r[2]);
  return json({ ok: true, added: appendRows(rows) });
}
