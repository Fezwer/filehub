const fileByRel = (rel) => files.find((f) => f.rel === rel);
const commit = async (action, file) => { log(action, file); await persist(); };

/* Обработчики кнопок: ключ = значение data-act */
const actions = {
  close: closeModal,
  reload: load,
  settings: settingsModal,
  newCat: () => catModal(),
  editCat: ({ id }) => catModal(id),
  openFile: ({ rel }) => fileModal(rel),
  openExt: ({ rel }) => window.api.openExternal(fileUrl(fileByRel(rel))),

  toggleLayout() { layout = layout === 'grid' ? 'list' : 'grid'; render(); },
  prev: () => step(-1),
  next: () => step(1),

  openCat({ id }) {
    F = { q: '', cat: id, type: '' };
    view = 'files';
    render();
  },

  async pickFolder() {
    const path = await window.api.pick();
    if (!path) return;
    S.cfg.path = path;
    settingsModal();
  },

  async applyCfg() {
    if (S.cfg.type === 'folder') S.cfg.path = $('#spath').value;
    else S.cfg.url = $('#surl').value;
    await window.api.setCfg(S.cfg);
    closeModal();
    view = 'home';
    load();
  },

  async saveCat({ id }) {
    const name = $('#cn').value.trim();
    if (!name) return;
    const data = { name, desc: $('#cd').value, icon: $('#ci').value };
    if (id) Object.assign(catById(id), data);
    else M.categories.push({ id: 'c' + Date.now(), ...data });
    await commit(id ? 'Изменена категория' : 'Создана категория', name);
    closeModal();
    render();
  },

  async delCat({ id }) {
    const { name } = catById(id);
    M.categories = M.categories.filter((c) => c.id !== id);
    M.items.filter((i) => i.category === id).forEach((i) => { i.category = null; });
    await commit('Удалена категория', name);
    closeModal();
    render();
  },

  async auto() {
    for (const type of new Set(files.map((f) => f.type))) {
      let cat = M.categories.find((c) => c.name === TYPE_RU[type]);
      if (!cat) {
        cat = { id: 'c' + Date.now() + type, name: TYPE_RU[type], desc: 'Автоматически по типу файла', icon: TYPE_ICON[type] };
        M.categories.push(cat);
      }
      files.filter((f) => f.type === type && !catById(f.it.category))
        .forEach((f) => { f.it.category = cat.id; });
    }
    await commit('Автораспределение по типам');
    render();
  },

  async scan() {
    try {
      const found = await (await fetch(S.server + '/api/scan')).json();
      const known = new Set(M.items.map((i) => i.src));
      const fresh = found.filter((src) => !known.has(src));
      fresh.forEach((src) => M.items.push({ src, title: '', author: '', period: '', desc: '', category: null, comments: [] }));
      if (fresh.length) {
        await commit(`Найдено новых файлов: ${fresh.length}`);
        await load();
      }
      toast(fresh.length ? `Добавлено новых файлов: ${fresh.length} (без категории)` : 'Новых файлов нет');
    } catch {
      toast('Этот сервер не поддерживает поиск новых файлов');
    }
  },

  async addCm({ rel }) {
    const text = $('#cmt').value.trim();
    if (!text) return;
    fileByRel(rel).it.comments.push({ t: Date.now(), role, text });
    await commit('Комментарий', rel);
    fileModal(rel);
  },

  async saveMeta({ rel }) {
    const value = (id) => $(id).value.trim();
    Object.assign(fileByRel(rel).it, {
      title: value('#mTitle'),
      author: value('#mAuthor'),
      period: value('#mPeriod'),
      desc: value('#mDesc')
    });
    await commit('Изменено описание', rel);
    fileModal(rel);
  }
};