const ExcelJS = require("exceljs");
const { Readable } = require("node:stream");
const { PUBLIC_NAME } = require("./branding.cjs");
const { translate } = require("./i18n.cjs");
const STATUS = {
  unknown: "待识别",
  untested: "待测试",
  available: "可用",
  retest: "需复测",
  suspect: "疑似损坏",
  damaged: "已损坏",
  depleted: "已用完",
};
const COLUMNS = [
  ["编号", "code", 18],
  ["名称", "name", 26],
  ["芯片 ID / 型号", "model", 24],
  ["丝印 / 标记", "marking", 24],
  ["分类", "category", 18],
  ["封装", "package", 20],
  ["数量", "quantity", 12],
  ["单位", "unit", 10],
  ["状态", "status", 16],
  ["来源板卡", "source", 26],
  ["收纳位置", "location", 30],
  ["规格参数", "specs", 36],
  ["备注", "notes", 42],
  ["数量为估算", "estimated", 16],
  ["管理方式", "mode", 14],
  ["低库存提醒值", "threshold", 18],
  ["资料链接", "datasheet", 36],
  ["创建时间", "createdAt", 25],
  ["更新时间", "updatedAt", 25],
];
function locationPath(data, key) {
  const visited = new Set();
  const parts = [];
  while (key && !visited.has(key)) {
    visited.add(key);
    const l = data.locations.find((l) => l.id === key);
    if (!l) break;
    parts.unshift(l.name);
    key = l.parentId;
  }
  return parts.join(" / ");
}
async function exportWorkbook(data, ids, format = "xlsx") {
  const language = data.settings?.language || "zh-CN";
  const t = (message) => translate(message, language);
  const selected = new Set(ids);
  const rows = data.components.filter((c) => selected.has(c.id));
  if (!rows.length) throw new Error("请先选中要导出的元件");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = PUBLIC_NAME;
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(t("元件库存"), {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = COLUMNS.map(([header, key, width]) => ({
    header: t(header),
    key,
    width,
  }));
  for (const c of rows)
    sheet.addRow({
      ...c,
      status: t(STATUS[c.status] || c.status),
      source: data.sources.find((s) => s.id === c.sourceId)?.name || "",
      location: locationPath(data, c.locationId),
      estimated: t(c.estimated ? "是" : "否"),
      mode: t(c.mode === "single" ? "单件" : "批次"),
      createdAt: c.createdAt
        ? new Date(c.createdAt).toLocaleString(language)
        : "",
      updatedAt: c.updatedAt
        ? new Date(c.updatedAt).toLocaleString(language)
        : "",
    });
  sheet.autoFilter = { from: "A1", to: "S1" };
  sheet.getRow(1).height = 32;
  sheet.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF249FDC" },
    };
    cell.alignment = { vertical: "middle" };
  });
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    row.height = 27;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.font = {
        name: "Microsoft YaHei",
        size: 10,
        color: { argb: "FF334A60" },
      };
      if (index % 2 === 0)
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF0F8FD" },
        };
    });
  });
  if (format === "csv") {
    sheet.eachRow((row, index) => {
      if (index === 1) return;
      row.eachCell((cell) => {
        if (
          typeof cell.value === "string" &&
          /^[\s]*[=+@\-\t\r]/.test(cell.value)
        )
          cell.value = "\'" + cell.value;
      });
    });
    return Buffer.concat([
      Buffer.from("\uFEFF"),
      Buffer.from(await workbook.csv.writeBuffer()),
    ]);
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
function textCell(value) {
  if (value == null) return "";
  if (typeof value === "object") {
    if (value.richText) return value.richText.map((t) => t.text).join("");
    if (value.text) return String(value.text);
    if (value.result != null) return String(value.result);
    return "";
  }
  return String(value).trim();
}
async function previewSpreadsheet(buffer, extension, data) {
  const t = (message) => translate(message, data.settings?.language || "zh-CN");
  if (buffer.length > 20 * 1024 * 1024)
    throw new Error("导入表格不能超过 20 MB");
  const workbook = new ExcelJS.Workbook();
  let sheet;
  if (extension === ".csv")
    sheet = await workbook.csv.read(Readable.from(buffer), {
      map: (value) => value,
      parserOptions: { bom: true },
    });
  else {
    await workbook.xlsx.load(buffer);
    sheet = workbook.worksheets[0];
  }
  if (!sheet) throw new Error("表格中没有工作表");
  if (sheet.rowCount > 10001) throw new Error("每次最多导入 10000 行");
  const headers = new Map();
  sheet
    .getRow(1)
    .eachCell((cell, col) => headers.set(textCell(cell.value), col));
  const aliases = {
    name: ["名称", "元件名称", "name"],
    model: ["芯片 ID / 型号", "芯片ID", "型号", "model"],
    marking: ["丝印 / 标记", "丝印", "marking"],
    category: ["分类", "category"],
    package: ["封装", "package"],
    quantity: ["数量", "quantity"],
    unit: ["单位", "unit"],
    status: ["状态", "status"],
    notes: ["备注", "notes"],
    specs: ["规格参数", "specs"],
    source: ["来源板卡", "source"],
    location: ["收纳位置", "location"],
    code: ["编号", "code"],
    estimated: ["数量为估算", "estimated"],
    mode: ["管理方式", "mode"],
    threshold: ["低库存提醒值", "threshold"],
    datasheet: ["资料链接", "datasheet"],
  };
  const cols = {};
  for (const [key, names] of Object.entries(aliases))
    cols[key] = names
      .flatMap((n) => [n, translate(n, "en-US")])
      .map((n) => headers.get(n))
      .find(Boolean);
  if (!cols.name && !cols.model)
    throw new Error(
      "第一行至少需要“名称”或“型号”列；建议使用本软件导出的表格格式",
    );
  const rows = [];
  const seen = new Set(
    data.components
      .filter((c) => c.model && !c.deletedAt)
      .map((c) => c.model.toLowerCase() + "|" + c.package.toLowerCase()),
  );
  const sourceNames = new Map(data.sources.map((s) => [s.name, s.id]));
  const locationNames = new Map(
    data.locations.map((l) => [locationPath(data, l.id), l.id]),
  );
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    const value = {};
    for (const [key, col] of Object.entries(cols))
      value[key] = col ? textCell(row.getCell(col).value) : "";
    if (!Object.values(value).some(Boolean)) return;
    const errors = [];
    const warnings = [];
    const quantity = value.quantity === "" ? 1 : Number(value.quantity);
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      quantity > 1000000000
    )
      errors.push("数量必须为非负整数");
    const threshold = value.threshold === "" ? 5 : Number(value.threshold);
    if (
      !Number.isSafeInteger(threshold) ||
      threshold < 0 ||
      threshold > 1000000000
    )
      errors.push("低库存值无效");
    const pack = value.package || t("未知 / 待确认");
    const signature = value.model.toLowerCase() + "|" + pack.toLowerCase();
    if (value.model && seen.has(signature))
      errors.push("型号与封装重复，请使用库存加数或编辑现有档案");
    if (value.model) seen.add(signature);
    if (value.code && data.components.some((c) => c.code === value.code))
      errors.push("编号已存在");
    if (value.source && !sourceNames.has(value.source))
      warnings.push("来源板卡不存在，将留空");
    if (value.location && !locationNames.has(value.location))
      warnings.push("收纳位置不存在，将留空");
    const status =
      Object.entries(STATUS).find(
        ([key, label]) =>
          label === value.status ||
          translate(label, "en-US") === value.status ||
          key === value.status,
      )?.[0] || "unknown";
    if (
      value.status &&
      !Object.values(STATUS).some(
        (label) =>
          label === value.status || translate(label, "en-US") === value.status,
      ) &&
      !Object.keys(STATUS).includes(value.status)
    )
      warnings.push("状态无法识别，将设为待识别");
    const mode = ["单件", translate("单件", "en-US"), "single"].includes(
      value.mode,
    )
      ? "single"
      : "batch";
    if (mode === "single" && quantity > 1) errors.push("单件数量不能大于 1");
    if (quantity > 0 && status === "depleted")
      errors.push("已用完的元件数量应为 0");
    rows.push({
      row: index,
      errors: errors.map(t),
      warnings: warnings.map(t),
      data: {
        name: value.name || value.model || t("待识别元件"),
        model: value.model,
        marking: value.marking,
        category: value.category || t("待分类"),
        package: pack,
        quantity,
        unit: value.unit || t("个"),
        status: quantity === 0 ? "depleted" : status,
        notes: value.notes,
        specs: value.specs,
        sourceId: sourceNames.get(value.source) || "",
        locationId: locationNames.get(value.location) || "",
        threshold,
        mode,
        estimated: ["是", translate("是", "en-US"), "true", "1"].includes(
          value.estimated,
        ),
        datasheet: value.datasheet,
      },
    });
  });
  return {
    rows,
    valid: rows.filter((r) => !r.errors.length).length,
    invalid: rows.filter((r) => r.errors.length).length,
  };
}
module.exports = { exportWorkbook, previewSpreadsheet, locationPath, STATUS };
