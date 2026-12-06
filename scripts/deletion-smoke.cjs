const assert = require("node:assert/strict");
const fs = require("node:fs");
const { expect } = require("@playwright/test");
module.exports = async function deletionSmoke(page) {
  await page
    .locator("nav")
    .getByRole("button", { name: "全部元件", exact: true })
    .click();
  const snapshot = async () => {
    const r = await page.evaluate(() => window.ohmstow.invoke("snapshot"));
    assert.equal(r.ok, true);
    return r.data;
  };
  const original = await snapshot();
  const component = original.components[0];
  assert.ok(component);
  await page
    .getByRole("button", { name: "删除 " + component.name, exact: true })
    .click();
  await page
    .locator(".modal")
    .getByRole("button", { name: "移入回收站", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
  assert.ok(
    (await snapshot()).components.find((c) => c.id === component.id).deletedAt,
  );
  await page
    .locator(".inventory-tabs")
    .getByRole("button", { name: /回收站/ })
    .click();
  await page
    .getByRole("button", { name: "恢复 " + component.name, exact: true })
    .click();
  await page
    .locator(".modal")
    .getByRole("button", { name: "确认恢复", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
  assert.equal(
    (await snapshot()).components.find((c) => c.id === component.id).deletedAt,
    undefined,
  );
  await page
    .locator(".inventory-tabs")
    .getByRole("button", { name: /^全部元件/ })
    .click();
  await page
    .getByRole("button", { name: "删除 " + component.name, exact: true })
    .click();
  await page
    .locator(".modal")
    .getByRole("button", { name: "移入回收站", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
  await page
    .locator(".inventory-tabs")
    .getByRole("button", { name: /回收站/ })
    .click();
  await page
    .getByRole("button", { name: "永久删除 " + component.name, exact: true })
    .click();
  await page
    .locator(".modal")
    .getByLabel(/^输入元件编号/)
    .fill(component.code);
  await page.locator(".modal").getByRole("checkbox").check();
  await page
    .locator(".modal")
    .getByRole("button", { name: "确认永久删除", exact: true })
    .click();
  await expect(
    page
      .locator(".modal")
      .getByRole("heading", { name: "永久删除已完成", exact: true }),
  ).toBeVisible();
  const after = await snapshot();
  assert.equal(
    after.components.some((c) => c.id === component.id),
    false,
  );
  assert.equal(
    after.movements.some((m) => m.componentId === component.id),
    false,
  );
  assert.equal(
    after.attachments.some((a) => a.ownerId === component.id),
    false,
  );
  assert.ok(fs.statSync(after.lastDeletionBackup).size > 1000);
  await page
    .locator(".modal")
    .getByRole("button", { name: "完成", exact: true })
    .click();
};
