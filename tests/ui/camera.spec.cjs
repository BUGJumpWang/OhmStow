const { test, expect, _electron: electron } = require("@playwright/test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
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
  await page.evaluate(() => {
    window.cameraTest = { streams: [], calls: [] };
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      window.cameraTest.calls.push(constraints);
      if (window.cameraTest.errorName)
        throw new DOMException("TEST-ONLY", window.cameraTest.errorName);
      const s = await original(constraints);
      window.cameraTest.streams.push(s);
      if (window.cameraTest.delay)
        await new Promise((resolve) => {
          window.cameraTest.release = resolve;
        });
      return s;
    };
  });
}
test.beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-camera-ui~regression-"));
  await launch();
});
test.afterEach(async () => {
  await app?.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
async function stock() {
  return page.evaluate(
    async () => (await window.ohmstow.invoke("snapshot")).data,
  );
}
async function quick() {
  await page
    .locator("nav")
    .getByRole("button", { name: "工作台总览", exact: true })
    .click();
  await page.getByRole("button", { name: "快速入库", exact: true }).click();
  await page
    .locator(".modal:not(.camera-dialog .modal)")
    .getByLabel(/^芯片 ID/)
    .fill("TEST-CAMERA-ONLY");
}
function dialog() {
  return page.getByRole("dialog", { name: "摄像头拍照", exact: true });
}
async function openCamera() {
  await page
    .getByRole("button", { name: "摄像头拍照", exact: true })
    .last()
    .click();
  await expect(
    dialog().getByRole("button", { name: "拍照", exact: true }),
  ).toBeEnabled();
}
async function stopped() {
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.cameraTest.streams.every((s) =>
          s.getTracks().every((t) => t.readyState === "ended"),
        ),
      ),
    )
    .toBe(true);
}
test("拍照定格、重拍、上传为本地附件，并记忆默认摄像头", async () => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await quick();
  await openCamera();
  const select = dialog().getByRole("combobox", { name: "选择摄像头" });
  const devices = await select
    .locator("option")
    .evaluateAll((nodes) =>
      nodes
        .map((n) => ({ id: n.value, label: n.textContent }))
        .filter((d) => d.id),
    );
  expect(devices.length).toBeGreaterThanOrEqual(2);
  await select.selectOption(devices[1].id);
  await expect(
    dialog().getByRole("button", { name: "拍照", exact: true }),
  ).toBeEnabled();
  await expect
    .poll(async () => (await stock()).settings.cameraDeviceId)
    .toBe(devices[1].id);
  await page.screenshot({
    path: "docs/screenshots/08-camera-live-test.png",
    fullPage: true,
  });
  await dialog().getByRole("button", { name: "拍照", exact: true }).click();
  await expect(dialog().getByAltText("拍摄照片预览")).toBeVisible();
  await expect(select).toBeDisabled();
  const first = await dialog().getByAltText("拍摄照片预览").getAttribute("src");
  expect(first.startsWith("data:image/jpeg;base64,")).toBe(true);
  await stopped();
  expect((await stock()).components).toHaveLength(0);
  expect((await stock()).attachments).toHaveLength(0);
  await page.screenshot({
    path: "docs/screenshots/09-camera-review-test.png",
    fullPage: true,
  });
  await dialog().getByRole("button", { name: "重拍", exact: true }).click();
  await expect(
    dialog().getByRole("button", { name: "拍照", exact: true }),
  ).toBeEnabled();
  await expect(select).toHaveValue(devices[1].id);
  await expect(dialog().getByAltText("拍摄照片预览")).toHaveCount(0);
  await dialog().getByRole("button", { name: "拍照", exact: true }).click();
  await dialog().getByRole("button", { name: "上传", exact: true }).click();
  await expect(dialog()).toHaveCount(0);
  await expect(page.locator(".image-thumb")).toHaveCount(1);
  await stopped();
  expect((await stock()).attachments).toHaveLength(0);
  await page
    .locator(".modal")
    .getByRole("button", { name: "保存入库", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
  const saved = await stock();
  expect(saved.components).toHaveLength(1);
  expect(saved.attachments).toHaveLength(1);
  expect(saved.attachments[0].filename.endsWith(".jpg")).toBe(true);
  expect(saved.attachments[0].size).toBeGreaterThan(1000);
  await app.close();
  await launch();
  await quick();
  await openCamera();
  await expect(
    dialog().getByRole("combobox", { name: "选择摄像头" }),
  ).toHaveValue(devices[1].id);
  await dialog().getByRole("button", { name: "退出", exact: true }).click();
  await stopped();
  await expect(page.locator(".modal")).toHaveCount(1);
  expect(
    await page.evaluate(() =>
      window.cameraTest.calls.every((c) => c.audio === false),
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("权限拒绝、无摄像头和设备占用均可退出或重试，断线会停止采集", async () => {
  await quick();
  for (const [name, message] of [
    ["NotAllowedError", /Windows 设置/],
    ["NotFoundError", /没有找到/],
    ["NotReadableError", /独占/],
  ]) {
    await page.evaluate((name) => {
      window.cameraTest.errorName = name;
    }, name);
    await page.getByRole("button", { name: "摄像头拍照", exact: true }).click();
    await expect(dialog().getByRole("alert")).toContainText(message);
    await expect(
      dialog().getByRole("button", { name: "拍照", exact: true }),
    ).toBeDisabled();
    await page.evaluate(() => {
      window.cameraTest.errorName = "";
    });
    await dialog().getByRole("button", { name: "重试", exact: true }).click();
    await expect(
      dialog().getByRole("button", { name: "拍照", exact: true }),
    ).toBeEnabled();
    await dialog().getByRole("button", { name: "退出", exact: true }).click();
    await stopped();
  }
  await openCamera();
  await page.evaluate(() => {
    const s = window.cameraTest.streams.at(-1);
    s.getVideoTracks()[0].dispatchEvent(new Event("ended"));
  });
  await expect(dialog().getByRole("alert")).toContainText("摄像头已断开");
  await stopped();
  await dialog().getByRole("button", { name: "退出", exact: true }).click();
  await expect(page.locator(".modal")).toHaveCount(1);
  await expect(page.locator(".image-thumb")).toHaveCount(0);
  expect((await stock()).attachments).toHaveLength(0);
});
test("退出、关闭和 Escape 都不误保存，不关闭下层表单，也不泄漏迟到的摄像头", async () => {
  await quick();
  await openCamera();
  await dialog().getByRole("button", { name: "拍照", exact: true }).click();
  await dialog().getByRole("button", { name: "退出", exact: true }).click();
  await expect(page.locator(".image-thumb")).toHaveCount(0);
  await stopped();
  await openCamera();
  await dialog().getByRole("button", { name: "关闭弹窗", exact: true }).click();
  await stopped();
  await expect(page.locator(".modal")).toHaveCount(1);
  await openCamera();
  await dialog().getByRole("button", { name: "拍照", exact: true }).focus();
  await page.keyboard.press("Escape");
  await stopped();
  await expect(page.locator(".modal")).toHaveCount(1);
  await expect(page.locator(".modal").getByLabel(/^芯片 ID/)).toHaveValue(
    "TEST-CAMERA-ONLY",
  );
  await page.evaluate(() => {
    window.cameraTest.delay = true;
  });
  await page.getByRole("button", { name: "摄像头拍照", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => !!window.cameraTest.release))
    .toBe(true);
  await dialog().getByRole("button", { name: "退出", exact: true }).click();
  await page.evaluate(() => {
    window.cameraTest.delay = false;
    window.cameraTest.release();
  });
  await stopped();
  await expect(dialog()).toHaveCount(0);
  expect((await stock()).components).toHaveLength(0);
});
test("默认设备缺席时回退但保留原偏好，改选后更新默认，快速切换不会串画面", async () => {
  await page.evaluate(() =>
    window.ohmstow.invoke("saveCameraPreference", {
      deviceId: "TEST-UNPLUGGED",
      label: "TEST-MISSING-CAMERA",
    }),
  );
  await app.close();
  await launch();
  await quick();
  await openCamera();
  await expect(dialog()).toContainText("原来的默认摄像头未连接");
  expect((await stock()).settings.cameraDeviceId).toBe("TEST-UNPLUGGED");
  const select = dialog().getByRole("combobox", { name: "选择摄像头" });
  const ids = await select
    .locator("option")
    .evaluateAll((nodes) => nodes.map((n) => n.value).filter(Boolean));
  await select.selectOption(ids[1]);
  await expect(
    dialog().getByRole("button", { name: "拍照", exact: true }),
  ).toBeEnabled();
  await expect
    .poll(async () => (await stock()).settings.cameraDeviceId)
    .toBe(ids[1]);
  await select.evaluate((element, ids) => {
    for (const id of [ids[0], ids[1], ids[0]]) {
      element.value = id;
      element.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, ids);
  await expect(
    dialog().getByRole("button", { name: "拍照", exact: true }),
  ).toBeEnabled();
  await expect(select).toHaveValue(ids[0]);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.cameraTest.streams.filter((s) =>
            s.getTracks().some((t) => t.readyState === "live"),
          ).length,
      ),
    )
    .toBe(1);
  await dialog().getByRole("button", { name: "退出", exact: true }).click();
  await stopped();
});
async function captureAndUpload() {
  await openCamera();
  await dialog().getByRole("button", { name: "拍照", exact: true }).click();
  await dialog().getByRole("button", { name: "上传", exact: true }).click();
  await expect(dialog()).toHaveCount(0);
  await stopped();
}
test("来源板卡、项目、检测记录与元件详情都可拍照，关联各自档案", async () => {
  for (const [nav, create, name, type] of [
    ["来源板卡", "新建来源", "TEST-SOURCE-CAMERA", "source"],
    ["我的项目", "新建项目", "TEST-PROJECT-CAMERA", "project"],
  ]) {
    await page
      .locator("nav")
      .getByRole("button", { name: nav, exact: true })
      .click();
    await page
      .getByRole("button", { name: create, exact: true })
      .first()
      .click();
    await page.locator(".modal").getByLabel(/^名称/).fill(name);
    await captureAndUpload();
    await page
      .locator(".modal")
      .getByRole("button", { name: "保存档案", exact: true })
      .click();
    await expect(page.locator(".modal")).toHaveCount(0);
    expect(
      (await stock()).attachments.filter((a) => a.ownerType === type),
    ).toHaveLength(1);
    await page.locator(".entity-card").first().click();
    await captureAndUpload();
    await page
      .locator(".modal")
      .getByRole("button", { name: "保存照片", exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await stock()).attachments.filter((a) => a.ownerType === type)
            .length,
      )
      .toBe(2);
    await page
      .locator(".modal")
      .getByRole("button", { name: "关闭弹窗", exact: true })
      .click();
  }
  await quick();
  await page
    .locator(".modal")
    .getByRole("button", { name: "保存入库", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
  await page
    .locator("nav")
    .getByRole("button", { name: "全部元件", exact: true })
    .click();
  await page
    .locator(".table-component")
    .filter({ hasText: "TEST-CAMERA-ONLY" })
    .click();
  await page
    .locator(".detail-tabs")
    .getByRole("button", { name: /照片/ })
    .click();
  await captureAndUpload();
  await page.getByRole("button", { name: "保存照片", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await stock()).attachments.filter((a) => a.ownerType === "component")
          .length,
    )
    .toBe(1);
  await page
    .locator(".detail-tabs")
    .getByRole("button", { name: /检测历史/ })
    .click();
  await page.getByRole("button", { name: "记录检测", exact: true }).click();
  await page
    .locator(".modal")
    .getByLabel("测量结果 / 观察记录", { exact: true })
    .fill("TEST-CAMERA-OBSERVATION");
  await captureAndUpload();
  await page
    .locator(".modal")
    .getByRole("button", { name: "保存检测记录", exact: true })
    .click();
  await expect(page.locator(".modal")).toHaveCount(0);
  const saved = await stock();
  expect(saved.tests).toHaveLength(1);
  const proof = saved.attachments.filter((a) => a.ownerType === "test");
  expect(proof).toHaveLength(1);
  expect(proof[0].ownerId).toBe(saved.tests[0].id);
  expect(saved.attachments).toHaveLength(6);
  await stopped();
});
test("摄像头窄屏可操作且主进程拒绝麦克风权限", async () => {
  const denied = await page.evaluate(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      stream.getTracks().forEach((t) => t.stop());
      return false;
    } catch (e) {
      return e.name === "NotAllowedError" || e.name === "PermissionDeniedError";
    }
  });
  expect(denied).toBe(true);
  await page.setViewportSize({ width: 600, height: 760 });
  await quick();
  await openCamera();
  const bounds = await dialog().boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(601);
  await dialog().getByRole("button", { name: "拍照", exact: true }).click();
  await expect(
    dialog().getByRole("button", { name: "上传", exact: true }),
  ).toBeInViewport();
  await expect(
    dialog().getByRole("button", { name: "重拍", exact: true }),
  ).toBeInViewport();
  await dialog().getByRole("button", { name: "退出", exact: true }).click();
  await stopped();
});
