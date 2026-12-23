import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "../shared.js";
contextBridge.exposeInMainWorld("folio", {
  library: (add) => ipcRenderer.invoke("library", add),
  open: (key) => ipcRenderer.invoke("open", key),
  range: (key, request) => ipcRenderer.invoke("range", key, request),
  cover: (key) => ipcRenderer.invoke("cover", key),
  cache: (key, request) => ipcRenderer.invoke("cache", key, request),
  page: (key, index) => ipcRenderer.invoke("page", key, index),
  save: (key, index) => ipcRenderer.invoke("save", key, index),
} satisfies Bridge);
