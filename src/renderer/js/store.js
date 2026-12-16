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
  } catch { toast('Не удалось сохранить изменения на сервер'); }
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