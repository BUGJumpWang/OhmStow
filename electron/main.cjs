const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  protocol,
  net,
} = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { randomUUID } = require("node:crypto");
const { Store } = require("./store.cjs");
const { translate, resolveLanguage } = require("./i18n.cjs");
const {
  isAppPage,
  allowCameraCheck,
  allowCameraRequest,
} = require("./permissions.cjs");
const { exportWorkbook, previewSpreadsheet } = require("./spreadsheet.cjs");
const {
  PRODUCT_NAME,
  PUBLIC_TITLE,
  configureIdentity,
  inventoryDirectory,
} = require("./branding.cjs");
const { licenseDirectory, readLicenseInfo } = require("./licensing.cjs");
configureIdentity(app);
protocol.registerSchemesAsPrivileged([
  {
    scheme: "atom-asset",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);
let store, win;
let systemLanguage = "en-US";
const t = (message, ...values) =>
  translate(
    message,
    store?.meta("settings")?.language || systemLanguage,
    values,
  );
function errorMessage(error, language) {
  const values = (error.translationValues || []).map((value, index) =>
    error.translationAuthoredValues?.includes(index)
      ? translate(value, language)
      : value,
  );
  return translate(
    error.translationKey || error.message || "操作失败，请重试",
    language,
    values,
  );
}
function trustedFrame(event) {
  const expected =
    process.env.OHMSTOW_DEV === "1"
      ? "http://127.0.0.1:5173/"
      : pathToFileURL(path.join(__dirname, "../dist/index.html")).href;
  return (
    event.sender === win?.webContents &&
    event.senderFrame === win.webContents.mainFrame &&
    isAppPage(event.senderFrame.url, expected)
  );
}
let pendingRestore = null,
  pendingImport = null;
function writeAtomic(file, buffer) {
  const tmp = file + ".tmp-" + randomUUID();
  try {
    fs.writeFileSync(tmp, buffer);
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}
async function saveFile(options, buffer) {
  const result = await dialog.showSaveDialog(win, options);
  if (result.canceled || !result.filePath) return { canceled: true };
  writeAtomic(result.filePath, buffer);
  return { path: result.filePath };
}
async function dispatch(action, payload = {}) {
  const mutations = {
    saveComponent: "saveComponent",
    adjust: "adjust",
    saveEntity: "saveEntity",
    saveTest: "saveTest",
    archiveComponent: "archiveComponent",
    trashComponents: "trashComponents",
    recoverComponents: "recoverComponents",
    saveDictionary: "saveDictionary",
    saveSettings: "saveSettings",
    saveCameraPreference: "saveCameraPreference",
    addAttachment: "addAttachment",
  };
  if (Object.hasOwn(mutations, action)) {
    store[mutations[action]](payload);
    if (action === "saveSettings") win?.setTitle(t(PUBLIC_TITLE));
    return store.snapshot();
  }
  switch (action) {
    case "snapshot":
      return store.snapshot();
    case "permanentlyDeleteComponent": {
      const result = await store.permanentlyDeleteComponent(payload);
      pendingImport = null;
      pendingRestore = null;
      return { ...result, snapshot: store.snapshot() };
    }
    case "export": {
      const ids = Array.isArray(payload.ids) ? payload.ids : [];
      const format = payload.format === "csv" ? "csv" : "xlsx";
      const buffer = await exportWorkbook(store.snapshot(), ids, format);
      return saveFile(
        {
          title: t("导出选中元件"),
          defaultPath: `OhmStow-components-${new Date().toISOString().slice(0, 10)}.${format}`,
          filters: [
            {
              name: t(format === "xlsx" ? "Excel 工作簿" : "CSV 表格"),
              extensions: [format],
            },
          ],
        },
        buffer,
      );
    }
    case "exportJson": {
      const data = store.snapshot();
      delete data.dataPath;
      return saveFile(
        {
          title: t("导出结构化数据（图片请使用完整备份）"),
          defaultPath: "OhmStow-data.json",
          filters: [{ name: t("JSON 数据"), extensions: ["json"] }],
        },
        Buffer.from(JSON.stringify(data, null, 2)),
      );
    }
    case "backup": {
      const buffer = await store.backupBuffer();
      const result = await saveFile(
        {
          title: t("完整备份（数据库和图片）"),
          defaultPath: `OhmStow-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.zip`,
          filters: [{ name: t("元件库完整备份"), extensions: ["zip"] }],
        },
        buffer,
      );
      if (!result.canceled) store.markBackup();
      return { ...result, snapshot: store.snapshot() };
    }
    case "previewRestore": {
      const result = await dialog.showOpenDialog(win, {
        title: t("选择元件库完整备份"),
        properties: ["openFile"],
        filters: [{ name: t("元件库备份"), extensions: ["zip"] }],
      });
      if (result.canceled) return { canceled: true };
      const file = result.filePaths[0];
      if (fs.statSync(file).size > 512 * 1024 * 1024)
        throw new Error("备份超过 512 MB");
      const preview = await store.previewRestore(fs.readFileSync(file));
      const token = randomUUID();
      pendingRestore = { token, preview };
      return { token, summary: preview.summary };
    }
    case "restore": {
      if (!pendingRestore || pendingRestore.token !== payload.token)
        throw new Error("恢复预览已失效，请重新选择备份");
      const rollbackDir = path.join(store.dir, "recovery");
      fs.mkdirSync(rollbackDir, { recursive: true });
      const rollbackPath = path.join(
        rollbackDir,
        `before-restore-${Date.now()}.zip`,
      );
      writeAtomic(rollbackPath, await store.backupBuffer());
      store.restore(pendingRestore.preview);
      pendingRestore = null;
      return { snapshot: store.snapshot(), rollbackPath };
    }
    case "previewImport": {
      const result = await dialog.showOpenDialog(win, {
        title: t("选择 Excel 或 CSV 表格"),
        properties: ["openFile"],
        filters: [{ name: t("电子表格"), extensions: ["xlsx", "csv"] }],
      });
      if (result.canceled) return { canceled: true };
      const file = result.filePaths[0];
      if (fs.statSync(file).size > 20 * 1024 * 1024)
        throw new Error("导入表格超过 20 MB");
      const preview = await previewSpreadsheet(
        fs.readFileSync(file),
        path.extname(file).toLowerCase(),
        store.snapshot(),
      );
      const token = randomUUID();
      pendingImport = { token, preview };
      return { token, ...preview };
    }
    case "import": {
      if (!pendingImport || pendingImport.token !== payload.token)
        throw new Error("导入预览已失效，请重新选择表格");
      const rows = pendingImport.preview.rows.filter((r) => !r.errors.length);
      if (!rows.length) throw new Error("没有可导入的记录");
      const existing = new Set(
        store
          .all("components")
          .filter((c) => c.model && !c.deletedAt)
          .map((c) => c.model.toLowerCase() + "|" + c.package.toLowerCase()),
      );
      if (
        rows.some(
          (r) =>
            r.data.model &&
            existing.has(
              r.data.model.toLowerCase() + "|" + r.data.package.toLowerCase(),
            ),
        )
      )
        throw new Error("库存已有变化，请重新预览以检查重复项");
      store.transaction(() => {
        for (const row of rows) store.saveComponent(row.data);
      });
      pendingImport = null;
      return { count: rows.length, snapshot: store.snapshot() };
    }
    case "licenseInfo":
      return readLicenseInfo(app);
    case "openLicenseFolder": {
      const error = await shell.openPath(licenseDirectory(app));
      if (error) throw new Error(t("无法打开许可目录：{0}", error));
      return {};
    }
    case "openDataFolder":
      await shell.openPath(store.dir);
      return {};
    case "openLink": {
      const url = new URL(payload.url);
      if (!["https:", "http:"].includes(url.protocol))
        throw new Error("仅支持 HTTP 或 HTTPS 资料链接");
      await shell.openExternal(url.toString());
      return {};
    }
    default:
      throw new Error("未知操作");
  }
}
function createWindow() {
  win = new BrowserWindow({
    width: 1460,
    height: 940,
    minWidth: 940,
    minHeight: 650,
    backgroundColor: "#edf6fc",
    icon: path.join(__dirname, "../assets/icon.png"),
    title: t(PUBLIC_TITLE),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const expected =
    process.env.OHMSTOW_DEV === "1"
      ? "http://127.0.0.1:5173/"
      : pathToFileURL(path.join(__dirname, "../dist/index.html")).href;
  const trusted = (contents, details) =>
    contents === win?.webContents &&
    isAppPage(contents.getURL(), expected) &&
    isAppPage(details.requestingUrl, expected);
  win.webContents.session.setPermissionCheckHandler(
    (contents, permission, _origin, details) =>
      trusted(contents, details) && allowCameraCheck(permission, details),
  );
  win.webContents.session.setPermissionRequestHandler(
    (contents, permission, callback, details) =>
      callback(
        trusted(contents, details) && allowCameraRequest(permission, details),
      ),
  );
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, url) => {
    if (!isAppPage(url, expected)) event.preventDefault();
  });
  if (process.env.OHMSTOW_DEV === "1") win.loadURL("http://127.0.0.1:5173");
  else win.loadFile(path.join(__dirname, "../dist/index.html"));
}
const locked = app.requestSingleInstanceLock();
if (!locked) app.quit();
else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });
  app.whenReady().then(async () => {
    try {
      const dataDir = inventoryDirectory(app);
      // Electron's regional FORMAT locale is only available after ready.
      const systemLocale =
        process.env.OHMSTOW_DATA_DIR && process.env.OHMSTOW_TEST_LOCALE
          ? process.env.OHMSTOW_TEST_LOCALE
          : app.getSystemLocale();
      systemLanguage = resolveLanguage(systemLocale);
      store = await Store.open(dataDir, { systemLocale });
      protocol.handle("atom-asset", (request) => {
        try {
          const url = new URL(request.url);
          const filename = decodeURIComponent(url.pathname.slice(1));
          if (
            url.hostname !== "image" ||
            !/^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(filename)
          )
            return new Response("Not found", { status: 404 });
          return net.fetch(
            pathToFileURL(path.join(store.imagesDir, filename)).href,
          );
        } catch {
          return new Response("Not found", { status: 404 });
        }
      });
      ipcMain.on("ohmstow:locale", (event) => {
        event.returnValue = trustedFrame(event)
          ? store.meta("settings").language
          : null;
      });
      ipcMain.handle("ohmstow:call", async (event, action, payload) => {
        if (!trustedFrame(event)) return { ok: false, error: t("无效窗口") };
        try {
          return { ok: true, data: await dispatch(action, payload) };
        } catch (error) {
          console.error(action, error);
          return {
            ok: false,
            error: errorMessage(error, store.meta("settings").language),
          };
        }
      });
      createWindow();
      app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
      });
    } catch (error) {
      dialog.showErrorBox(
        t("{0}启动失败", t(PRODUCT_NAME)),
        t(
          "无法打开本地数据库。已有文件将保留。\n\n{0}",
          errorMessage(error, systemLanguage),
        ),
      );
      app.quit();
    }
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
  app.on("before-quit", () => store?.close());
}
