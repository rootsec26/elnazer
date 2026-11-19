const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("alNazirDesktop", {
  platform: process.platform,
  version: process.versions.electron,
  startAuth: () => ipcRenderer.invoke("desktop:begin-auth"),
  authStatus: () => ipcRenderer.invoke("desktop:auth-status"),
  reload: () => ipcRenderer.invoke("desktop:reload"),
});
