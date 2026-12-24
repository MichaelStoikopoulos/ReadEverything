import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  session,
  shell,
  protocol,
  net,
} from "electron";
import { Worker } from "node:worker_threads";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Keep the existing profile and origin so SQLite, reading lists and preferences
// survive the display-name change, including custom --user-data-dir profiles.
const profile = app.getPath("userData");
app.setName("Selida");
app.setPath("userData", profile);
protocol.registerSchemesAsPrivileged([
  {
    scheme: "folio",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);
if (process.platform === "win32") app.setAppUserModelId("Selida.Desktop");
void app.whenReady().then(async () => {
  const origin = "folio://local/";
  const dist = join(app.getAppPath(), "dist");
  protocol.handle("folio", (request) => {
    const url = new URL(request.url);
    if (
      url.host !== "local" ||
      !/^\/(index\.html|assets\/(?:(?:cmaps|iccs|standard_fonts|wasm)\/)?[\w.-]+)$/.test(
        url.pathname,
      )
    )
      return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(join(dist, url.pathname)).href);
  });
  session.defaultSession.webRequest.onBeforeRequest(({ url }, done) =>
    done({ cancel: /^(https?|wss?|ftp):/i.test(url) }),
  );

  const worker = new Worker(new URL("./worker.js", import.meta.url), {
    workerData: join(app.getPath("userData"), "library.sqlite"),
  });
  let serial = 0,
    stopped = false;
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (reason: Error) => void }
  >();
  worker.on("message", ({ serial, result, error, changed }) => {
    if (changed) {
      if (!win.isDestroyed()) win.webContents.send("library-changed");
      return;
    }
    const job = pending.get(serial);
    pending.delete(serial);
    if (error) job?.reject(Error(error));
    else job?.resolve(result);
  });
  worker.on("error", console.error);
  worker.on("exit", () => {
    stopped = true;
    for (const job of pending.values())
      job.reject(Error("Library stopped. Please restart Selida."));
    pending.clear();
  });
  const win = new BrowserWindow({
    icon: join(dist, "assets/selida.png"),
    show: false,
    width: 1152,
    height: 800,
    minWidth: 480,
    minHeight: 400,
    backgroundColor: "#111214",
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: join(dist, "native/preload.cjs"),
    },
  });
  const readerUrl = origin + "index.html";
  session.defaultSession.setPermissionRequestHandler(
    (contents, permission, respond, details) =>
      respond(
        permission === "fullscreen" &&
          contents === win.webContents &&
          details.isMainFrame &&
          contents.getURL() === readerUrl,
      ),
  );
  session.defaultSession.setPermissionCheckHandler(
    (contents, permission) =>
      permission === "fullscreen" &&
      contents === win.webContents &&
      contents.getURL() === readerUrl,
  );
  win.removeMenu();
  // Keep the normal bounds for Restore Down, but never flash a small window.
  win.once("ready-to-show", () => {
    win.maximize();
    win.show();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  for (const action of [
    "library",
    "manage",
    "open",
    "page",
    "change",
    "reveal",
    "drop",
    "cover",
    "range",
    "cache",
  ]) {
    ipcMain.handle(action, async (event, key, index) => {
      if (
        event.senderFrame !== win.webContents.mainFrame ||
        event.senderFrame?.url !== origin + "index.html"
      )
        throw Error("Invalid sender");
      let paths: string[] = [];
      if (action === "drop") {
        if (
          !Array.isArray(key) ||
          !key.length ||
          key.length > 100 ||
          key.some((p) => typeof p !== "string")
        )
          throw Error("Invalid drop");
        paths = key;
      } else if (action === "library") {
        if (key === true)
          paths = (
            await dialog.showOpenDialog(win, {
              properties: ["openDirectory", "multiSelections"],
            })
          ).filePaths;
      } else if (
        action !== "manage" &&
        (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))
      )
        throw Error("Unknown title");
      if (stopped || pending.size >= 32)
        throw Error("Library unavailable. Please retry.");
      return new Promise((resolve, reject) => {
        pending.set(++serial, {
          resolve:
            action === "reveal"
              ? (file) => {
                  if (typeof file !== "string")
                    return reject(Error("File unavailable"));
                  shell.showItemInFolder(file);
                  resolve(undefined);
                }
              : resolve,
          reject,
        });
        worker.postMessage({
          serial,
          method: action === "library" ? "scan" : action,
          paths,
          key,
          index,
        });
      });
    });
  }
  app.on("window-all-closed", () => app.quit());
  await win.loadURL(origin + "index.html");
});
