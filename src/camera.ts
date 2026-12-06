import { t } from "./i18n";
export class CameraSession {
  private stream: MediaStream | null = null;
  private generation = 0;
  private pending: Promise<void> = Promise.resolve();

  constructor(private readonly devices: Pick<MediaDevices, "getUserMedia">) {}

  get active() {
    return this.stream;
  }

  open(deviceId = ""): Promise<MediaStream | null> {
    const generation = ++this.generation;
    this.release();
    const operation = this.pending.then(async () => {
      if (generation !== this.generation) return null;
      const stream = await this.devices.getUserMedia({
        audio: false,
        video: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return null;
      }
      this.stream = stream;
      return stream;
    });
    this.pending = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }

  stop() {
    ++this.generation;
    this.release();
  }

  private release() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}

export function cameraErrorMessage(error: unknown): string {
  const name =
    error && typeof error === "object" && "name" in error
      ? String(error.name)
      : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return t(
        "无法访问摄像头。请到 Windows 设置 → 隐私和安全性 → 摄像头，允许桌面应用访问，然后重试。",
      );
    case "NotFoundError":
    case "DevicesNotFoundError":
      return t("没有找到可用摄像头。请连接 USB 摄像头或检查设备，再点击重试。");
    case "NotReadableError":
    case "TrackStartError":
      return t(
        "摄像头暂时无法打开，可能正被其他软件独占。请关闭其他拍摄软件、检查连接后重试。",
      );
    case "OverconstrainedError":
      return t(
        "所选摄像头不可用，可能已拔出或设备编号已变化。请选择其他摄像头，或重新连接后重试。",
      );
    case "AbortError":
      return t("摄像头启动被中断，请检查连接后重试。");
    default:
      return t(
        "摄像头启动失败，请检查设备连接和系统权限后重试。也可以退出，使用本地图片。",
      );
  }
}
