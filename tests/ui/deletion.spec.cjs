const { test, expect, _electron: electron } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
let app, page, dir;
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR0cAAAAASUVORK5CYII=";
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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-deletion-ui-"));
  await launch();
});
test.afterEach(async () => {
  await app?.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
async function action(action, payload) {
  return page.evaluate(
    async ({ action, payload }) => {
      const r = await window.ohmstow.invoke(action, payload);
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
    { action, payload },
  );
}
async function stock() {
  return action("snapshot");
}
async function seed(name, quantity = 4, rich = false) {
  let s = await action("saveComponent", { name, model: name, quantity });
  let c = s.components.find((c) => c.name === name);
  if (rich) {
    s = await action("saveEntity", {
      collection: "projects",
      name: "TEST-PROJECT",
    });
    const p = s.projects[0];
    await action("adjust", {
      componentId: c.id,
      kind: "use",
      amount: 1,
      projectId: p.id,
    });
    s = await action("saveTest", {
      componentId: c.id,
      result: "TEST-DELETION-RESULT",
      conclusion: "pass",
    });
    await action("addAttachment", {
      ownerType: "component",
      ownerId: c.id,
      name: "TEST-PHOTO.png",
      data: png,
    });
    await action("addAttachment", {
      ownerType: "test",
      ownerId: s.tests[0].id,
      name: "TEST-TEST-PHOTO.png",
      data: png,
    });
  }
  return c;
}
async function nav() {
  await page.reload();
  await page.waitForSelector(".app-shell");
  await page
    .locator("nav")
    .getByRole("button", { name: "全部元件", exact: true })
    .click();
}
async function bin() {
  await page
    .locator(".inventory-tabs")
    .getByRole("button", { name: /回收站/ })
    .click();
}
async function trash(name) {
  await page.getByRole("button", { name: "删除 " + name, exact: true }).click();
  await page
    .locator(".modal")
    .getByRole("button", { name: "移入回收站", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
}
test("单件删除先确认，回收站只读且可恢复，原数量照片检测和项目历史保留", async () => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const c = await seed("TEST-DELETE-ONE", 5, true);
  await nav();
  await page.locator(".table-component").filter({ hasText: c.name }).click();
  await page.getByRole("button", { name: "删除元件", exact: true }).click();
  await page.screenshot({
    path: "docs/screenshots/10-delete-confirm-test.png",
    fullPage: true,
  });
  await page
    .locator(".modal")
    .getByRole("button", { name: "取消", exact: true })
    .click();
  expect((await stock()).components[0].deletedAt).toBeUndefined();
  await expect(page.locator(".detail-drawer")).toBeVisible();
  await page.getByRole("button", { name: "删除元件", exact: true }).click();
  await page
    .locator(".modal")
    .getByRole("button", { name: "移入回收站", exact: true })
    .click();
  await expect(page.locator(".detail-drawer")).toHaveCount(0);
  await expect(page.locator(".table-component")).toHaveCount(0);
  await page
    .locator(".inventory-tabs")
    .getByRole("button", { name: "归档", exact: true })
    .click();
  await expect(page.locator(".table-component")).toHaveCount(0);
  await bin();
  await expect(page.locator(".table-component")).toHaveCount(1);
  await page.screenshot({
    path: "docs/screenshots/11-recycle-bin-test.png",
    fullPage: true,
  });
  await page.locator(".table-component").first().click();
  await expect(page.locator(".detail-drawer")).toContainText("已在回收站");
  await expect(
    page
      .locator(".detail-drawer")
      .getByRole("button", { name: "编辑档案", exact: true }),
  ).toHaveCount(0);
  await page
    .locator(".detail-tabs")
    .getByRole("button", { name: /照片/ })
    .click();
  await expect(page.locator(".attachment-grid img")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "摄像头拍照", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "恢复元件", exact: true }).click();
  await page
    .locator(".modal")
    .getByRole("button", { name: "确认恢复", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
  await expect(page.locator(".table-component")).toHaveCount(0);
  await page
    .locator(".inventory-tabs")
    .getByRole("button", { name: /^全部元件/ })
    .click();
  await expect(page.locator(".table-component")).toHaveCount(1);
  const s = await stock();
  expect(s.components[0].quantity).toBe(4);
  expect(s.tests).toHaveLength(1);
  expect(s.attachments).toHaveLength(2);
  expect(s.movements.some((m) => m.kind === "use")).toBe(true);
  expect(s.movements.some((m) => m.kind === "trash")).toBe(true);
  expect(s.movements.some((m) => m.kind === "recover")).toBe(true);
  expect(errors).toEqual([]);
});
test("勾选批量删除与批量恢复，删除前归档状态独立保留，重启可见回收站", async () => {
  const a = await seed("TEST-BATCH-A"),
    b = await seed("TEST-BATCH-B"),
    c = await seed("TEST-ARCHIVED");
  await action("archiveComponent", { id: c.id, archived: true });
  await nav();
  await page
    .getByRole("checkbox", { name: "选中当前页全部元件", exact: true })
    .check();
  await page.getByRole("button", { name: "删除选中", exact: true }).click();
  await expect(page.locator(".modal")).toContainText("本次操作 2 项");
  await page
    .locator(".modal")
    .getByRole("button", { name: "移入回收站", exact: true })
    .click();
  await page
    .locator(".inventory-tabs")
    .getByRole("button", { name: "归档", exact: true })
    .click();
  await trash(c.name);
  await app.close();
  await launch();
  await nav();
  await bin();
  await expect(page.locator(".table-component")).toHaveCount(3);
  await page
    .getByRole("checkbox", { name: "选中当前页全部元件", exact: true })
    .check();
  await page.getByRole("button", { name: "恢复选中", exact: true }).click();
  await expect(page.locator(".modal")).toContainText("1 项将恢复到");
  await page
    .locator(".modal")
    .getByRole("button", { name: "确认恢复", exact: true })
    .click();
  await expect(page.locator(".table-component")).toHaveCount(0);
  const s = await stock();
  expect(s.components.find((x) => x.id === a.id).archived).toBe(false);
  expect(s.components.find((x) => x.id === b.id).archived).toBe(false);
  expect(s.components.find((x) => x.id === c.id).archived).toBe(true);
});
test("永久删除须核对编号和勾选，级联移除后可用自动 ZIP 找回，设置保留备份位置", async () => {
  const c = await seed("TEST-PERMANENT", 4, true);
  const keep = await seed("TEST-KEEP");
  await nav();
  await trash(c.name);
  await bin();
  await page
    .getByRole("button", { name: "永久删除 " + c.name, exact: true })
    .click();
  const modal = page.locator(".modal");
  await expect(
    modal.getByRole("button", { name: "确认永久删除", exact: true }),
  ).toBeDisabled();
  await modal.getByLabel(/^输入元件编号/).fill("WRONG");
  await modal.getByRole("checkbox").check();
  await expect(
    modal.getByRole("button", { name: "确认永久删除", exact: true }),
  ).toBeDisabled();
  await modal.getByLabel(/^输入元件编号/).fill(c.code);
  await expect(
    modal.getByRole("button", { name: "确认永久删除", exact: true }),
  ).toBeEnabled();
  await page.screenshot({
    path: "docs/screenshots/12-permanent-delete-test.png",
    fullPage: true,
  });
  await modal
    .getByRole("button", { name: "确认永久删除", exact: true })
    .click();
  await expect(
    modal.getByRole("heading", { name: "永久删除已完成", exact: true }),
  ).toBeVisible();
  const backupPath = await modal
    .getByLabel("删除前恢复备份", { exact: true })
    .inputValue();
  expect(fs.statSync(backupPath).size).toBeGreaterThan(1000);
  let s = await stock();
  expect(s.components).toHaveLength(1);
  expect(s.components[0].id).toBe(keep.id);
  expect(s.tests).toHaveLength(0);
  expect(s.attachments).toHaveLength(0);
  expect(s.movements.every((m) => m.componentId === keep.id)).toBe(true);
  expect(s.projects).toHaveLength(1);
  await modal.getByRole("button", { name: "完成", exact: true }).click();
  await page
    .locator("nav")
    .getByRole("button", { name: "数据与设置", exact: true })
    .click();
  await expect(page.locator(".deletion-backup-path")).toContainText(backupPath);
  await app.evaluate(({ dialog }, backupPath) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [backupPath],
    });
  }, backupPath);
  const preview = await action("previewRestore");
  await action("restore", { token: preview.token });
  s = await stock();
  expect(s.components).toHaveLength(2);
  expect(s.components.find((x) => x.id === c.id).deletedAt).toBeTruthy();
  expect(s.tests).toHaveLength(1);
  expect(s.attachments).toHaveLength(2);
  await action("recoverComponents", { ids: [c.id] });
  expect((await stock()).components.find((x) => x.id === c.id).quantity).toBe(
    3,
  );
});
test("设置页恢复备份提示保持卡片内边距，超长路径在桌面与窄屏完整换行", async ({}, testInfo) => {
  await page
    .locator("nav")
    .getByRole("button", { name: "数据与设置", exact: true })
    .click();
  await expect(page.locator(".settings-deletion-backup")).toHaveCount(0);
  const backupPath = [
    "C:",
    "TEST-ONLY",
    "恢复备份",
    "超长目录与元件资料".repeat(10),
    "unbrokenfilename".repeat(18) + ".zip",
  ].join(String.fromCharCode(92));
  await app.evaluate(({ app }, backupPath) => {
    const require = process
      .getBuiltinModule("module")
      .createRequire(app.getAppPath() + "/package.json");
    const { Store } = require("./electron/store.cjs");
    const original = Store.prototype.snapshot;
    Store.prototype.snapshot = function () {
      return { ...original.call(this), lastDeletionBackup: backupPath };
    };
  }, backupPath);
  await page.reload();
  await page.waitForSelector(".app-shell");
  await page
    .locator("nav")
    .getByRole("button", { name: "数据与设置", exact: true })
    .click();
  const hint = page.getByRole("complementary", {
    name: "永久删除恢复备份",
    exact: true,
  });
  const code = hint.locator(".deletion-backup-path");
  await expect(code).toHaveText(backupPath);
  await expect(hint).toContainText("恢复会替换整个工作台");
  for (const width of [1440, 900, 600, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await hint.scrollIntoViewIfNeeded();
    const geometry = await hint.evaluate((element) => {
      const panel = element.closest(".settings-section");
      const code = element.querySelector("code");
      const rect = element.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const codeRect = code.getBoundingClientRect();
      const dataRect = panel
        .querySelector(".data-path")
        .getBoundingClientRect();
      return {
        leftInset: rect.left - panelRect.left,
        rightInset: panelRect.right - rect.right,
        aligned: Math.abs(rect.left - dataRect.left) < 1,
        codeContained:
          codeRect.left >= rect.left && codeRect.right <= rect.right,
        codeWrapped:
          codeRect.height > parseFloat(getComputedStyle(code).lineHeight),
        noHintOverflow: element.scrollWidth <= element.clientWidth + 1,
        noCodeOverflow: code.scrollWidth <= code.clientWidth + 1,
        noPageOverflow: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    expect(geometry.leftInset, `width ${width}`).toBeGreaterThanOrEqual(22);
    expect(geometry.rightInset, `width ${width}`).toBeGreaterThanOrEqual(22);
    expect(geometry.aligned, `width ${width}`).toBe(true);
    expect(geometry.codeContained, `width ${width}`).toBe(true);
    expect(geometry.codeWrapped, `width ${width}`).toBe(true);
    expect(geometry.noHintOverflow, `width ${width}`).toBe(true);
    expect(geometry.noCodeOverflow, `width ${width}`).toBe(true);
    expect(geometry.noPageOverflow, `width ${width}`).toBe(true);
  }
  await page.screenshot({
    path: testInfo.outputPath("TEST-settings-recovery-path-390.png"),
    fullPage: true,
  });
});
test("恢复备份落盘失败时 UI 显示失败并保留元件，取消和 Esc 不误删", async () => {
  const c = await seed("TEST-BACKUP-FAIL");
  await page.setViewportSize({ width: 600, height: 780 });
  await nav();
  await trash(c.name);
  await bin();
  await page
    .getByRole("button", { name: "永久删除 " + c.name, exact: true })
    .click();
  await page
    .locator(".modal")
    .getByLabel(/^输入元件编号/)
    .fill(c.code);
  await page.locator(".modal").getByRole("checkbox").check();
  await page.keyboard.press("Escape");
  await expect(page.locator(".modal")).toHaveCount(0);
  expect((await stock()).components).toHaveLength(1);
  await page
    .getByRole("button", { name: "永久删除 " + c.name, exact: true })
    .click();
  await page
    .locator(".modal")
    .getByLabel(/^输入元件编号/)
    .fill(c.code);
  await page.locator(".modal").getByRole("checkbox").check();
  fs.writeFileSync(path.join(dir, "recovery"), "TEST-FAILURE");
  await page
    .locator(".modal")
    .getByRole("button", { name: "确认永久删除", exact: true })
    .click();
  await expect(page.locator(".modal").getByRole("alert")).toBeVisible();
  expect((await stock()).components).toHaveLength(1);
  await page
    .locator(".modal")
    .getByRole("button", { name: "取消", exact: true })
    .click();
  await expect(page.locator(".table-component")).toHaveCount(1);
});
