const { contextBridge, ipcRenderer } = require('electron');
const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld('api', {
  getCfg: call('getCfg'), setCfg: call('setCfg'), pick: call('pick'), openExternal: call('openExternal')
});
