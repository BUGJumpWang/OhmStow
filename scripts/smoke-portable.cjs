const { chromium } = require("@playwright/test");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const cameraSmoke = require("./camera-smoke.cjs");
const deletionSmoke = require("./deletion-smoke.cjs");
const licensingSmoke = require("./licensing-smoke.cjs");
const languageSmoke = require("./i18n-smoke.cjs");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-portable-"));
  const env = {
    ...process.env,
    OHMSTOW_DATA_DIR: dir,
    OHMSTOW_TEST_LOCALE: "zh-CN",
  };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.OHMSTOW_DEV;
  const child = spawn(
    path.resolve(
      "release/" +
        require("../package.json").build.portable.artifactName.replace(
          "${version}",
          require("../package.json").version,
        ),
    ),
    [
      "--remote-debugging-port=19339",
      "--disable-gpu",
      "--use-fake-device-for-media-stream=device-count=2",
    ],
    { env, stdio: "ignore" },
  );
  let browser;
  try {
    for (let i = 0; i < 80; i++) {
      try {
        browser = await chromium.connectOverCDP("http://127.0.0.1:19339", {
          timeout: 1000,
        });
        break;
      } catch {
        await sleep(500);
      }
    }
    assert.ok(browser, "Portable app did not expose a test window");
    const context = browser.contexts()[0];
    let page = context.pages()[0];
    if (!page) page = await context.waitForEvent("page");
    await page.waitForSelector(".app-shell");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const initial = await page.evaluate(() =>
      window.ohmstow.invoke("snapshot"),
    );
    assert.equal(initial.ok, true);
    assert.equal(initial.data.components.length, 0);
    await page.screenshot({
      path: "docs/screenshots/07-portable-home.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "快速入库", exact: true }).click();
    await page
      .locator(".modal")
      .getByLabel(/^芯片 ID/)
      .fill("TEST-PORTABLE-ONLY");
    await cameraSmoke(page);
    await page
      .locator(".modal")
      .getByRole("button", { name: "保存入库", exact: true })
      .click();
    await page.waitForSelector(".modal", { state: "detached" });
    const saved = await page.evaluate(() => window.ohmstow.invoke("snapshot"));
    assert.equal(saved.data.components.length, 1);
    assert.equal(saved.data.components[0].model, "TEST-PORTABLE-ONLY");
    assert.equal(saved.data.attachments.length, 1);
    assert.ok(saved.data.attachments[0].filename.endsWith(".jpg"));
    assert.ok(saved.data.settings.cameraDeviceId);
    await deletionSmoke(page);
    await licensingSmoke(page);
    await languageSmoke(page);
    console.log(
      "Portable single EXE: self-extraction, launch, empty stock, camera JPEG save, trash/recover/permanent delete and recovery ZIP, designer signature, offline license resources and zh-CN/en-US switching PASS",
    );
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => {
      const p = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
      p.on("close", resolve);
      p.on("error", resolve);
    });
    await sleep(500);
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
