const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const JSZip = require("jszip");
const { Store } = require("../electron/store.cjs");
const {
  exportWorkbook,
  previewSpreadsheet,
} = require("../electron/spreadsheet.cjs");
const ExcelJS = require("exceljs");
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR0cAAAAASUVORK5CYII=";
async function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-test-"));
  const store = await Store.open(dir);
  t.after(() => {
    try {
      store.close();
    } catch {}
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return store;
}
test("首次启动空库存，只有可扩充的封装字典", async (t) => {
  const s = await fixture(t);
  assert.equal(s.snapshot().components.length, 0);
  assert.equal(s.snapshot().movements.length, 0);
  assert.ok(s.snapshot().packages.length > 70);
  const p = s.saveDictionary({ collection: "packages", name: "TEST-PACKAGE" });
  assert.equal(
    s.saveDictionary({ collection: "packages", name: "test-package" }).id,
    p.id,
  );
});
test("未知元件最少信息入库，编号连续且重启持久化", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 3 });
  assert.equal(c.name, "待识别元件");
  assert.equal(c.status, "unknown");
  assert.equal(c.code, "BP-000001");
  assert.equal(s.all("movements")[0].delta, 3);
  s.close();
  s.db = new s.SQL.Database(fs.readFileSync(s.file));
  assert.equal(s.get("components", c.id).quantity, 3);
  assert.equal(s.saveComponent({ quantity: 1 }).code, "BP-000002");
});
test("负库存、非法数量与单件数量受到约束，错误不改变流水", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 2 });
  assert.throws(
    () => s.adjust({ componentId: c.id, kind: "out", amount: 3 }),
    /变动后库存/,
  );
  assert.throws(() => s.adjust({ componentId: c.id, kind: "in", amount: -1 }));
  assert.throws(() => s.adjust({ componentId: c.id, kind: "in", amount: 0.1 }));
  assert.equal(s.all("movements").length, 1);
  assert.equal(s.get("components", c.id).quantity, 2);
  assert.throws(() => s.saveComponent({ quantity: 2, mode: "single" }));
  assert.throws(() => s.saveComponent({ quantity: NaN }));
});
test("编辑不允许绕过流水改变数量，位置与状态变更留痕", async (t) => {
  const s = await fixture(t);
  const l = s.saveEntity({ collection: "locations", name: "TEST-BOX" });
  const c = s.saveComponent({ quantity: 4 });
  s.saveComponent({
    ...c,
    quantity: 900,
    locationId: l.id,
    status: "available",
  });
  assert.equal(s.get("components", c.id).quantity, 4);
  assert.ok(s.all("movements").some((m) => m.kind === "location"));
  assert.ok(s.all("movements").some((m) => m.kind === "status"));
});
test("项目领用与退回，不能超退；用完保留状态及档案", async (t) => {
  const s = await fixture(t);
  const p = s.saveEntity({ collection: "projects", name: "TEST-PROJECT" });
  const c = s.saveComponent({ quantity: 5, status: "available" });
  s.adjust({ componentId: c.id, kind: "use", amount: 5, projectId: p.id });
  assert.equal(s.get("components", c.id).status, "depleted");
  assert.throws(
    () =>
      s.adjust({
        componentId: c.id,
        kind: "return",
        amount: 6,
        projectId: p.id,
      }),
    /最多可退回/,
  );
  s.adjust({ componentId: c.id, kind: "return", amount: 2, projectId: p.id });
  assert.equal(s.get("components", c.id).quantity, 2);
  assert.equal(s.get("components", c.id).status, "available");
  assert.throws(() =>
    s.adjust({ componentId: c.id, kind: "return", amount: 4, projectId: p.id }),
  );
  assert.equal(
    s.all("movements").reduce((n, m) => n + m.delta, 0),
    2,
  );
});
test("多次检测保留历史，默认不自动宣称可用", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1, status: "untested" });
  s.saveTest({ componentId: c.id, result: "test only", conclusion: "pass" });
  assert.equal(s.get("components", c.id).status, "untested");
  s.saveTest({
    componentId: c.id,
    result: "second test only",
    conclusion: "suspect",
    updateStatus: true,
  });
  assert.equal(s.get("components", c.id).status, "retest");
  assert.equal(s.all("tests").length, 2);
});
test("归档保留库存与记录，可恢复，不允许向归档记录加数", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 8 });
  s.archiveComponent({ id: c.id, archived: true });
  assert.equal(s.get("components", c.id).quantity, 8);
  assert.throws(() => s.adjust({ componentId: c.id, kind: "in", amount: 1 }));
  s.archiveComponent({ id: c.id, archived: false });
  assert.equal(s.get("components", c.id).archived, false);
  assert.equal(s.all("movements").length, 3);
});
test("关联校验与多层位置防循环", async (t) => {
  const s = await fixture(t);
  const a = s.saveEntity({ collection: "locations", name: "TEST-AREA" });
  const b = s.saveEntity({
    collection: "locations",
    name: "TEST-SLOT",
    parentId: a.id,
  });
  assert.throws(
    () => s.saveEntity({ ...a, collection: "locations", parentId: b.id }),
    /循环/,
  );
  assert.throws(() => s.saveComponent({ sourceId: "missing" }), /关联记录/);
  assert.equal(s.all("components").length, 0);
});
test("事务失败整体回滚，不消耗编号；磁盘写入失败也回滚", async (t) => {
  const s = await fixture(t);
  assert.throws(() =>
    s.transaction(() => {
      s.saveComponent({ quantity: 1 });
      s.saveComponent({ quantity: -1 });
    }),
  );
  assert.equal(s.all("components").length, 0);
  assert.equal(s.saveComponent({ quantity: 1 }).code, "BP-000001");
  const persist = s.persist;
  s.persist = () => {
    throw new Error("disk test");
  };
  assert.throws(() => s.saveComponent({ quantity: 1 }), /disk test/);
  s.persist = persist;
  assert.equal(s.all("components").length, 1);
  assert.equal(s.meta("sequence"), 1);
});
test("含照片完整备份可在干净数据库恢复", async (t) => {
  const s = await fixture(t);
  const source = s.saveEntity({ collection: "sources", name: "TEST-SOURCE" });
  const c = s.saveComponent({ quantity: 2, sourceId: source.id });
  const image = s.addAttachment({
    ownerType: "component",
    ownerId: c.id,
    name: "test.png",
    data: png,
  });
  const buffer = await s.backupBuffer();
  const other = await fixture(t);
  const preview = await other.previewRestore(buffer);
  assert.equal(preview.summary.attachments, 1);
  other.restore(preview);
  assert.equal(other.get("components", c.id).quantity, 2);
  assert.equal(other.get("components", c.id).sourceId, source.id);
  assert.ok(fs.existsSync(path.join(other.imagesDir, image.filename)));
  assert.equal(other.saveComponent({ quantity: 1 }).code, "BP-000002");
});
test("损坏备份、附件缺失、无效关联与流水不一致均拒绝", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 2 });
  s.addAttachment({
    ownerType: "component",
    ownerId: c.id,
    name: "test.png",
    data: png,
  });
  const buffer = await s.backupBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const a = s.all("attachments")[0];
  zip.remove("attachments/" + a.filename);
  const missingImage = await zip.generateAsync({ type: "nodebuffer" });
  await assert.rejects(() => s.previewRestore(missingImage), /缺少图片/);
  const data = s.snapshot();
  data.components[0].quantity = 99;
  assert.throws(() => s.validateRestore(data), /不一致/);
  await assert.rejects(() => s.previewRestore(Buffer.from("not a zip")));
  assert.equal(s.get("components", c.id).quantity, 2);
});
test("附件格式校验并禁止任意文件写入", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1 });
  assert.throws(
    () =>
      s.addAttachment({
        ownerType: "component",
        ownerId: c.id,
        data: Buffer.from("<script>").toString("base64"),
      }),
    /图片/,
  );
  assert.throws(
    () =>
      s.addAttachment({
        ownerType: "component",
        ownerId: "missing",
        data: png,
      }),
    /不存在/,
  );
  assert.equal(s.all("attachments").length, 0);
});
test("选中导出真正 XLSX，仅包含选中记录，导入可预览重复项", async (t) => {
  const s = await fixture(t);
  const a = s.saveComponent({
    name: "TEST-A",
    model: "TEST-CHIP-A",
    package: "DIP-8",
    quantity: 7,
  });
  const b = s.saveComponent({
    name: "TEST-B",
    model: "TEST-CHIP-B",
    quantity: 3,
  });
  const buffer = await exportWorkbook(s.snapshot(), [a.id]);
  assert.equal(buffer[0], 80);
  assert.equal(buffer[1], 75);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  assert.equal(sheet.rowCount, 2);
  assert.equal(sheet.getCell("B2").value, "TEST-A");
  assert.equal(sheet.getCell("G2").value, 7);
  assert.notEqual(sheet.getCell("B2").value, b.name);
  const preview = await previewSpreadsheet(buffer, ".xlsx", s.snapshot());
  assert.equal(preview.valid, 0);
  assert.equal(preview.invalid, 1);
  const clean = await fixture(t);
  const next = await previewSpreadsheet(buffer, ".xlsx", clean.snapshot());
  assert.equal(next.valid, 1);
  assert.equal(next.rows[0].data.quantity, 7);
});
test("CSV 包含 UTF-8 BOM、导入校验错误，不执行公式", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ name: '=HYPERLINK("test")', quantity: 1 });
  const xlsx = await exportWorkbook(s.snapshot(), [c.id]);
  const w = new ExcelJS.Workbook();
  await w.xlsx.load(xlsx);
  assert.equal(w.worksheets[0].getCell("B2").type, ExcelJS.ValueType.String);
  const csv = await exportWorkbook(s.snapshot(), [c.id], "csv");
  assert.equal(csv.subarray(0, 3).toString("hex"), "efbbbf");
  assert.ok(csv.toString("utf8").includes("'=HYPERLINK"));
  const preview = await previewSpreadsheet(
    Buffer.from("名称,数量\nTEST-ERROR,-3\nTEST-OK,2"),
    " .csv".trim(),
    s.snapshot(),
  );
  assert.equal(preview.valid, 1);
  assert.equal(preview.invalid, 1);
});
test("CSV 保留前导零型号与封装，不进行数值类型猜测", async (t) => {
  const s = await fixture(t);
  const preview = await previewSpreadsheet(
    Buffer.from("名称,型号,封装,数量\nTEST-LEADING-ZERO,001234,0603,2"),
    ".csv",
    s.snapshot(),
  );
  assert.equal(preview.valid, 1);
  assert.equal(preview.rows[0].data.model, "001234");
  assert.equal(preview.rows[0].data.package, "0603");
});
test("备份 SHA-256 检查可检测数据与图片损坏，字段缺失拒绝恢复", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ name: "TEST-INTEGRITY", quantity: 1 });
  const a = s.addAttachment({
    ownerType: "component",
    ownerId: c.id,
    name: "test.png",
    data: png,
  });
  const original = await s.backupBuffer();
  const zip = await JSZip.loadAsync(original);
  const data = JSON.parse(await zip.file("ohmstow-data.json").async("string"));
  data.components[0].name = "TEST-CHANGED";
  zip.file("ohmstow-data.json", JSON.stringify(data));
  await assert.rejects(
    () =>
      zip
        .generateAsync({ type: "nodebuffer" })
        .then((b) => s.previewRestore(b)),
    /完整性检查失败/,
  );
  const images = await JSZip.loadAsync(original);
  const bytes = await images
    .file("attachments/" + a.filename)
    .async("nodebuffer");
  bytes[bytes.length - 1] ^= 1;
  images.file("attachments/" + a.filename, bytes);
  await assert.rejects(
    () =>
      images
        .generateAsync({ type: "nodebuffer" })
        .then((b) => s.previewRestore(b)),
    /完整性检查失败/,
  );
  const invalid = s.snapshot();
  delete invalid.components[0].model;
  assert.throws(() => s.validateRestore(invalid), /字段/);
});
test("系统区域格式仅初始化一次，保存语言严格校验且不改写用户内容", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-language-"));
  let s;
  t.after(() => {
    s?.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  s = await Store.open(dir, { systemLocale: "fr-FR" });
  assert.equal(s.snapshot().settings.language, "en-US");
  assert.equal(s.snapshot().settings.name, "My electronics workbench");
  assert.ok(s.all("categories").some((row) => row.name === "Uncategorized"));
  assert.ok(
    s.all("packages").some((row) => row.name === "Unknown / to be confirmed"),
  );
  const c = s.saveComponent({ name: "自定义 user 内容", quantity: 3 });
  const before = s.snapshot();
  s.saveSettings({ ...before.settings, language: "zh-CN" });
  assert.deepEqual(s.snapshot().components, before.components);
  assert.deepEqual(s.snapshot().categories, before.categories);
  assert.deepEqual(s.snapshot().packages, before.packages);
  for (const language of ["fr-FR", "zh", "", null, {}, 1])
    assert.throws(
      () => s.saveSettings({ ...before.settings, language }),
      /语言/,
    );
  s.close();
  s = await Store.open(dir, { systemLocale: "en-US" });
  assert.equal(s.snapshot().settings.language, "zh-CN");
  assert.equal(s.get("components", c.id).name, c.name);
  s.transaction(() =>
    s.setMeta("settings", { ...s.meta("settings"), language: "invalid" }),
  );
  s.close();
  s = await Store.open(dir, { systemLocale: "zh-Hant-TW" });
  assert.equal(s.snapshot().settings.language, "zh-CN");
});
test("手动恢复缺少语言的旧完整 ZIP 保留当前语言，且仅写新格式", async (t) => {
  const s = await fixture(t);
  s.saveSettings({ ...s.meta("settings"), language: "en-US" });
  s.saveComponent({ name: "TEST-LEGACY-ZIP", quantity: 2 });
  const legacyZip = await JSZip.loadAsync(await s.backupBuffer());
  const data = JSON.parse(
    await legacyZip.file("ohmstow-data.json").async("string"),
  );
  delete data.settings.language;
  delete data.app;
  legacyZip.remove("ohmstow-data.json");
  legacyZip.remove("ohmstow.sqlite");
  legacyZip.file("data.json", JSON.stringify(data));
  legacyZip.file(
    "manifest.json",
    JSON.stringify({ app: "blueparts", version: 1 }),
  );
  const preview = await s.previewRestore(
    await legacyZip.generateAsync({ type: "nodebuffer" }),
  );
  s.restore(preview);
  assert.equal(s.meta("settings").language, "en-US");
  const rewritten = await JSZip.loadAsync(await s.backupBuffer());
  assert.equal(
    JSON.parse(await rewritten.file("manifest.json").async("string")).app,
    "ohmstow",
  );
  assert.ok(rewritten.file("ohmstow-data.json"));
  assert.equal(rewritten.file("data.json"), null);
  assert.equal(rewritten.file("blueparts.sqlite"), null);
});
test("后端翻译按规范化完整键查表，参数不翻译且不递归插值", () => {
  const { translate, resolveLanguage } = require("../electron/i18n.cjs");
  const catalog = require("../electron/locales/en-US.json");
  assert.equal(translate("  名称\n", "en-US"), catalog["名称"]);
  assert.equal(translate("  未知文案\n", "en-US"), "未知文案");
  assert.equal(
    translate("{0}必须是 {1}～{2} 之间的整数", "en-US", [
      " 原值 {1} 名称 ",
      0,
      9,
    ]),
    " 原值 {1} 名称  must be an integer from 0 to 9",
  );
  assert.equal(
    translate("名称 {0}", "zh-CN", ["  原值\n 保留  "]),
    "名称   原值\n 保留  ",
  );
  for (const locale of ["zh-CN", "zh-TW", "ZH-Hant", "zh_SG", "zh"])
    assert.equal(resolveLanguage(locale), "zh-CN");
  for (const locale of ["en-US", "ja-JP", "fr-FR", "", undefined])
    assert.equal(resolveLanguage(locale), "en-US");
});
test("英文表格导出及手动重导入保留用户内容与系统枚举", async (t) => {
  const s = await fixture(t);
  s.saveSettings({ ...s.meta("settings"), language: "en-US" });
  const c = s.saveComponent({
    name: "自定义名称",
    model: "TEST-ENGLISH-ROUNDTRIP",
    quantity: 1,
    mode: "single",
    status: "available",
    estimated: true,
    package: "USER-PACKAGE",
    unit: "自定义单位",
  });
  const data = s.snapshot();
  const workbook = await exportWorkbook(data, [c.id]);
  const preview = await previewSpreadsheet(workbook, ".xlsx", {
    ...data,
    components: [],
  });
  assert.equal(preview.valid, 1);
  assert.equal(preview.rows[0].data.name, c.name);
  assert.equal(preview.rows[0].data.unit, c.unit);
  assert.equal(preview.rows[0].data.status, c.status);
  assert.equal(preview.rows[0].data.mode, c.mode);
  assert.equal(preview.rows[0].data.estimated, true);
});
