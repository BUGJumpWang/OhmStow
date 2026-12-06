const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("ohmstow", {
  locale: ipcRenderer.sendSync("ohmstow:locale"),
  invoke: (action, payload) =>
    ipcRenderer.invoke("ohmstow:call", action, payload),
  platform: process.platform,
});
