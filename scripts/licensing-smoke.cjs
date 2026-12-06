const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { expect } = require("@playwright/test");
const {
  PUBLIC_NAME,
  PRODUCT_NAME,
  PUBLIC_TITLE,
} = require("../electron/branding.cjs");
module.exports = async function licensingSmoke(page) {
  await expect(page).toHaveTitle(PUBLIC_TITLE);
  await expect(page.locator(".brand")).toContainText(PRODUCT_NAME);
  await expect(page.locator(".brand")).toContainText(PUBLIC_NAME);
  await expect(page.locator(".avatar")).toHaveText(PRODUCT_NAME.slice(0, 1));
  const r = await page.evaluate(() => window.ohmstow.invoke("licenseInfo"));
  assert.equal(r.ok, true);
  assert.match(r.data.projectLicense, /Copyright \(c\) 2026 BUGJumpWang/);
  assert.match(r.data.notices, /OFL-1.1/);
  assert.equal(path.basename(r.data.directory), "open-source");
  const manifest = JSON.parse(
    fs.readFileSync(
      path.join(r.data.directory, "third-party-licenses/manifest.json"),
      "utf8",
    ),
  );
  for (const row of [
    ...manifest.packages.flatMap((p) => p.licenses),
    ...manifest.electron.licenses,
  ])
    assert.equal(
      crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(r.data.directory, row.file)))
        .digest("hex"),
      row.sha256,
      row.file,
    );
  assert.ok(
    !manifest.packages.some((p) =>
      ["buffers", "binary", "chainsaw"].includes(p.name),
    ),
  );
  await page
    .locator("nav")
    .getByRole("button", { name: "数据与设置", exact: false })
    .click();
  await expect(page.locator(".version-identity")).toContainText(
    `${PRODUCT_NAME} · ${PUBLIC_NAME}`,
  );
  await expect(page.locator(".version-identity")).toContainText(
    `v${require("../package.json").version}`,
  );
  const signature = page.locator(".designer-signature");
  await signature.scrollIntoViewIfNeeded();
  await expect(signature).toHaveAttribute(
    "aria-label",
    "Designed By BUGJumpWang",
  );
  await page
    .getByRole("button", { name: "MIT 开源 · 许可与第三方声明", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "开源许可与第三方声明",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("pre").first()).toContainText("MIT License");
  await dialog.getByRole("button", { name: "关闭", exact: true }).click();
};
