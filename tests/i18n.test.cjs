const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.join(__dirname, "..");
const catalog = require("../electron/locales/en-US.json");
const { translate, resolveLanguage } = require("../electron/i18n.cjs");
const { loadRendererModule } = require("../scripts/load-renderer-test.cjs");
const normalize = (text) => text.trim().replace(/\s+/g, " ");
const slots = (text) => (text.match(/\{\d+\}/g) || []).sort();

test("离线英文目录的键、占位符和前后端输出保持一致，参数不被翻译", () => {
  const renderer = loadRendererModule(path.join(root, "src/i18n.ts"), "en-US");
  assert.ok(Object.keys(catalog).length >= 800);
  for (const [key, value] of Object.entries(catalog)) {
    assert.equal(key, normalize(key), key);
    assert.equal(typeof value, "string", key);
    assert.ok(value.trim(), key);
    assert.deepEqual(slots(value), slots(key), key);
    assert.ok(!/[\u3400-\u9fff]/.test(value), key);
    const count =
      Math.max(-1, ...slots(key).map((token) => Number(token.slice(1, -1)))) +
      1;
    const params = Array.from(
      { length: count },
      (_, i) => "用户  内容" + i + " {0}",
    );
    const expected = value.replace(/\{(\d+)\}/g, (_, i) => params[Number(i)]);
    assert.equal(translate(key, "en-US", params), expected, key);
    assert.equal(renderer.t(key, ...params), expected, key);
  }
  assert.equal(
    translate("只翻译作者编写的文案", "en-US"),
    "只翻译作者编写的文案",
  );
  assert.equal(renderer.unitLabel("用户单位  {0}"), "用户单位  {0}");
  assert.equal(resolveLanguage("zh-TW"), "zh-CN");
});

test("界面作者文案与后端校验文案不缺失英文词条", () => {
  const messages = new Set();
  const missing = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.(?:tsx?|cjs)$/.test(file)) {
        const source = ts.createSourceFile(
          file,
          fs.readFileSync(file, "utf8"),
          ts.ScriptTarget.Latest,
          true,
          file.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.JS,
        );
        function record(node) {
          if (
            ts.isStringLiteral(node) ||
            ts.isNoSubstitutionTemplateLiteral(node)
          ) {
            const key = normalize(node.text);
            if (/[\u3400-\u9fff]/.test(key)) {
              messages.add(key);
              if (!Object.hasOwn(catalog, key))
                missing.push(path.relative(root, file) + ": " + key);
            }
          } else if (ts.isConditionalExpression(node)) {
            record(node.whenTrue);
            record(node.whenFalse);
          } else if (ts.isArrayLiteralExpression(node))
            node.elements.forEach(record);
        }
        function visit(node) {
          if (
            ts.isCallExpression(node) &&
            /^(?:t|tr|this\.t|fail)$/.test(node.expression.getText(source)) &&
            node.arguments.length
          )
            record(node.arguments[0]);
          ts.forEachChild(node, visit);
        }
        visit(source);
      }
    }
  }
  walk(path.join(root, "src"));
  walk(path.join(root, "electron"));
  assert.ok(messages.size > 600);
  assert.deepEqual(missing, []);
});

test("首次区域格式选择使用Windows区域格式API，而不是显示语言或旧环境变量", () => {
  const main = fs.readFileSync(path.join(root, "electron/main.cjs"), "utf8");
  assert.ok(main.includes("app.getSystemLocale()"));
  assert.ok(
    main.indexOf("app.getSystemLocale()") > main.indexOf("app.whenReady()"),
  );
  assert.ok(!/app\.getLocale\(/.test(main));
  assert.ok(
    main.includes(
      "process.env.OHMSTOW_DATA_DIR && process.env.OHMSTOW_TEST_LOCALE",
    ),
  );
  const preload = fs.readFileSync(
    path.join(root, "electron/preload.cjs"),
    "utf8",
  );
  assert.ok(preload.includes('exposeInMainWorld("ohmstow"'));
  assert.ok(!/blueparts/i.test(preload));
  assert.ok(main.includes('ipcMain.on("ohmstow:locale"'));
  assert.ok(main.includes("trustedFrame(event)"));
});

test("README仅含图标标题、灰色小字说明及先中后英的主要功能", () => {
  const text = fs.readFileSync(path.join(root, "README.md"), "utf8");
  const lines = text.trim().split(/\r?\n/);
  assert.match(lines[0], /^<h1>.*assets\/icon\.png.*元芯仓.*OhmStow.*<\/h1>$/);
  assert.match(lines[1], /assets\/name-note\.svg/);
  assert.ok(lines[1].includes("名字随便起的，如遇侵权请联系我更改"));
  const headings = lines.filter((line) => /^#+ /.test(line));
  assert.deepEqual(headings, ["## 主要功能", "## Features"]);
  assert.ok(text.indexOf("## 主要功能") < text.indexOf("## Features"));
  assert.ok(
    !/1\.3\.0|更新记录|更新日志|Changelog|npm (?:run|ci)|release\//i.test(text),
  );
  const note = fs.readFileSync(path.join(root, "assets/name-note.svg"), "utf8");
  assert.ok(note.includes("（名字随便起的，如遇侵权请联系我更改）"));
  assert.match(note, /font-size="11"/);
  assert.match(note, /fill="#[0-9a-f]{6}"/i);
  const { shouldIncludeSourceFile } = require("../scripts/source-files.cjs");
  assert.ok(shouldIncludeSourceFile("assets/name-note.svg"));
  assert.ok(shouldIncludeSourceFile("electron/locales/en-US.json"));
  assert.ok(!shouldIncludeSourceFile("electron/locales/private.json"));
});
