const assert = require("node:assert/strict");
const { expect } = require("@playwright/test");
module.exports = async function cameraSmoke(page) {
  await page
    .getByRole("button", { name: "摄像头拍照", exact: true })
    .last()
    .click();
  const camera = page.getByRole("dialog", { name: "摄像头拍照", exact: true });
  try {
    await expect(
      camera.getByRole("button", { name: "拍照", exact: true }),
    ).toBeEnabled({ timeout: 15000 });
  } catch (error) {
    console.error(
      "Camera diagnostic:",
      await page.evaluate(async () => ({
        url: location.href,
        secure: isSecureContext,
        message: document.querySelector(".camera-dialog")?.textContent,
        devices: (await navigator.mediaDevices.enumerateDevices()).map((d) => ({
          kind: d.kind,
          label: d.label,
        })),
      })),
    );
    throw error;
  }
  const selected = await camera
    .getByRole("combobox", { name: "选择摄像头" })
    .inputValue();
  assert.ok(selected);
  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.ohmstow.invoke("snapshot"))).data
          .settings.cameraDeviceId,
    )
    .toBe(selected);
  await camera.getByRole("button", { name: "拍照", exact: true }).click();
  await expect(camera.getByAltText("拍摄照片预览")).toBeVisible();
  await camera.getByRole("button", { name: "重拍", exact: true }).click();
  await expect(
    camera.getByRole("button", { name: "拍照", exact: true }),
  ).toBeEnabled();
  await camera.getByRole("button", { name: "拍照", exact: true }).click();
  await camera.getByRole("button", { name: "上传", exact: true }).click();
  await expect(camera).toHaveCount(0);
  await expect(page.locator(".image-thumb")).toHaveCount(1);
};
