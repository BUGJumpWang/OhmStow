const { _electron: electron } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const cameraSmoke = require("./camera-smoke.cjs");
const deletionSmoke = require("./deletion-smoke.cjs");
const licensingSmoke = require("./licensing-smoke.cjs");
const languageSmoke = require("./i18n-smoke.cjs");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-packaged-"));
  const env = {
    ...process.env,
    OHMSTOW_DATA_DIR: dir,
    OHMSTOW_TEST_LOCALE: "zh-CN",
  };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.OHMSTOW_DEV;
  let app;
  try {
    app = await electron.launch({
      executablePath: path.resolve(
        "release/win-unpacked/" +
          require("../package.json").build.productName +
          ".exe",
      ),
      args: [
        "--disable-gpu",
        "--use-fake-device-for-media-stream=device-count=2",
      ],
      env,
      timeout: 30000,
    });
    const page = await app.firstWindow();
    await page.waitForSelector(".app-shell");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const initial = await page.evaluate(() =>
      window.ohmstow.invoke("snapshot"),
    );
    assert.equal(initial.ok, true);
    assert.equal(initial.data.components.length, 0);
    await page.screenshot({
      path: "docs/screenshots/06-packaged-home.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "快速入库", exact: true }).click();
    await cameraSmoke(page);
    await page
      .locator(".modal")
      .getByRole("button", { name: "取消", exact: true })
      .click();
    const created = await page.evaluate(() =>
      window.ohmstow.invoke("saveComponent", {
        name: "TEST-PACKAGED-ONLY",
        quantity: 2,
      }),
    );
    assert.equal(created.ok, true);
    assert.equal(created.data.components.length, 1);
    const cid = created.data.components[0].id;
    const image = await page.evaluate(
      (id) =>
        window.ohmstow.invoke("addAttachment", {
          ownerType: "component",
          ownerId: id,
          name: "test.png",
          data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR0cAAAAASUVORK5CYII=",
        }),
      cid,
    );
    assert.equal(image.ok, true);
    const filename = image.data.attachments[0].filename;
    const imageWorks = await page.evaluate(
      (filename) =>
        new Promise((resolve) => {
          const im = new Image();
          im.onload = () => resolve(im.naturalWidth > 0);
          im.onerror = () => resolve(false);
          im.src = "atom-asset://image/" + filename;
        }),
      filename,
    );
    assert.equal(imageWorks, true);
    const output = path.join(dir, "packaged-test.xlsx");
    await app.evaluate(({ dialog }, output) => {
      dialog.showSaveDialog = async () => ({
        canceled: false,
        filePath: output,
      });
    }, output);
    const exported = await page.evaluate(
      (id) => window.ohmstow.invoke("export", { ids: [id] }),
      cid,
    );
    assert.equal(exported.ok, true);
    assert.ok(fs.statSync(output).size > 1000);
    await page.reload();
    await page.waitForSelector(".app-shell");
    await deletionSmoke(page);
    await licensingSmoke(page);
    await languageSmoke(page);
    assert.deepEqual(errors, []);
    console.log(
      "Packaged Windows app: launch, empty database, camera, SQLite, image protocol, XLSX, trash/recover/permanent delete, recovery backup, designer signature, offline license resources and zh-CN/en-US switching PASS",
    );
    await app.close();
    app = null;
    fs.rmSync(dir, { recursive: true, force: true });
  } finally {
    if (app) await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
