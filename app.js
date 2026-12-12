const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONS = ['🖼', '🎨', '🗿', '🏺', '🏛', '📜', '🎬', '📽', '🎭', '👑', '⚱️', '🪔', '🗡️', '🧿', '📸', '🔱', '🪙', '📚', '🎧'];
const TYPES = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'],
  audio: ['mp3', 'wav', 'ogg', 'flac', 'm4a'],
  video: ['mp4', 'webm', 'mkv', 'avi', 'mov'],
  doc: ['pdf', 'doc', 'docx', 'txt', 'md', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'rtf', 'csv'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz'],
  code: ['js', 'ts', 'py', 'html', 'css', 'json', 'java', 'c', 'cpp', 'cs', 'xml']
};
const TYPE_RU = { image: 'Изображения', audio: 'Аудио', video: 'Видео', doc: 'Документы', archive: 'Архивы', code: 'Код', link: 'Ссылки', other: 'Прочее' };
const TYPE_ICON = { image: '🖼', audio: '🎵', video: '🎬', doc: '📄', archive: '📦', code: '💻', link: '🔗', other: '📁' };
const isLink = (s) => /^https?:\/\//i.test(s);
const typeOf = (src) => (isLink(src) ? 'link' : Object.keys(TYPES).find((t) => TYPES[t].includes(src.split('.').pop().toLowerCase())) || 'other');
const fmtSize = (b) => (b == null ? '—' : b > 1048576 ? (b / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ');
const fmtDate = (t) => (t ? new Date(t).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '—');

let M = null;
let S = { server: '', cfg: { type: 'folder', path: '', url: '' }, err: '' };
let files = [];
let role = 'user';
let view = 'home';
let F = { q: '', cat: '', type: '' };

const isAdmin = () => role === 'admin';
const catById = (id) => M.categories.find((c) => c.id === id);
const visible = () => files.filter((f) => isAdmin() || catById(f.it.category));
const log = (action, file) => { M.history.unshift({ t: Date.now(), role, action, file: file || '' }); M.history = M.history.slice(0, 300); };
const fileUrl = (f) => (isLink(f.rel) ? f.rel : new URL(f.rel, new URL(M.baseUrl || '/static/', S.server + '/')).href);
const toFile = (it) => ({ it, rel: it.src, name: isLink(it.src) ? it.title || it.src : it.src.split('/').pop(), ext: isLink(it.src) ? '' : it.src.split('.').pop().toLowerCase(), type: typeOf(it.src), size: it.size, mtime: it.mtime });

async function persist() {
  try {
    const r = await fetch(S.server + '/api/manifest', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(M) });
    if (!r.ok) throw new Error();
  } catch { alert('Не удалось сохранить изменения на сервер'); }
}

async function load() {
  S.err = ''; M = null; files = [];
  try {
    const c = await window.api.getCfg();
    S.cfg = c.cfg; S.server = c.server || '';
    if (!S.server) throw new Error('Сервер не запущен (порт 3210 занят или адрес не указан)');
    const r = await fetch(S.server + '/api/manifest');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    M = await r.json();
    M.categories = M.categories || []; M.items = M.items || []; M.history = M.history || [];
    M.items.forEach((it) => { it.comments = it.comments || []; });
    files = M.items.map(toFile);
  } catch (e) { S.err = String(e.message || e); }
  render();
}

function render() {
  document.body.classList.toggle('is-admin', isAdmin());
  if (!isAdmin() && view === 'history') view = 'home';
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.v === view));
  document.querySelectorAll('#role button').forEach((b) => b.classList.toggle('on', b.dataset.r === role));
  $('#folderInfo').textContent = M ? `● Подключено: ${S.server} · ${M.museum || ''} · файлов: ${files.length}` : '● Нет подключения';
  const v = $('#view');
  if (!M) { v.innerHTML = `<div class="empty">Не удалось подключиться к серверу музея<br><small>${esc(S.err)}</small><br><br><button class="btn" data-act="reload">Повторить</button></div>`; return; }
  if (view === 'home') v.innerHTML = homeHTML();
  else if (view === 'files') v.innerHTML = filesHTML();
  else v.innerHTML = historyHTML();
}

/* ---------- Главная: категории ---------- */
function homeHTML() {
  const vis = visible();
  const cards = M.categories.map((c) => {
    const n = vis.filter((f) => f.it.category === c.id).length;
    return `<div class="card" data-act="openCat" data-id="${esc(c.id)}">
      ${isAdmin() ? `<span class="edit" data-act="editCat" data-id="${esc(c.id)}">✏️</span>` : ''}
      <div class="ico">${c.icon}</div><b>${esc(c.name)}</b>
      <div class="small">${n} файлов</div><div class="d">${esc(c.desc)}</div></div>`;
  }).join('');
  const un = files.filter((f) => !catById(f.it.category)).length;
  return `<div class="head"><div><h1>Категории</h1><div class="sub">${isAdmin() ? 'Создавайте категории и распределяйте по ним файлы' : 'Просмотр файлов по категориям'}</div></div>
    <div class="adm" style="display:${isAdmin() ? 'flex' : 'none'};gap:8px">
      <button class="btn gray" data-act="scan">🔍 Найти новые файлы</button>
      <button class="btn gray" data-act="auto">⚡ Авто по типам</button>
      <button class="btn" data-act="newCat">＋ Добавить категорию</button></div></div>
    <div class="grid">${cards || '<div class="empty">Категорий пока нет</div>'}</div>
    <div class="stats"><div class="stat"><span class="small">Категорий</span><b>${M.categories.length}</b></div>
    <div class="stat"><span class="small">Файлов доступно</span><b>${vis.length}</b></div>
    ${isAdmin() ? `<div class="stat"><span class="small">Без категории</span><b>${un}</b></div>` : ''}
    <div class="stat"><span class="small">Обновлено</span><b>Сегодня</b></div></div>`;
}

/* ---------- Файлы ---------- */
function filtered() {
  const q = F.q.toLowerCase();
  return visible().filter((f) => {
    if (F.cat === '__none') { if (catById(f.it.category)) return false; }
    else if (F.cat && f.it.category !== F.cat) return false;
    if (F.type && f.type !== F.type) return false;
    if (q) {
      const i = f.it;
      const text = [f.name, f.rel, i.title, i.author, i.period, i.desc, ...i.comments.map((c) => c.text)].join(' ').toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
}
function filesHTML() {
  const list = filtered();
  const catOpts = `<option value="">Все категории</option>${isAdmin() ? `<option value="__none" ${F.cat === '__none' ? 'selected' : ''}>Без категории</option>` : ''}` +
    M.categories.map((c) => `<option value="${esc(c.id)}" ${F.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const typeOpts = '<option value="">Все типы</option>' + Object.keys(TYPE_RU).map((t) => `<option value="${t}" ${F.type === t ? 'selected' : ''}>${TYPE_RU[t]}</option>`).join('');
  const rows = list.slice(0, 500).map((f) => {
    const c = catById(f.it.category);
    return `<tr class="row" data-act="openFile" data-rel="${esc(f.rel)}">
      <td>${TYPE_ICON[f.type]} ${esc(f.it.title || f.name)}</td>
      <td>${c ? `<span class="tag">${c.icon} ${esc(c.name)}</span>` : '<span class="tag none">нет</span>'}</td>
      <td>${TYPE_RU[f.type]}</td><td>${fmtSize(f.size)}</td><td>${fmtDate(f.mtime)}</td></tr>`;
  }).join('');
  return `<div class="head"><div><h1>Файлы</h1><div class="sub">Найдено: ${list.length}</div></div></div>
    <div class="tools"><input id="q" placeholder="Поиск по названию, автору, описанию, комментариям…" value="${esc(F.q)}">
    <select id="fc">${catOpts}</select><select id="ft">${typeOpts}</select></div>
    ${rows ? `<table><tr><th>Файл</th><th>Категория</th><th>Тип</th><th>Размер</th><th>Изменён</th></tr>${rows}</table>` : '<div class="empty">Ничего не найдено</div>'}`;
}

/* ---------- История ---------- */
function historyHTML() {
  const rows = M.history.map((h) => `<tr><td>${fmtDate(h.t)}</td><td>${h.role === 'admin' ? 'Админ' : 'Пользователь'}</td><td>${esc(h.action)}</td><td>${esc(h.file)}</td></tr>`).join('');
  return `<h1>Активность</h1><div class="sub">История изменений (хранится в manifest.json на сервере)</div>${rows ? `<table><tr><th>Время</th><th>Кто</th><th>Действие</th><th>Файл</th></tr>${rows}</table>` : '<div class="empty">Пока пусто</div>'}`;
}

/* ---------- Модальные окна ---------- */
const openModal = (html) => { $('#box').innerHTML = html; $('#modal').classList.remove('hidden'); };
const closeModal = () => $('#modal').classList.add('hidden');

function settingsModal() {
  const c = S.cfg;
  openModal(`<h2>Источник данных</h2>
    <div class="small">Приложение запрашивает у сервера музея manifest.json. Сервером может быть сайт или папка на компьютере (её раздаёт встроенный сервер).</div>
    <div class="row2"><select id="stype"><option value="folder" ${c.type === 'folder' ? 'selected' : ''}>Локальная папка (встроенный сервер)</option><option value="url" ${c.type === 'url' ? 'selected' : ''}>Адрес сервера</option></select></div>
    ${c.type === 'folder'
      ? `<div class="row2"><input id="spath" value="${esc(c.path)}" style="flex:1"><button class="btn gray" data-act="pickFolder">Выбрать…</button></div>`
      : `<div class="row2"><input id="surl" placeholder="http://localhost:4000" value="${esc(c.url)}" style="flex:1"></div>`}
    <div class="row2" style="justify-content:flex-end"><button class="btn gray" data-act="close">Отмена</button><button class="btn" data-act="applyCfg">Применить</button></div>`);
}

function catModal(id) {
  const c = id ? catById(id) : { name: '', desc: '', icon: '📁' };
  openModal(`<h2>${id ? 'Изменить' : 'Новая'} категория</h2>
    <div class="row2"><select id="ci">${ICONS.map((i) => `<option ${i === c.icon ? 'selected' : ''}>${i}</option>`).join('')}</select>
    <input id="cn" placeholder="Название" value="${esc(c.name)}" style="flex:1"></div>
    <textarea id="cd" rows="2" placeholder="Описание">${esc(c.desc)}</textarea>
    <div class="row2" style="justify-content:flex-end">
    ${id ? `<button class="btn red" data-act="delCat" data-id="${esc(id)}" style="margin-right:auto">Удалить</button>` : ''}
    <button class="btn gray" data-act="close">Отмена</button><button class="btn" data-act="saveCat" data-id="${esc(id || '')}">Сохранить</button></div>`);
}

async function fileModal(rel) {
  const f = files.find((x) => x.rel === rel);
  if (!f) return;
  const u = fileUrl(f);

  let prev = '<div class="empty">Предпросмотр недоступен для этого типа — откройте файл во внешней программе</div>';
  if (f.type === 'image') prev = `<div class="preview"><img src="${u}"></div>`;
  else if (f.type === 'video') prev = `<div class="preview"><video src="${u}" controls></video></div>`;
  else if (f.type === 'audio') prev = `<div class="preview"><audio src="${u}" controls></audio></div>`;
  else if (f.type === 'link') prev = '<div class="preview"><button class="btn" data-act="openExt" data-rel="' + esc(rel) + '">Перейти по ссылке</button></div>';
  else if (['txt', 'md', 'csv', 'json', 'js', 'html', 'css', 'xml', 'py', 'ts'].includes(f.ext)) {
    try { prev = `<div class="preview"><pre>${esc((await (await fetch(u)).text()).slice(0, 5000))}</pre></div>`; } catch { prev = '<div class="empty">Не удалось загрузить файл</div>'; }
  }

  const m = f.it;
  const metaBlock = isAdmin() ? `
    <div class="row2"><input id="mTitle" placeholder="Название" value="${esc(m.title)}" style="flex:1"></div>
    <div class="row2"><input id="mAuthor" placeholder="Автор" value="${esc(m.author)}" style="flex:1"></div>
    <div class="row2"><input id="mPeriod" placeholder="Период (напр. XVII век)" value="${esc(m.period)}" style="flex:1"></div>
    <textarea id="mDesc" placeholder="Описание (необязательно)" rows="3">${esc(m.desc)}</textarea>
    <button class="btn" data-act="saveMeta" data-rel="${esc(rel)}">Сохранить описание</button>
  ` : `
    ${m.title ? `<h2 style="margin:4px 0">${esc(m.title)}</h2>` : ''}
    ${m.author ? `<div class="small">Автор: ${esc(m.author)}</div>` : ''}
    ${m.period ? `<div class="small">Период: ${esc(m.period)}</div>` : ''}
    ${m.desc ? `<div style="margin-top:8px">${esc(m.desc)}</div>` : ''}
  `;

  const cms = m.comments.map((c) => `
    <div class="cm">${esc(c.text)}<div><span>${fmtDate(c.t)} · ${c.role === 'admin' ? 'Админ' : 'Пользователь'}</span></div></div>
  `).join('') || '<div class="empty">Комментариев нет</div>';

  const hist = M.history.filter((h) => h.file === rel).slice(0, 5).map((h) => `<div class="small">${fmtDate(h.t)} — ${esc(h.action)}</div>`).join('');

  openModal(`
    <h2>${esc(m.title || f.name)}</h2>
    <div class="small">${esc(f.rel)} · ${fmtSize(f.size)} · ${fmtDate(f.mtime)}</div>
    ${prev}
    ${metaBlock}
    ${isAdmin() ? `
      <div class="row2">Категория:
        <select id="fcat" data-rel="${esc(rel)}">
          <option value="">— без категории —</option>
          ${M.categories.map((c) => `<option value="${esc(c.id)}" ${m.category === c.id ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}
        </select>
      </div>` : ''}
    <h3>Комментарии</h3>
    ${cms}
    <div class="row2">
      <input id="cmt" placeholder="Комментарий" style="flex:1">
      <button class="btn" data-act="addCm" data-rel="${esc(rel)}">Отправить</button>
    </div>
    ${isAdmin() && hist ? `<h3>История</h3>${hist}` : ''}
    <div class="row2">
      <button class="btn gray" data-act="openExt" data-rel="${esc(rel)}">Открыть в браузере</button>
      <button class="btn gray" data-act="close">Закрыть</button>
    </div>
  `);
}

/* ---------- События ---------- */
document.addEventListener('click', async (e) => {
  if (e.target.id === 'modal') return closeModal();
  const nav = e.target.closest('#nav a');
  if (nav) { view = nav.dataset.v; return render(); }
  const rb = e.target.closest('#role button');
  if (rb) { role = rb.dataset.r; return render(); }
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const { act, id, rel } = t.dataset;
  if (act === 'close') closeModal();
  else if (act === 'reload') load();
  else if (act === 'settings') settingsModal();
  else if (act === 'pickFolder') { const p = await window.api.pick(); if (p) { S.cfg.path = p; settingsModal(); } }
  else if (act === 'applyCfg') {
    if (S.cfg.type === 'folder') S.cfg.path = $('#spath').value; else S.cfg.url = $('#surl').value;
    await window.api.setCfg(S.cfg); closeModal(); view = 'home'; load();
  }
  else if (act === 'openCat') { F = { q: '', cat: id, type: '' }; view = 'files'; render(); }
  else if (act === 'newCat') catModal();
  else if (act === 'editCat') { e.stopPropagation(); catModal(id); }
  else if (act === 'saveCat') {
    const name = $('#cn').value.trim();
    if (!name) return;
    if (id) { Object.assign(catById(id), { name, desc: $('#cd').value, icon: $('#ci').value }); log('Изменена категория', name); }
    else { M.categories.push({ id: 'c' + Date.now(), name, desc: $('#cd').value, icon: $('#ci').value }); log('Создана категория', name); }
    await persist(); closeModal(); render();
  } else if (act === 'delCat') {
    const c = catById(id);
    M.categories = M.categories.filter((x) => x.id !== id);
    M.items.forEach((i) => { if (i.category === id) i.category = null; });
    log('Удалена категория', c.name); await persist(); closeModal(); render();
  } else if (act === 'auto') {
    const used = [...new Set(files.map((f) => f.type))];
    for (const ty of used) {
      let c = M.categories.find((x) => x.name === TYPE_RU[ty]);
      if (!c) { c = { id: 'c' + Date.now() + ty, name: TYPE_RU[ty], desc: 'Автоматически по типу файла', icon: TYPE_ICON[ty] }; M.categories.push(c); }
      files.filter((f) => f.type === ty && !catById(f.it.category)).forEach((f) => (f.it.category = c.id));
    }
    log('Автораспределение по типам'); await persist(); render();
  } else if (act === 'scan') {
    try {
      const list = await (await fetch(S.server + '/api/scan')).json();
      const known = new Set(M.items.map((i) => i.src));
      const fresh = list.filter((p) => !known.has(p));
      fresh.forEach((p) => M.items.push({ src: p, title: '', author: '', period: '', desc: '', category: null, comments: [] }));
      if (fresh.length) { log(`Найдено новых файлов: ${fresh.length}`); await persist(); await load(); }
      alert(fresh.length ? `Добавлено новых файлов: ${fresh.length} (без категории)` : 'Новых файлов нет');
    } catch { alert('Этот сервер не поддерживает поиск новых файлов'); }
  } else if (act === 'openFile') fileModal(rel);
  else if (act === 'openExt') window.api.openExternal(fileUrl(files.find((f) => f.rel === rel)));
  else if (act === 'addCm') {
    const text = $('#cmt').value.trim();
    if (!text) return;
    files.find((f) => f.rel === rel).it.comments.push({ t: Date.now(), role, text });
    log('Комментарий', rel); await persist(); fileModal(rel);
  }
  else if (act === 'saveMeta') {
    Object.assign(files.find((f) => f.rel === rel).it, {
      title: $('#mTitle').value.trim(),
      author: $('#mAuthor').value.trim(),
      period: $('#mPeriod').value.trim(),
      desc: $('#mDesc').value.trim()
    });
    log('Изменено описание', rel);
    await persist();
    fileModal(rel);
  }
});

document.addEventListener('change', async (e) => {
  if (e.target.id === 'fc') { F.cat = e.target.value; render(); }
  else if (e.target.id === 'ft') { F.type = e.target.value; render(); }
  else if (e.target.id === 'stype') { S.cfg.type = e.target.value; settingsModal(); }
  else if (e.target.id === 'fcat') {
    const rel = e.target.dataset.rel, v = e.target.value;
    files.find((f) => f.rel === rel).it.category = v || null;
    log(v ? `Файл → «${catById(v).name}»` : 'Снята категория', rel);
    await persist(); render();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    F.q = e.target.value; render();
    const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

load();
