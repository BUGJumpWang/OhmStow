const { test, expect, _electron: electron } = require("@playwright/test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const catalog = require("../../electron/locales/en-US.json");
const en = (message, ...values) => {
  const key = message.trim().replace(/\s+/g, " ");
  expect(catalog[key], `Missing English catalog key: ${key}`).toBeTruthy();
  return catalog[key].replace(/\{(\d+)\}/g, (_, i) =>
    String(values[Number(i)]),
  );
};
let app, page, dir;
async function launch(locale = "en-US") {
  const env = {
    ...process.env,
    OHMSTOW_DATA_DIR: dir,
    OHMSTOW_TEST_LOCALE: locale,
  };
  delete env.ELECTRON_RUN_AS_NODE;
  app = await electron.launch({
    args: [
      path.resolve(__dirname, "../.."),
      "--disable-gpu",
      "--use-fake-device-for-media-stream=device-count=2",
    ],
    env,
    timeout: 30000,
  });
  page = await app.firstWindow();
  await page.waitForSelector(".app-shell");
  await page.emulateMedia({ reducedMotion: "reduce" });
}
async function snapshot() {
  return page.evaluate(async () => {
    const result = await window.ohmstow.invoke("snapshot");
    if (!result.ok) throw new Error(result.error);
    return result.data;
  });
}
async function nav(message, language = "en-US") {
  await page
    .locator(".sidebar")
    .getByRole("button", {
      name: language === "en-US" ? en(message) : message,
      exact: true,
    })
    .click();
}
async function chooseLanguage(language, current = "en-US") {
  await nav("数据与设置", current);
  await page
    .getByLabel(current === "en-US" ? en("界面语言") : "界面语言", {
      exact: true,
    })
    .selectOption(language);
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    page
      .getByRole("button", {
        name: current === "en-US" ? en("保存设置") : "保存设置",
        exact: true,
      })
      .click(),
  ]);
  await expect(page.locator(".settings-page")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", language);
}
async function fitsViewport() {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
async function fitsDialog(dialog) {
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  const width = await page.evaluate(() => innerWidth);
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
  const close = dialog.getByRole("button", {
    name: en("关闭弹窗"),
    exact: true,
  });
  await expect(close).toBeVisible();
  await close.focus();
  await expect(close).toBeFocused();
}
test.beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-i18n-ui-"));
  await launch();
});
test.afterEach(async () => {
  await app?.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test("regional en-US starts empty and renders English pages, forms and accessible labels", async () => {
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  expect(await page.evaluate(() => window.ohmstow.locale)).toBe("en-US");
  const data = await snapshot();
  for (const collection of [
    "components",
    "sources",
    "locations",
    "projects",
    "tests",
    "movements",
    "attachments",
  ])
    expect(data[collection]).toHaveLength(0);
  await expect(
    page.getByText(en("你的元件库，等待第一颗宝藏"), { exact: true }),
  ).toBeVisible();
  for (const view of [
    "全部元件",
    "检测工作台",
    "来源板卡",
    "收纳位置",
    "我的项目",
    "封装与分类",
    "库存流水",
    "数据与设置",
  ]) {
    await nav(view);
    await expect(page.locator(".page-heading h1")).toBeVisible();
    expect(await page.locator(".page-heading h1").innerText()).not.toMatch(
      /[\u3400-\u9fff]/,
    );
  }
  for (const [view, add, title] of [
    ["来源板卡", "新建来源", "来源板卡 / 设备"],
    ["收纳位置", "新建位置", "收纳位置"],
    ["我的项目", "新建项目", "项目"],
  ]) {
    await nav(view);
    await page
      .getByRole("button", { name: en(add), exact: true })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName(en("新建{0}", en(title)));
    await expect(dialog.getByLabel(en("名称"), { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: en("取消"), exact: true }).click();
  }
  await nav("全部元件");
  await page.getByRole("button", { name: en("快速入库"), exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName(en("快速入库"));
  for (const label of [
    "芯片 ID / 型号",
    "元件名称 / 临时名称",
    "元件分类",
    "入库数量",
    "单位",
    "当前状态",
    "来源设备 / 板卡",
    "收纳位置",
  ])
    await expect(dialog.getByLabel(en(label), { exact: true })).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: en("搜索或选择封装"), exact: true }),
  ).toBeVisible();
  await expect(dialog.getByLabel(en("当前状态"))).toHaveValue("unknown");
  await dialog.getByRole("button", { name: en("取消"), exact: true }).click();
});

test("language switches both ways, returns to Settings, survives restart and OS changes without translating user data", async () => {
  await nav("全部元件");
  await page.getByRole("button", { name: en("快速入库"), exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog
    .getByLabel(en("芯片 ID / 型号"), { exact: true })
    .fill("用户自填型号");
  await dialog
    .getByLabel(en("元件名称 / 临时名称"), { exact: true })
    .fill("待识别  中文名称");
  await dialog
    .getByRole("button", {
      name: new RegExp(en("更多信息：丝印、规格、管理方式与备注")),
    })
    .click();
  await dialog
    .getByLabel(en("备注"), { exact: true })
    .fill("可用  用户备注\n不要翻译或折叠空白 {0}");
  await dialog
    .getByRole("button", { name: en("保存入库"), exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const before = (await snapshot()).components[0];
  await nav("数据与设置");
  await page
    .getByLabel(en("工作台名称"), { exact: true })
    .fill("我的  私人工作台");
  await page.getByLabel(en("默认低库存提醒值"), { exact: true }).fill("7");
  await chooseLanguage("zh-CN");
  await expect(page.getByLabel("工作台名称", { exact: true })).toHaveValue(
    "我的  私人工作台",
  );
  expect((await snapshot()).settings.lowStock).toBe(7);
  expect((await snapshot()).components[0]).toEqual(before);
  await app.close();
  await launch("en-GB");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await chooseLanguage("en-US", "zh-CN");
  await expect(page.getByLabel(en("工作台名称"), { exact: true })).toHaveValue(
    "我的  私人工作台",
  );
  await app.close();
  await launch("zh-TW");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  expect((await snapshot()).settings.language).toBe("en-US");
  expect((await snapshot()).components[0]).toEqual(before);
  await nav("全部元件");
  await expect(
    page
      .locator(".table-name-button, .table-component")
      .filter({ hasText: before.name })
      .first(),
  ).toBeVisible();
});

test("failed preference save keeps the language and draft fields without reloading", async () => {
  await nav("数据与设置");
  const before = (await snapshot()).settings;
  await page
    .getByLabel(en("工作台名称"), { exact: true })
    .fill("未保存的  草稿");
  await page.getByLabel(en("界面语言"), { exact: true }).selectOption("zh-CN");
  await page.evaluate(() => {
    window.__languageReloadMarker = "still here";
  });
  await app.evaluate(() => {
    const fs = process.getBuiltinModule("fs");
    const original = fs.renameSync;
    fs.renameSync = function (from, to) {
      if (String(to).endsWith("ohmstow.sqlite")) {
        fs.renameSync = original;
        throw new Error("TEST_SETTINGS_DISK_FAILURE");
      }
      return original.apply(this, arguments);
    };
  });
  await page.getByRole("button", { name: en("保存设置"), exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "TEST_SETTINGS_DISK_FAILURE",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  expect(await page.evaluate(() => window.__languageReloadMarker)).toBe(
    "still here",
  );
  await expect(page.getByLabel(en("工作台名称"), { exact: true })).toHaveValue(
    "未保存的  草稿",
  );
  await expect(page.getByLabel(en("界面语言"), { exact: true })).toHaveValue(
    "zh-CN",
  );
  expect((await snapshot()).settings).toEqual(before);
});

test("English 390/600px settings, forms, license, fake camera and deletion dialogs remain accessible", async () => {
  for (const width of [390, 600]) {
    await page.setViewportSize({ width, height: 850 });
    await nav("工作台总览");
    await fitsViewport();
    await nav("数据与设置");
    await fitsViewport();
    await expect(
      page.getByLabel(en("界面语言"), { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: en("MIT 开源 · 许可与第三方声明"),
        exact: true,
      })
      .click();
    let dialog = page.getByRole("dialog");
    await fitsDialog(dialog);
    await expect(dialog.locator("pre").first()).toContainText("MIT License");
    await dialog.getByRole("button", { name: en("关闭"), exact: true }).click();
    await nav("全部元件");
    await page
      .getByRole("button", { name: en("快速入库"), exact: true })
      .click();
    dialog = page.getByRole("dialog");
    await fitsDialog(dialog);
    await dialog
      .getByLabel(en("芯片 ID / 型号"), { exact: true })
      .fill(`LAYOUT-${width}`);
    await dialog
      .getByRole("button", { name: en("摄像头拍照"), exact: true })
      .click();
    const camera = page.getByRole("dialog", {
      name: en("摄像头拍照"),
      exact: true,
    });
    await fitsDialog(camera);
    await expect(
      camera.getByRole("button", { name: en("拍照"), exact: true }),
    ).toBeEnabled();
    await camera.getByRole("button", { name: en("退出"), exact: true }).click();
    await dialog
      .getByRole("button", { name: en("保存入库"), exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByTitle(en("移入回收站"), { exact: true }).last().click();
    dialog = page.getByRole("dialog");
    await fitsDialog(dialog);
    await expect(dialog).toHaveAccessibleName(en("删除元件到回收站？"));
    await dialog.getByRole("button", { name: en("取消"), exact: true }).click();
    await fitsViewport();
  }
});

test("restoring a backup in another language reloads all labels and preserves inventory", async () => {
  const backup = path.join(dir, "restore-language.zip");
  const saved = await page.evaluate(
    async () =>
      (
        await window.ohmstow.invoke("saveComponent", {
          name: "中文  用户数据",
          quantity: 3,
        })
      ).data,
  );
  expect(saved.components[0].name).toBe("中文  用户数据");
  await nav("数据与设置");
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, backup);
  await page.getByRole("button", { name: en("完整备份"), exact: true }).click();
  await expect(
    page.getByText(en("数据库与图片已完整备份"), { exact: true }),
  ).toBeVisible();
  await chooseLanguage("zh-CN");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, backup);
  await page.getByRole("button", { name: "从备份恢复", exact: true }).click();
  await page
    .getByRole("dialog", { name: "从完整备份恢复", exact: true })
    .getByRole("button", { name: "确认替换并恢复", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(page.getByRole("status")).toContainText(
    en("恢复完成。恢复前的数据已自动备份到数据目录的 recovery 文件夹"),
  );
  expect((await snapshot()).components[0]).toEqual(saved.components[0]);
  await expect(page.locator("nav").first()).toContainText(en("工作台总览"));
});

test("English import and restore previews preserve their non-destructive confirmations", async () => {
  const csv = path.join(dir, "inventory.csv");
  fs.writeFileSync(
    csv,
    "name,model,package,quantity\n中文用户元件,TEST-I18N,DIP-8,3\n",
  );
  await nav("数据与设置");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, csv);
  await page
    .getByRole("button", { name: en("导入 Excel / CSV"), exact: false })
    .click();
  let dialog = page.getByRole("dialog", {
    name: en("确认导入表格"),
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("中文用户元件");
  await expect(dialog).toContainText(
    en("仅新增记录；已有库存不会被覆盖。错误行将跳过，新记录重新分配编号。"),
  );
  await dialog.getByRole("button", { name: en("取消"), exact: true }).click();
  expect((await snapshot()).components).toHaveLength(0);
  const backup = path.join(dir, "backup.zip");
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, backup);
  await page.getByRole("button", { name: en("完整备份"), exact: true }).click();
  await expect(
    page.getByText(en("数据库与图片已完整备份"), { exact: true }),
  ).toBeVisible();
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, backup);
  await page
    .getByRole("button", { name: en("从备份恢复"), exact: true })
    .click();
  dialog = page.getByRole("dialog", {
    name: en("从完整备份恢复"),
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(
    en("恢复将替换当前工作台。操作前会自动保留一份当前数据的完整备份。"),
  );
  await dialog.getByRole("button", { name: en("取消"), exact: true }).click();
  expect((await snapshot()).components).toHaveLength(0);
});
