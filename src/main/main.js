const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { createServer } = require('./server');

const PORT = 3210;
const cfgFile = () => path.join(app.getPath('userData'), 'config.json');
const defaultDir = () => (app.isPackaged ? path.join(process.resourcesPath, 'museum') : path.join(__dirname, '../../museum'));

let cfg = { type: 'folder', path: '', url: '' };
let srv = null;

function loadCfg() {
  try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) }; } catch {}
  if (!cfg.path) cfg.path = defaultDir();
}

async function connect() {
  if (srv) {
    await new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); });
    srv = null;
  }
  if (cfg.type === 'url') return cfg.url.trim().replace(/\/+$/, '');
  return new Promise((resolve) => {
    srv = createServer(cfg.path);
    srv.on('error', () => { srv = null; resolve(''); });
    srv.listen(PORT, '127.0.0.1', () => resolve(`http://127.0.0.1:${PORT}`));
  });
}

ipcMain.handle('getCfg', async () => ({ cfg, server: await connect() }));
ipcMain.handle('setCfg', (e, c) => {
  cfg = { ...cfg, ...c };
  fs.mkdirSync(path.dirname(cfgFile()), { recursive: true });
  fs.writeFileSync(cfgFile(), JSON.stringify(cfg, null, 2));
});
ipcMain.handle('pick', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('openExternal', (e, u) => { if (/^https?:\/\//i.test(u)) shell.openExternal(u); });

app.whenReady().then(() => {
  loadCfg();
  const win = new BrowserWindow({
    width: 1300, height: 820, minWidth: 900, minHeight: 600,
    title: 'FileHub', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  win.loadFile(path.join(__dirname, '../renderer/index.html'));
});
app.on('window-all-closed', () => app.quit());
