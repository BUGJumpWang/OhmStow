const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
function buildDocuments(root) {
  const lockText = fs.readFileSync(
    path.join(root, "package-lock.json"),
    "utf8",
  );
  const lock = JSON.parse(lockText);
  const files = new Map();
  const packages = [];
  for (const [sourcePath, locked] of Object.entries(lock.packages).sort(
    ([a], [b]) => a.localeCompare(b, "en"),
  )) {
    if (!sourcePath || locked.dev || !locked.version) continue;
    const dir = path.join(root, sourcePath);
    const pkg = JSON.parse(
      fs.readFileSync(path.join(dir, "package.json"), "utf8"),
    );
    if (pkg.version !== locked.version)
      throw new Error("依赖版本与锁文件不一致：" + sourcePath);
    if (
      typeof pkg.license !== "string" ||
      /UNLICENSED|UNKNOWN|AGPL|SSPL|BUSL/.test(pkg.license)
    )
      throw new Error("需要人工核查的依赖许可：" + pkg.name);
    const selectedLicense = pkg.name === "jszip" ? "MIT" : pkg.license;
    if (/GPL|LGPL/.test(selectedLicense))
      throw new Error("需要人工核查 copyleft 义务：" + pkg.name);
    const known = new Set([
      "MIT",
      "ISC",
      "BSD-2-Clause",
      "BSD-3-Clause",
      "Apache-2.0",
      "OFL-1.1",
      "Zlib",
      "Unlicense",
      "0BSD",
      "BlueOak-1.0.0",
      "Python-2.0",
      "WTFPL",
      "MIT/X11",
    ]);
    const terms = selectedLicense
      .replace(/\b(?:AND|OR)\b/g, " ")
      .replace(/[()]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    if (!terms.length || terms.some((term) => !known.has(term)))
      throw new Error(
        "未审核的 SPDX 许可表达式：" + pkg.name + " " + selectedLicense,
      );
    const destination =
      "third-party-licenses/npm/" +
      sourcePath.replace(/^node_modules\//, "").replaceAll("/", "__") +
      "@" +
      pkg.version;
    let candidates = fs
      .readdirSync(dir)
      .filter(
        (name) =>
          /^(?:licen[cs]e|copying|copyright|notice|unlicen[cs]e|authors)(?:[._-]|$)/i.test(
            name,
          ) && fs.statSync(path.join(dir, name)).isFile(),
      );
    const texts = candidates.map((name) => ({
      name: name + ".txt",
      source: sourcePath + "/" + name,
      text: fs.readFileSync(path.join(dir, name), "utf8"),
    }));
    if (!texts.length && pkg.name === "isarray" && pkg.version === "1.0.0")
      texts.push({
        name: "README-license.txt",
        source: sourcePath + "/README.md",
        text: fs.readFileSync(path.join(dir, "README.md"), "utf8"),
      });
    if (!texts.length && pkg.name === "saxes" && pkg.version === "5.0.1")
      texts.push({
        name: "upstream-LICENSE.txt",
        source:
          "https://github.com/lddubeau/saxes/blob/master/LICENSE; local snapshot: scripts/license-supplements/saxes-5.0.1-LICENSE.txt",
        text: fs.readFileSync(
          path.join(
            root,
            "scripts/license-supplements/saxes-5.0.1-LICENSE.txt",
          ),
          "utf8",
        ),
      });
    if (!texts.length)
      throw new Error("缺少可分发的许可文本：" + pkg.name + "@" + pkg.version);
    const licenses = texts.map((item) => {
      if (item.text.trim().length < 30)
        throw new Error("许可文本异常：" + item.source);
      const file = destination + "/" + item.name;
      files.set(file, item.text);
      return { file, source: item.source, sha256: sha256(item.text) };
    });
    packages.push({
      name: pkg.name,
      version: pkg.version,
      declaredLicense: pkg.license,
      selectedLicense,
      sourcePath,
      licenses,
    });
  }
  const electron = JSON.parse(
    fs.readFileSync(
      path.join(root, "node_modules/electron/package.json"),
      "utf8",
    ),
  );
  const runtime = [];
  for (const name of ["LICENSE", "LICENSES.chromium.html"]) {
    const text = fs.readFileSync(
      path.join(root, "node_modules/electron/dist", name),
      "utf8",
    );
    const file =
      "third-party-licenses/runtime/" +
      (name === "LICENSE" ? "LICENSE.electron.txt" : name);
    files.set(file, text);
    runtime.push({
      file,
      source: "node_modules/electron/dist/" + name,
      sha256: sha256(text),
    });
  }
  const manifest = {
    formatVersion: 1,
    packageLockSha256: sha256(lockText),
    scope:
      "All npm production dependencies (including renderer fonts/icons); development-only tools excluded. Electron/Chromium runtime included separately.",
    packages,
    electron: { version: electron.version, licenses: runtime },
  };
  files.set(
    "third-party-licenses/manifest.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
  const rows = packages
    .map(
      (p) =>
        "| " +
        p.name +
        " | " +
        p.version +
        " | " +
        p.selectedLicense +
        " | [原始文本](" +
        p.licenses[0].file +
        ") |",
    )
    .join("\n");
  files.set(
    "THIRD_PARTY_NOTICES.md",
    "# 第三方许可与版权声明\n\n" +
      "本项目自有代码采用 MIT；以下第三方软件、字体和图标仍按其原始许可证分发，不被重新授权为本项目 MIT。\n\n" +
      "由 scripts/licenses.cjs 根据 package-lock.json 与已安装包生成。范围为所有 npm 生产依赖（含本地字体、图标）及实际分发的 Electron/Chromium；不声称开发工具全部随 EXE 分发。源码贡献者通过 npm 安装的开发工具适用其包内独立许可。\n\n" +
      "- JSZip 的双许可中选择 MIT 分支；保留的上游原文同时含 GPL，不表示本项目选择 GPL。\n" +
      "- Lucide 为 ISC，原文保留 Feather / Cole Bemis 的版权信息。通用图标不是本项目独占设计。\n" +
      "- Inter 字体保持 OFL-1.1；不修改字体，不单独出售字体，也不改授 MIT。系统手写体仅调用已安装字体，不随程序复制。\n" +
      "- isarray 的完整许可位于其 README；saxes 的 npm 包漏带 LICENSE，补充上游公开原文及来源，见 scripts/license-supplements/README.md。\n" +
      "- 已移除旧 unzipper → binary → buffers 依赖链；不使用对缺失许可的自动猜测。\n\n" +
      "## Electron / Chromium\n\n" +
      "Electron " +
      electron.version +
      " 的 MIT 及 Chromium 等第三方条款保留在 third-party-licenses/runtime/；目录版根目录另保留 LICENSE.electron.txt 和 LICENSES.chromium.html。portable 单文件自解压后同样带有这些文件。\n\n" +
      "## npm 生产依赖（" +
      packages.length +
      " 个安装项）\n\n" +
      "| 包 | 版本 | 本次使用许可 | 文本 |\n| --- | --- | --- | --- |\n" +
      rows +
      "\n\n" +
      "完整的文件来源、许可文本 SHA-256 和锁文件校验值见 third-party-licenses/manifest.json。此清单是工程层面的许可留存，不是商标清查、专利清查或正式法律意见。\n",
  );
  return { files, manifest };
}
function verifyDocuments(root, documents) {
  const errors = [];
  for (const [rel, text] of documents.files) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text)
      errors.push(rel);
  }
  const generated = path.join(root, "third-party-licenses");
  function scan(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      const rel = path.relative(root, file).split(path.sep).join("/");
      if (entry.isSymbolicLink()) errors.push(rel);
      else if (entry.isDirectory()) scan(file);
      else if (!documents.files.has(rel)) errors.push(rel);
    }
  }
  if (fs.existsSync(generated)) scan(generated);
  return errors;
}
function writeDocuments(root, documents) {
  fs.rmSync(path.join(root, "third-party-licenses"), {
    recursive: true,
    force: true,
  });
  for (const [rel, text] of documents.files) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
}
if (require.main === module) {
  try {
    const root = path.join(__dirname, "..");
    const documents = buildDocuments(root);
    if (process.argv.includes("--check")) {
      const errors = verifyDocuments(root, documents);
      if (errors.length)
        throw new Error(
          "许可文件缺失或过期，请运行 npm run licenses：\n" + errors.join("\n"),
        );
    } else writeDocuments(root, documents);
    console.log(
      "License records " +
        (process.argv.includes("--check") ? "verified" : "generated") +
        ": " +
        documents.manifest.packages.length +
        " production dependency entries + Electron/Chromium; no unknown runtime licenses.",
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { buildDocuments, verifyDocuments, writeDocuments };
