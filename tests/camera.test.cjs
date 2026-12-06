const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadRendererModule } = require("../scripts/load-renderer-test.cjs");
const { Store } = require("../electron/store.cjs");
const {
  isAppPage,
  allowCameraCheck,
  allowCameraRequest,
} = require("../electron/permissions.cjs");
const library = loadRendererModule(path.join(__dirname, "../src/camera.ts"));
const { CameraSession, cameraErrorMessage } = library;
function stream() {
  const track = {
    stopped: false,
    stop() {
      this.stopped = true;
    },
  };
  return { track, getTracks: () => [track] };
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
async function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-camera-unit-"));
  const s = await Store.open(dir);
  t.after(() => {
    s.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return s;
}

test("摄像头只采集视频，按准确设备编号打开；切换、停止均释放轨道", async () => {
  const calls = [];
  const first = stream(),
    second = stream();
  const session = new CameraSession({
    getUserMedia: async (c) => {
      calls.push(c);
      return calls.length === 1 ? first : second;
    },
  });
  assert.equal(await session.open("camera-A"), first);
  assert.equal(calls[0].audio, false);
  assert.deepEqual(calls[0].video.deviceId, { exact: "camera-A" });
  const opening = session.open("camera-B");
  assert.equal(first.track.stopped, true);
  assert.equal(await opening, second);
  session.stop();
  assert.equal(second.track.stopped, true);
  assert.equal(session.active, null);
  session.stop();
});
test("快速切换不会让过期摄像头覆盖新选择，异步打开串行执行", async () => {
  const pending = deferred();
  const first = stream(),
    last = stream();
  const calls = [];
  const session = new CameraSession({
    getUserMedia: async (c) => {
      calls.push(c);
      return calls.length === 1 ? pending.promise : last;
    },
  });
  const a = session.open("A");
  await Promise.resolve();
  const b = session.open("B");
  const c = session.open("C");
  assert.equal(calls.length, 1);
  pending.resolve(first);
  assert.equal(await a, null);
  assert.equal(first.track.stopped, true);
  assert.equal(await b, null);
  assert.equal(await c, last);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1].video.deviceId, { exact: "C" });
  session.stop();
});
test("等待设备或系统权限期间退出，迟到的摄像头也会关闭", async () => {
  const pending = deferred();
  const image = stream();
  const session = new CameraSession({ getUserMedia: () => pending.promise });
  const opening = session.open();
  await Promise.resolve();
  session.stop();
  pending.resolve(image);
  assert.equal(await opening, null);
  assert.equal(image.track.stopped, true);
  assert.equal(session.active, null);
});
test("摄像头错误后可重试，不会破坏请求队列", async () => {
  let calls = 0;
  const image = stream();
  const session = new CameraSession({
    getUserMedia: async () => {
      if (++calls === 1) throw new Error("test only");
      return image;
    },
  });
  await assert.rejects(session.open());
  assert.equal(await session.open(), image);
  session.stop();
});
test("摄像头权限、占用、断开和设备缺失错误有明确中文提示", () => {
  assert.match(cameraErrorMessage({ name: "NotAllowedError" }), /Windows 设置/);
  assert.match(cameraErrorMessage({ name: "NotReadableError" }), /独占/);
  assert.match(cameraErrorMessage({ name: "NotFoundError" }), /连接/);
  assert.match(
    cameraErrorMessage({ name: "OverconstrainedError" }),
    /重新连接/,
  );
  assert.match(cameraErrorMessage({ name: "AbortError" }), /中断/);
  assert.match(cameraErrorMessage(null), /本地图片/);
});
test("桌面权限仅放行主页面的视频，不放行麦克风、屏幕或子框架", () => {
  assert.equal(
    allowCameraCheck("media", { isMainFrame: true, mediaType: "video" }),
    true,
  );
  for (const type of ["audio", "unknown", undefined])
    assert.equal(
      allowCameraCheck("media", { isMainFrame: true, mediaType: type }),
      false,
    );
  assert.equal(
    allowCameraRequest("media", { isMainFrame: true, mediaTypes: ["video"] }),
    true,
  );
  for (const mediaTypes of [[], ["audio"], ["video", "audio"], undefined])
    assert.equal(
      allowCameraRequest("media", { isMainFrame: true, mediaTypes }),
      false,
    );
  assert.equal(
    allowCameraRequest("media", { isMainFrame: false, mediaTypes: ["video"] }),
    false,
  );
  assert.equal(
    allowCameraRequest("display-capture", {
      isMainFrame: true,
      mediaTypes: ["video"],
    }),
    false,
  );
  const expected = "file:///D:/app/dist/index.html";
  assert.equal(isAppPage(expected + "#inventory", expected), true);
  assert.equal(isAppPage(expected + ".evil", expected), false);
  assert.equal(isAppPage("https://example.com/", expected), false);
  assert.equal(isAppPage(undefined, expected), false);
  const shortPath =
    "file:///C:/Users/TEST~1/AppData/Local/Temp/app/dist/index.html";
  const encodedShortPath = shortPath.replace("TEST~1", "TEST%7E1");
  assert.equal(isAppPage(shortPath, encodedShortPath), true);
  assert.equal(isAppPage(encodedShortPath, shortPath), true);
  assert.equal(
    isAppPage(shortPath.replace("Temp/app", "Temp%2Fapp"), encodedShortPath),
    false,
  );
});
test("默认摄像头记在 SQLite，修改工作台设置不覆盖摄像头偏好", async (t) => {
  const s = await fixture(t);
  s.saveCameraPreference({ deviceId: "TEST-DEVICE", label: "TEST-CAMERA" });
  s.saveSettings({ name: "TEST-WORKSPACE", lowStock: 8 });
  assert.deepEqual(s.snapshot().settings, {
    name: "TEST-WORKSPACE",
    language: "zh-CN",
    lowStock: 8,
    cameraDeviceId: "TEST-DEVICE",
    cameraLabel: "TEST-CAMERA",
  });
  const reopened = await Store.open(s.dir);
  assert.equal(reopened.snapshot().settings.cameraDeviceId, "TEST-DEVICE");
  reopened.close();
  assert.throws(() => s.saveCameraPreference({ deviceId: "", label: "TEST" }));
  assert.throws(() => s.saveCameraPreference({ deviceId: "TEST", label: 99 }));
});
test("新备份包含摄像头偏好，旧版无摄像头设置的备份仍能恢复", async (t) => {
  const s = await fixture(t);
  const old = await s.backupBuffer();
  s.saveCameraPreference({ deviceId: "TEST-DEVICE", label: "TEST-CAMERA" });
  const modern = await s.backupBuffer();
  const other = await fixture(t);
  other.restore(await other.previewRestore(modern));
  assert.equal(other.snapshot().settings.cameraDeviceId, "TEST-DEVICE");
  other.restore(await other.previewRestore(old));
  assert.equal(other.snapshot().settings.cameraDeviceId, undefined);
  const invalid = other.snapshot();
  invalid.settings.cameraDeviceId = {};
  assert.throws(() => other.validateRestore(invalid), /摄像头偏好/);
});
