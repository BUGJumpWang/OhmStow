const fs = require("node:fs");
const path = require("node:path");
const ROOT_FILES = new Set([
  "README.md",
  "LICENSE",
  "NOTICE.md",
  "THIRD_PARTY_NOTICES.md",
  "CONTRIBUTING.md",
  ".gitignore",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.ts",
  "playwright.config.cjs",
  "index.html",
  "使用说明.txt",
  "打开元件库.cmd",
]);
const PRIVATE_DIRS = new Set([
  ".local",
  ".git",
  "node_modules",
  "release",
  "dist",
  "attachments",
  "recovery",
  "inventory",
  "test-results",
  "playwright-report",
  ".test-data",
]);
function shouldIncludeSourceFile(relative) {
  const rel = relative.replaceAll("\\", "/");
  const parts = rel.split("/");
  if (
    parts.some(
      (p) => !p || p === ".." || PRIVATE_DIRS.has(p) || p.startsWith(".env"),
    )
  )
    return false;
  if (/\.(?:sqlite(?:[.-].*)?|db|log|zip|xlsx|csv|pem|key|pfx)$/i.test(rel))
    return false;
  if (parts.length === 1) return ROOT_FILES.has(rel);
  if (parts[0] === "src") return /\.(?:ts|tsx|css)$/.test(rel);
  if (rel === "electron/locales/en-US.json") return true;
  if (parts[0] === "electron" || parts[0] === "tests")
    return /\.cjs$/.test(rel);
  if (parts[0] === "scripts")
    return (
      /\.(?:cjs|py)$/.test(rel) ||
      /^scripts\/license-supplements\/[\w.-]+\.(?:txt|md)$/.test(rel)
    );
  if (parts[0] === "assets")
    return (
      /^assets\/icon\.(?:png|ico)$/.test(rel) || rel === "assets/name-note.svg"
    );
  if (parts[0] === "third-party-licenses")
    return /\.(?:txt|md|json|html)$/.test(rel);
  if (parts[0] === "docs")
    return (
      /^docs\/(?:数据模型与设计|验收测试|更新记录|开源说明)\.md$/.test(rel) ||
      /^docs\/screenshots\/\d{2}-[a-z0-9-]+\.png$/.test(rel)
    );
  return /^\.github\/workflows\/[a-z0-9-]+\.ya?ml$/.test(rel);
}
function collectSourceFiles(root) {
  const files = [];
  function walk(dir, prefix = "") {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (PRIVATE_DIRS.has(entry.name) || entry.isSymbolicLink()) continue;
      if (
        !prefix &&
        entry.isDirectory() &&
        ![
          "src",
          "electron",
          "scripts",
          "tests",
          "assets",
          "docs",
          "third-party-licenses",
          ".github",
        ].includes(entry.name)
      )
        continue;
      const rel = prefix + entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), rel + "/");
      else if (shouldIncludeSourceFile(rel)) files.push(rel);
    }
  }
  walk(root);
  return files.sort();
}
module.exports = { shouldIncludeSourceFile, collectSourceFiles };
