import { contextBridge, ipcRenderer, webUtils } from "electron";
import type { Bridge } from "../shared.js";
let files: string[] = [];
contextBridge.exposeInMainWorld("folio", {
  manage: (value) => ipcRenderer.invoke("manage", "", value),
  library: (add) => ipcRenderer.invoke("library", add),
  open: (key) => ipcRenderer.invoke("open", key),
  range: (key, request) => ipcRenderer.invoke("range", key, request),
  cover: (key) => ipcRenderer.invoke("cover", key),
  cache: (key, request) => ipcRenderer.invoke("cache", key, request),
  page: (key, index) => ipcRenderer.invoke("page", key, index),
  change: (key, value) => ipcRenderer.invoke("change", key, value),
  reveal: (key) => ipcRenderer.invoke("reveal", key),
  onChange(callback) {
    const handler = () => callback();
    ipcRenderer.on("library-changed", handler);
    return () => {
      ipcRenderer.off("library-changed", handler);
    };
  },
  onDrop(callback) {
    function drop(e: DragEvent) {
      e.preventDefault();
      if (!e.isTrusted || !e.dataTransfer || document.querySelector(".reader"))
        return;
      files = Array.from(e.dataTransfer.files, (file) =>
        webUtils.getPathForFile(file),
      ).filter(Boolean);
      if (files.length) callback();
    }
    window.addEventListener("drop", drop);
    return () => window.removeEventListener("drop", drop);
  },
  dropped: () => ipcRenderer.invoke("drop", files.splice(0)),
} satisfies Bridge);
