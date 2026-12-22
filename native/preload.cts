import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "../shared.js";
contextBridge.exposeInMainWorld("folio", {
  library: (add) => ipcRenderer.invoke("library", add),
  open: (key) => ipcRenderer.invoke("open", key),
  page: (key, index) => ipcRenderer.invoke("page", key, index),
  save: (key, index) => ipcRenderer.invoke("save", key, index),
} satisfies Bridge);
