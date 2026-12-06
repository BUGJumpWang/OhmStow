const { expect } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const catalog = require("../electron/locales/en-US.json");
module.exports = async function languageSmoke(page) {
  const before = (await page.evaluate(() => window.ohmstow.invoke("snapshot")))
    .data;
  assert.ok(fs.existsSync(path.join(before.dataPath, "ohmstow.sqlite")));
  assert.ok(!fs.existsSync(path.join(before.dataPath, "blueparts.sqlite")));
  await page.getByLabel("界面语言", { exact: true }).selectOption("en-US");
  await page.getByRole("button", { name: "保存设置", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(
    page.getByLabel(catalog["界面语言"], { exact: true }),
  ).toHaveValue("en-US");
  await expect(page).toHaveTitle(
    "OhmStow · " + catalog["本地电子拆件库存管理"],
  );
  await expect(page.locator(".designer-signature")).toHaveAttribute(
    "aria-label",
    "Designed By BUGJumpWang",
  );
  const after = (await page.evaluate(() => window.ohmstow.invoke("snapshot")))
    .data;
  assert.deepEqual(after.components, before.components);
  assert.equal(after.settings.language, "en-US");
  for (const width of [600, 390]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page
      .getByRole("button", {
        name: catalog["MIT 开源 · 许可与第三方声明"],
        exact: true,
      })
      .click();
    const dialog = page.getByRole("dialog", {
      name: catalog["开源许可与第三方声明"],
      exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("pre").first()).toContainText("MIT License");
    await dialog
      .getByRole("button", { name: catalog["关闭"], exact: true })
      .click();
  }
  await page
    .getByLabel(catalog["界面语言"], { exact: true })
    .selectOption("zh-CN");
  await page
    .getByRole("button", { name: catalog["保存设置"], exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByLabel("界面语言", { exact: true })).toHaveValue(
    "zh-CN",
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
};
