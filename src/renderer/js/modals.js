/* ---------- Модальные окна ---------- */
let openRel = null;
const openModal = (html) => { openRel = null; $('#box').innerHTML = html; $('#modal').classList.remove('hidden'); };

function step(delta) {
    const list = filtered();
    const i = list.findIndex((f) => f.rel === openRel);
    if (i >= 0) fileModal(list[(i + delta + list.length) % list.length].rel);
}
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
          ${M.categories.map((c) => `<option value="${esc(c.id)}" ${m.category === c.id ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('')}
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
        <button class="btn gray" data-act="prev">←</button>
        <button class="btn gray" data-act="next">→</button>
        <button class="btn gray" data-act="openExt" data-rel="${esc(rel)}">Открыть в браузере</button>
        <button class="btn gray" data-act="close">Закрыть</button>
    </div>
  `);
  openRel = rel;
  
}