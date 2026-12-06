const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {
  configureIdentity,
  inventoryDirectory,
  PUBLIC_NAME,
  PRODUCT_NAME,
  PUBLIC_TITLE,
} = require("../electron/branding.cjs");
const {
  licenseDirectory,
  readLicenseInfo,
} = require("../electron/licensing.cjs");
const {
  shouldIncludeSourceFile,
  collectSourceFiles,
} = require("../scripts/source-files.cjs");
const { buildDocuments, verifyDocuments } = require("../scripts/licenses.cjs");
const root = path.resolve(__dirname, "..");
test("MIT 与项目元数据一致，开源不额外强制保留界面署名", () => {
  const p = require("../package.json"),
    l = require("../package-lock.json");
  assert.equal(p.license, "MIT");
  assert.equal(p.author, "BUGJumpWang");
  assert.equal(p.name, l.name);
  assert.equal(p.version, l.version);
  assert.equal(l.packages[""].license, "MIT");
  assert.match(
    fs.readFileSync(path.join(root, "LICENSE"), "utf8"),
    /Copyright \(c\) 2026 BUGJumpWang/,
  );
  assert.match(
    fs.readFileSync(path.join(root, "NOTICE.md"), "utf8"),
    /MIT 不要求必须在界面展示/,
  );
});
test("新 OhmStow 用户目录与覆盖变量独立，不回退旧目录", () => {
  const paths = { appData: path.join(os.tmpdir(), "identity-appdata") };
  let name;
  const app = {
    setName: (n) => {
      name = n;
    },
    getPath: (key) => paths[key],
    setPath: (key, value) => {
      paths[key] = value;
    },
  };
  configureIdentity(app);
  assert.equal(name, PUBLIC_NAME);
  assert.equal(paths.userData, path.join(paths.appData, "OhmStow"));
  assert.equal(
    inventoryDirectory(app, {}),
    path.join(paths.appData, "OhmStow", "inventory"),
  );
  assert.equal(
    inventoryDirectory(app, { OHMSTOW_DATA_DIR: "TEST-CUSTOM" }),
    "TEST-CUSTOM",
  );
});
test("中英文品牌、版本、窗口标题、启动器和发布文档保持一致", () => {
  const pkg = require("../package.json");
  const ts = require("typescript");
  const library = {};
  const source = fs.readFileSync(path.join(root, "src/branding.ts"), "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const rendererRequire = require("node:module").createRequire(
    path.join(root, "src/branding.ts"),
  );
  new Function("exports", "require", output)(library, rendererRequire);
  assert.equal(PUBLIC_NAME, "OhmStow");
  assert.equal(PRODUCT_NAME, "元芯仓");
  assert.equal(pkg.name, "ohmstow");
  assert.equal(library.APP_ALIAS, PUBLIC_NAME);
  assert.equal(library.APP_NAME, PRODUCT_NAME);
  assert.equal(library.APP_VERSION, pkg.version);
  assert.equal(PUBLIC_TITLE, pkg.description);
  const packagedModule = { exports: {} };
  const packagedMetadata = {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
  };
  new Function(
    "require",
    "module",
    fs.readFileSync(path.join(root, "electron/branding.cjs"), "utf8"),
  )(
    (name) => (name === "../package.json" ? packagedMetadata : require(name)),
    packagedModule,
  );
  assert.equal(packagedModule.exports.PUBLIC_NAME, PUBLIC_NAME);
  assert.equal(packagedModule.exports.PRODUCT_NAME, PRODUCT_NAME);
  assert.equal(packagedModule.exports.PUBLIC_TITLE, PUBLIC_TITLE);
  assert.ok(
    fs
      .readFileSync(path.join(root, "index.html"), "utf8")
      .includes(`<title>${PUBLIC_TITLE}</title>`),
  );
  const executable = pkg.build.portable.artifactName.replace(
    "${version}",
    pkg.version,
  );
  const launcher = fs.readFileSync(path.join(root, "打开元件库.cmd"), "utf8");
  assert.ok(launcher.includes(executable));
  assert.ok(launcher.includes(`win-unpacked\\${PRODUCT_NAME}.exe`));
  for (const file of ["使用说明.txt"]) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    assert.ok(text.includes(executable), file);
    assert.ok(text.includes(`win-unpacked/${PRODUCT_NAME}.exe`), file);
    assert.ok(text.includes("Designed By BUGJumpWang"), file);
  }
});
test("新命名空间初始为空，旧 Blueparts 数据库、历史、照片和备份逐字节不变", async (t) => {
  const { Store } = require("../electron/store.cjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-legacy-"));
  let store;
  t.after(() => {
    store?.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const dataPath = path.join(dir, "Blueparts", "inventory");
  store = await Store.open(dataPath);
  const component = store.saveComponent({
    name: "TEST-LEGACY-REBRAND",
    quantity: 3,
  });
  store.addAttachment({
    ownerType: "component",
    ownerId: component.id,
    name: "TEST-LEGACY.png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR0cAAAAASUVORK5CYII=",
  });
  const oldBackup = await store.backupBuffer();
  fs.writeFileSync(path.join(dataPath, "legacy-backup.zip"), oldBackup);
  store.close();
  store = null;
  fs.renameSync(
    path.join(dataPath, "ohmstow.sqlite"),
    path.join(dataPath, "blueparts.sqlite"),
  );
  fs.renameSync(
    path.join(dataPath, "ohmstow.sqlite.previous"),
    path.join(dataPath, "blueparts.sqlite.previous"),
  );
  const oldFiles = new Map();
  function collect(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) collect(file);
      else oldFiles.set(file, fs.readFileSync(file));
    }
  }
  collect(dataPath);
  const paths = { appData: dir };
  configureIdentity({
    setName: (name) => assert.equal(name, "OhmStow"),
    getPath: (key) => paths[key],
    setPath: (key, value) => {
      paths[key] = value;
    },
  });
  const newPath = inventoryDirectory({ getPath: (key) => paths[key] }, {});
  assert.equal(newPath, path.join(dir, "OhmStow", "inventory"));
  store = await Store.open(newPath);
  const after = store.snapshot();
  for (const collection of [
    "components",
    "movements",
    "attachments",
    "sources",
    "locations",
    "projects",
    "tests",
  ])
    assert.deepEqual(after[collection], [], collection);
  assert.equal(after.app, "ohmstow");
  assert.ok(fs.existsSync(path.join(newPath, "ohmstow.sqlite")));
  store.saveComponent({ name: "TEST-NEW-NAMESPACE", quantity: 1 });
  assert.ok(fs.existsSync(path.join(newPath, "ohmstow.sqlite.previous")));
  const zip = await require("jszip").loadAsync(await store.backupBuffer());
  const manifest = JSON.parse(await zip.file("manifest.json").async("string"));
  assert.equal(manifest.app, "ohmstow");
  assert.ok(zip.file("ohmstow.sqlite"));
  assert.ok(zip.file("ohmstow-data.json"));
  assert.equal(zip.file("blueparts.sqlite"), null);
  for (const [file, bytes] of oldFiles)
    assert.deepEqual(fs.readFileSync(file), bytes, file);
  const fileCount = oldFiles.size;
  collect(dataPath);
  assert.equal(oldFiles.size, fileCount);
});
test("开发与打包均从固定许可目录读取，不接收任意本地路径", () => {
  assert.equal(licenseDirectory({ isPackaged: false }), root);
  assert.equal(
    licenseDirectory({ isPackaged: true }, "RESOURCES"),
    path.join("RESOURCES", "open-source"),
  );
  const info = readLicenseInfo({ isPackaged: false });
  assert.match(info.projectLicense, /MIT License/);
  assert.match(info.notices, /OFL-1.1/);
  assert.ok(
    require("../package.json").build.extraResources.some(
      (r) => r.to === "open-source/third-party-licenses",
    ),
  );
});
test("完整运行依赖的许可文本和校验清单可重建，旧 buffers 链已移除", () => {
  const documents = buildDocuments(root);
  assert.deepEqual(verifyDocuments(root, documents), []);
  const names = documents.manifest.packages.map((p) => p.name);
  for (const n of ["buffers", "binary", "chainsaw"])
    assert.ok(!names.includes(n), n);
  assert.equal(
    documents.manifest.packages.find((p) => p.name === "jszip").selectedLicense,
    "MIT",
  );
  assert.ok(
    documents.manifest.packages.find(
      (p) => p.name === "@fontsource-variable/inter",
    ).licenses.length,
  );
  assert.equal(documents.manifest.electron.licenses.length, 2);
});
test("许可文本缺失或被篡改不会被检查器静默接受", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "parts-licenses-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const documents = { files: new Map([["LICENSE", "EXPECTED"]]) };
  assert.deepEqual(verifyDocuments(dir, documents), ["LICENSE"]);
  fs.writeFileSync(path.join(dir, "LICENSE"), "CHANGED");
  assert.deepEqual(verifyDocuments(dir, documents), ["LICENSE"]);
  fs.writeFileSync(path.join(dir, "LICENSE"), "EXPECTED");
  assert.deepEqual(verifyDocuments(dir, documents), []);
  fs.mkdirSync(path.join(dir, "third-party-licenses"));
  fs.writeFileSync(
    path.join(dir, "third-party-licenses", "unexpected.txt"),
    "PRIVATE",
  );
  assert.deepEqual(verifyDocuments(dir, documents), [
    "third-party-licenses/unexpected.txt",
  ]);
});
test("公开源码白名单排除私密目录、照片、数据库、备份、日志和环境文件", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "parts-source-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const good = [
    "LICENSE",
    "README.md",
    "src/App.tsx",
    "electron/main.cjs",
    "electron/i18n.cjs",
    "electron/locales/en-US.json",
    "scripts/license-supplements/saxes-5.0.1-LICENSE.txt",
    "third-party-licenses/manifest.json",
    "docs/screenshots/13-settings-signature-test.png",
    ".github/workflows/check.yml",
  ];
  const bad = [
    ".local/private.txt",
    ".env",
    "src/.env.local",
    "blueparts.sqlite",
    "inventory/blueparts.sqlite",
    "ohmstow.sqlite",
    "inventory/ohmstow.sqlite.previous",
    "src/attachments/photo.png",
    "recovery/before-delete.zip",
    "release/app.exe",
    "notes-private.md",
    "docs/private-photo.png",
    "src/private-backup.json",
    "tests/secret.key",
    "build.log",
  ];
  for (const rel of [...good, ...bad]) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), "TEST");
  }
  for (const file of good) assert.ok(shouldIncludeSourceFile(file), file);
  for (const file of bad)
    assert.equal(shouldIncludeSourceFile(file), false, file);
  assert.deepEqual(collectSourceFiles(dir), good.sort());
  assert.equal(shouldIncludeSourceFile("src/../private.ts"), false);
  assert.equal(shouldIncludeSourceFile("src\\App.tsx"), true);
});
