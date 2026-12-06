const { _electron: electron } = require("@playwright/test");
const { spawn } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const cameraSmoke = require("./camera-smoke.cjs");
const {
  PUBLIC_NAME,
  PRODUCT_NAME,
  PUBLIC_TITLE,
} = require("../electron/branding.cjs");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-dev-"));
  const vite = spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
    { stdio: "pipe" },
  );
  let output = "";
  vite.stdout.on("data", (bytes) => {
    output += bytes;
  });
  vite.stderr.on("data", (bytes) => {
    output += bytes;
  });
  const env = {
    ...process.env,
    OHMSTOW_DEV: "1",
    OHMSTOW_DATA_DIR: dir,
    OHMSTOW_TEST_LOCALE: "zh-CN",
  };
  delete env.ELECTRON_RUN_AS_NODE;
  let app;
  try {
    let ready = false;
    for (let i = 0; i < 60; i++) {
      ready = await new Promise((resolve) => {
        const req = http.get("http://127.0.0.1:5173", (res) => {
          res.resume();
          resolve(res.statusCode === 200);
        });
        req.on("error", () => resolve(false));
        req.setTimeout(500, () => {
          req.destroy();
          resolve(false);
        });
      });
      if (ready) break;
      await sleep(250);
    }
    assert.ok(ready, "Vite did not start: " + output);
    app = await electron.launch({
      args: [
        path.resolve("."),
        "--disable-gpu",
        "--use-fake-device-for-media-stream=device-count=2",
      ],
      env,
      timeout: 30000,
    });
    const page = await app.firstWindow();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.waitForSelector(".app-shell");
    assert.equal(await page.title(), PUBLIC_TITLE);
    assert.ok(
      (await page.locator(".brand").innerText()).includes(PRODUCT_NAME),
    );
    assert.ok((await page.locator(".brand").innerText()).includes(PUBLIC_NAME));
    await page.getByRole("button", { name: "快速入库", exact: true }).click();
    await page
      .locator(".modal")
      .getByLabel(/^芯片 ID/)
      .fill("TEST-DEV-ONLY");
    await cameraSmoke(page);
    assert.deepEqual(errors, []);
    console.log(
      "Development Vite + Electron + React Refresh CSP + camera (StrictMode): PASS",
    );
  } finally {
    if (app) await app.close();
    vite.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
