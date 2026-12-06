const { test, expect, _electron: electron } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
let app, page, dir;
async function launch() {
  const env = {
    ...process.env,
    OHMSTOW_DATA_DIR: dir,
    OHMSTOW_TEST_LOCALE: "zh-CN",
  };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.OHMSTOW_DEV;
  app = await electron.launch({
    args: [path.resolve(__dirname, "../.."), "--disable-gpu"],
    env,
    timeout: 30000,
  });
  page = await app.firstWindow();
  await page.waitForSelector(".app-shell");
  await page.emulateMedia({ reducedMotion: "reduce" });
}
test.beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-ui-"));
  await launch();
});
test.afterEach(async () => {
  await app?.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
async function nav(name) {
  await page
    .locator(".sidebar")
    .getByRole("button", { name, exact: false })
    .first()
    .click();
}
async function addEntity(view, add, name, extra) {
  await nav(view);
  await page.getByRole("button", { name: add, exact: true }).first().click();
  const modal = page.locator(".modal");
  await modal.getByLabel("名称", { exact: true }).fill(name);
  if (extra) await extra(modal);
  await modal.getByRole("button", { name: "保存档案", exact: true }).click();
  await expect(page.locator(".modal")).toHaveCount(0);
}
async function snapshot() {
  return page.evaluate(async () => {
    const r = await window.ohmstow.invoke("snapshot");
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });
}
test("首次启动空库存、所有页面可访问及窄屏布局", async () => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await expect(page.getByText("你的元件库，等待第一颗宝藏")).toBeVisible();
  expect((await snapshot()).components).toHaveLength(0);
  await page.screenshot({
    path: "docs/screenshots/01-overview.png",
    fullPage: true,
  });
  for (const name of [
    "全部元件",
    "检测工作台",
    "来源板卡",
    "收纳位置",
    "我的项目",
    "封装与分类",
    "库存流水",
    "数据与设置",
  ]) {
    await nav(name);
    await expect(page.locator(".page-heading h1")).toBeVisible();
  }
  await nav("全部元件");
  await page.screenshot({
    path: "docs/screenshots/02-inventory-empty.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 600, height: 850 });
  await nav("工作台总览");
  await expect(page.locator(".welcome-banner")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "docs/screenshots/03-narrow.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("实际 UI 入库、封装搜索、自定义、连续录入、加减、检测与持久化", async () => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await addEntity("来源板卡", "新建来源", "TEST-SOURCE");
  await addEntity("收纳位置", "新建位置", "TEST-BOX");
  await addEntity("我的项目", "新建项目", "TEST-PROJECT");
  await nav("全部元件");
  await page.getByRole("button", { name: "快速入库", exact: true }).click();
  let modal = page.locator(".modal");
  await modal
    .getByLabel(/^芯片 ID/)
    .pressSequentially("TEST-CHIP-A", { delay: 15 });
  await expect(modal.getByLabel(/^芯片 ID/)).toHaveValue("TEST-CHIP-A");
  await modal.getByRole("button", { name: "搜索或选择封装" }).click();
  await modal.getByPlaceholder("输入封装名称…").fill("SOP-8");
  await modal.getByRole("button", { name: "SOP-8", exact: true }).click();
  await modal.getByLabel("入库数量", { exact: true }).fill("5");
  await modal
    .getByLabel("来源设备 / 板卡", { exact: true })
    .selectOption({ label: "TEST-SOURCE" });
  await modal
    .getByLabel("收纳位置", { exact: true })
    .selectOption({ label: "TEST-BOX" });
  await modal.getByRole("button", { name: "保存并继续", exact: true }).click();
  await expect(
    modal.getByText("已连续录入 1 项，已沿用来源和收纳位置。"),
  ).toBeVisible();
  await expect(
    modal.getByLabel("来源设备 / 板卡", { exact: true }),
  ).not.toHaveValue("");
  await modal
    .getByLabel("元件名称 / 临时名称", { exact: true })
    .fill("TEST-UNKNOWN");
  await modal.getByRole("button", { name: "搜索或选择封装" }).click();
  await modal.getByPlaceholder("输入封装名称…").fill("TEST-CUSTOM-PACKAGE");
  await modal
    .getByRole("button", { name: "使用新封装“TEST-CUSTOM-PACKAGE”" })
    .click();
  await modal.getByRole("button", { name: "保存入库", exact: true }).click();
  await expect(modal).toHaveCount(0);
  let data = await snapshot();
  expect(data.components).toHaveLength(2);
  expect(data.packages.some((p) => p.name === "TEST-CUSTOM-PACKAGE")).toBe(
    true,
  );
  let c = data.components.find((c) => c.model === "TEST-CHIP-A");
  await page
    .getByRole("button", { name: "给 TEST-CHIP-A 加数", exact: true })
    .click();
  modal = page.locator(".modal");
  await modal.getByLabel("变动数量", { exact: true }).fill("3");
  await modal.getByRole("button", { name: "确认加数", exact: true }).click();
  await expect(modal).toHaveCount(0);
  expect(
    (await snapshot()).components.find((x) => x.id === c.id).quantity,
  ).toBe(8);
  await page
    .getByRole("button", { name: "给 TEST-CHIP-A 减数", exact: true })
    .click();
  modal = page.locator(".modal");
  await modal.getByRole("button", { name: "项目领用", exact: true }).click();
  await modal.getByLabel("变动数量", { exact: true }).fill("2");
  await modal.getByLabel(/关联项目/).selectOption({ label: "TEST-PROJECT" });
  await modal.getByRole("button", { name: "确认减数", exact: true }).click();
  await expect(modal).toHaveCount(0);
  expect(
    (await snapshot()).components.find((x) => x.id === c.id).quantity,
  ).toBe(6);
  await page
    .getByRole("button", { name: "检测 TEST-CHIP-A", exact: true })
    .click();
  modal = page.locator(".modal");
  await modal
    .getByLabel("仪器 / 测试方式", { exact: true })
    .fill("TEST-INSTRUMENT");
  await modal
    .getByLabel("测量结果 / 观察记录", { exact: true })
    .fill("TEST-RESULT-ONLY");
  await modal.getByLabel("人工结论", { exact: true }).selectOption("pass");
  await modal.getByLabel("按本次结论更新元件状态", { exact: true }).check();
  await modal
    .getByRole("button", { name: "保存检测记录", exact: true })
    .click();
  await expect(modal).toHaveCount(0);
  data = await snapshot();
  expect(data.tests).toHaveLength(1);
  expect(data.components.find((x) => x.id === c.id).status).toBe("available");
  await page.screenshot({
    path: "docs/screenshots/04-inventory-test-data.png",
    fullPage: true,
  });
  await page
    .locator(".table-component")
    .filter({ hasText: "TEST-CHIP-A" })
    .click();
  await expect(page.locator(".detail-drawer")).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/05-detail-test-data.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "关闭详情", exact: true }).click();
  await page.getByLabel("全局搜索", { exact: true }).fill("TEST-NO-MATCH");
  await expect(page.getByText("暂时没有匹配的元件")).toBeVisible();
  await page.getByRole("button", { name: "清除筛选", exact: true }).click();
  await expect(page.locator(".table-component")).toHaveCount(2);
  await app.close();
  await launch();
  data = await snapshot();
  expect(data.components).toHaveLength(2);
  expect(data.components.find((x) => x.id === c.id).quantity).toBe(6);
  expect(data.tests).toHaveLength(1);
  expect(errors).toEqual([]);
});
test("UI 选中导出、附件备份恢复、表格导入预览", async () => {
  await nav("全部元件");
  await page.getByRole("button", { name: "快速入库", exact: true }).click();
  let modal = page.locator(".modal");
  await modal.getByLabel(/^芯片 ID/).fill("TEST-EXPORT");
  await modal.getByLabel("入库数量", { exact: true }).fill("4");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR0cAAAAASUVORK5CYII=",
    "base64",
  );
  await modal
    .locator("input[type=file]")
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: png });
  await modal.getByRole("button", { name: "保存入库", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await expect(page.locator(".component-avatar img")).toBeVisible();
  expect(
    await page
      .locator(".component-avatar img")
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  const exportPath = path.join(dir, "selected.xlsx");
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, exportPath);
  await page.getByLabel("选择 TEST-EXPORT", { exact: true }).check();
  await page.getByRole("button", { name: "导出 Excel", exact: true }).click();
  await expect(
    page.getByText("已导出 1 条元件记录", { exact: true }),
  ).toBeVisible();
  expect(fs.existsSync(exportPath)).toBe(true);
  const backupPath = path.join(dir, "backup.zip");
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, backupPath);
  await nav("数据与设置");
  await page.getByRole("button", { name: "完整备份", exact: true }).click();
  await expect(
    page.getByText("数据库与图片已完整备份", { exact: true }),
  ).toBeVisible();
  expect(fs.existsSync(backupPath)).toBe(true);
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, backupPath);
  await page.getByRole("button", { name: "从备份恢复", exact: true }).click();
  modal = page.locator(".modal");
  await expect(
    modal.getByRole("heading", { name: "从完整备份恢复" }),
  ).toBeVisible();
  await modal
    .getByRole("button", { name: "确认替换并恢复", exact: true })
    .click();
  await expect(modal).toHaveCount(0);
  expect(fs.readdirSync(path.join(dir, "recovery")).length).toBe(1);
  expect((await snapshot()).attachments).toHaveLength(1);
  await nav("数据与设置");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, exportPath);
  await page.getByRole("button", { name: "导入 Excel / CSV" }).click();
  modal = page.locator(".modal");
  await expect(modal.getByText(/型号与封装重复/)).toBeVisible();
  await modal.getByRole("button", { name: "取消", exact: true }).click();
  const csv = path.join(dir, "new.csv");
  fs.writeFileSync(
    csv,
    "名称,型号,封装,数量\nTEST-IMPORT,TEST-IMPORT-ID,DIP-8,3\nTEST-ERROR,TEST-ERROR-ID,DIP-8,-2",
  );
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, csv);
  await page.getByRole("button", { name: "导入 Excel / CSV" }).click();
  modal = page.locator(".modal");
  await expect(modal.getByText("1 行可导入", { exact: true })).toBeVisible();
  await expect(modal.getByText("1 行需修正", { exact: true })).toBeVisible();
  await modal
    .getByRole("button", { name: "导入 1 条记录", exact: true })
    .click();
  await expect(modal).toHaveCount(0);
  expect((await snapshot()).components).toHaveLength(2);
});

test("设置页艺术署名、离线 MIT / 第三方声明及窄屏展示，使用独立 OhmStow 目录", async () => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await expect(page).toHaveTitle("元芯仓 · 本地电子拆件库存管理");
  await expect(page.locator(".brand")).toContainText("元芯仓");
  await expect(page.locator(".brand")).toContainText("OhmStow");
  await expect(page.locator(".chip-inner")).toContainText("OhmStow");
  await expect(page.locator(".avatar")).toHaveText("元");
  const userData = await app.evaluate(({ app }) => app.getPath("userData"));
  expect(path.basename(userData)).toBe("OhmStow");
  expect((await snapshot()).dataPath).toBe(dir);
  await nav("数据与设置");
  await expect(page.locator(".version-identity")).toContainText(
    "元芯仓 · OhmStow",
  );
  await expect(page.locator(".version-identity")).toContainText(
    "v" + require("../../package.json").version,
  );
  const signature = page.locator(".designer-signature");
  await signature.scrollIntoViewIfNeeded();
  await expect(signature).toHaveAttribute(
    "aria-label",
    "Designed By BUGJumpWang",
  );
  await expect(
    signature.getByText("Designed By", { exact: true }),
  ).toBeVisible();
  await expect(
    signature.getByText("BUGJumpWang", { exact: true }),
  ).toBeVisible();
  const nameBox = await page.locator(".version-identity").boundingBox();
  const signatureBox = await signature.boundingBox();
  expect(signatureBox.x).toBeGreaterThanOrEqual(nameBox.x + nameBox.width);
  await page
    .locator(".version-note")
    .screenshot({ path: "docs/screenshots/13-settings-signature-test.png" });
  const licenseButton = page.getByRole("button", {
    name: "MIT 开源 · 许可与第三方声明",
    exact: true,
  });
  await licenseButton.click();
  const modal = page.getByRole("dialog", {
    name: "开源许可与第三方声明",
    exact: true,
  });
  await expect(modal).toBeVisible();
  await expect(modal.locator("pre").first()).toContainText(
    "Copyright (c) 2026 BUGJumpWang",
  );
  await modal.getByText("第三方依赖与素材来源", { exact: true }).click();
  await expect(modal.locator("pre").last()).toContainText("OFL-1.1");
  const info = await page.evaluate(() => window.ohmstow.invoke("licenseInfo"));
  expect(info.ok).toBe(true);
  expect(
    fs.existsSync(
      path.join(info.data.directory, "third-party-licenses/manifest.json"),
    ),
  ).toBe(true);
  await app.evaluate(({ shell }) => {
    shell.openPath = async (file) => {
      global.__licenseOpened = file;
      return "";
    };
  });
  await modal
    .getByRole("button", { name: "打开完整许可目录", exact: true })
    .click();
  expect(await app.evaluate(() => global.__licenseOpened)).toBe(
    info.data.directory,
  );
  await page.keyboard.press("Alt+n");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(licenseButton).toBeFocused();
  for (const width of [600, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await signature.scrollIntoViewIfNeeded();
    await expect(signature).toBeInViewport();
    await expect(page.locator(".version-identity")).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await licenseButton.click();
    await expect(modal).toBeVisible();
    await expect(
      modal.getByRole("button", { name: "关闭", exact: true }),
    ).toBeInViewport();
    await modal.getByRole("button", { name: "关闭", exact: true }).click();
  }
  expect(errors).toEqual([]);
});
