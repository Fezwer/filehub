let layout = 'grid';

const galleryHTML = (list) => `<div class="gallery">${list.slice(0, 500).map((f) => `
  <figure class="exhibit" data-act="openFile" data-rel="${esc(f.rel)}">
    <div class="thumb">${f.type === 'image' ? `<img src="${esc(fileUrl(f))}" loading="lazy" alt="">` : TYPE_ICON[f.type]}</div>
    <figcaption><b>${esc(f.it.title || f.name)}</b>
    <span class="small">${esc([f.it.author, f.it.period].filter(Boolean).join(', ') || TYPE_RU[f.type])}</span></figcaption>
  </figure>`).join('')}</div>`;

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
      <div class="ico">${esc(c.icon)}</div><b>${esc(c.name)}</b>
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
      <td>${c ? `<span class="tag">${esc(c.icon)} ${esc(c.name)}</span>` : '<span class="tag none">нет</span>'}</td>
      <td>${TYPE_RU[f.type]}</td><td>${fmtSize(f.size)}</td><td>${fmtDate(f.mtime)}</td></tr>`;
  }).join('');
  return `<div class="head"><div><h1>Файлы</h1><div class="sub">Найдено: ${list.length}</div></div></div>
    <div class="tools"><input id="q" placeholder="Поиск по названию, автору, описанию, комментариям…" value="${esc(F.q)}">
    <select id="fc">${catOpts}</select><select id="ft">${typeOpts}</select></div>
    <button class="btn gray btn-lists" data-act="toggleLayout">${layout === 'grid' ? '☰ Списком' : '▦ Галереей'}</button>
    ${!list.length ? '<div class="empty">Ничего не найдено</div>' : layout === 'grid' ? galleryHTML(list) : `<table><tr><th>Файл</th><th>Категория</th><th>Тип</th><th>Размер</th><th>Изменён</th></tr>${rows}</table>`}`;
}

/* ---------- История ---------- */
function historyHTML() {
  const rows = M.history.map((h) => `<tr><td>${fmtDate(h.t)}</td><td>${h.role === 'admin' ? 'Админ' : 'Пользователь'}</td><td>${esc(h.action)}</td><td>${esc(h.file)}</td></tr>`).join('');
  return `<h1>Активность</h1><div class="sub">История изменений (хранится в manifest.json на сервере)</div>${rows ? `<table><tr><th>Время</th><th>Кто</th><th>Действие</th><th>Файл</th></tr>${rows}</table>` : '<div class="empty">Пока пусто</div>'}`;
}
