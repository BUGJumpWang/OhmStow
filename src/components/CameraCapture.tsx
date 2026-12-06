import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Check,
  ChevronDown,
  CircleAlert,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  Video,
  X,
} from "lucide-react";
import { CameraSession, cameraErrorMessage } from "../camera";
import { useApp } from "../context";
import type { StagedImage } from "../types";
import { Modal } from "./Modal";
import "../camera.css";

export default function CameraCapture({
  onConfirm,
  onClose,
}: {
  onConfirm: (photo: StagedImage) => void;
  onClose: () => void;
}) {
  const { data, mutate } = useApp();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [connecting, setConnecting] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preferenceError, setPreferenceError] = useState("");
  const [photo, setPhoto] = useState<StagedImage | null>(null);
  const [resolution, setResolution] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const controller = useRef<CameraSession | null>(null);
  const mounted = useRef(false);
  const request = useRef(0);
  const selectedRef = useRef("");
  const initialPreference = useRef({
    deviceId: data.settings.cameraDeviceId || "",
    label: data.settings.cameraLabel || "",
  });

  function detachVideo() {
    if (video.current) {
      video.current.pause();
      video.current.srcObject = null;
    }
  }

  async function remember(deviceId: string, label: string, token: number) {
    if (!deviceId || !mounted.current || request.current !== token) return;
    try {
      await mutate("saveCameraPreference", { deviceId, label });
      if (mounted.current && request.current === token) setPreferenceError("");
    } catch {
      if (mounted.current && request.current === token)
        setPreferenceError(
          t(
            "摄像头可以使用，但默认设备保存失败。请检查本地磁盘空间，下次可能需要重新选择。",
          ),
        );
    }
  }

  async function start(deviceId = "", saveAsDefault = false, initial = false) {
    const session = controller.current;
    if (!session || !mounted.current) return;
    const token = ++request.current;
    selectedRef.current = deviceId;
    setSelectedId(deviceId);
    setPhoto(null);
    setError("");
    setNotice("");
    setReady(false);
    setConnecting(true);
    detachVideo();
    const current = () =>
      mounted.current &&
      request.current === token &&
      controller.current === session;
    try {
      let stream: MediaStream | null;
      let fallback = false;
      try {
        stream = await session.open(deviceId);
      } catch (e) {
        if (!current()) return;
        const name =
          e && typeof e === "object" && "name" in e ? String(e.name) : "";
        if (
          !initial ||
          !deviceId ||
          ![
            "NotFoundError",
            "OverconstrainedError",
            "DevicesNotFoundError",
          ].includes(name)
        )
          throw e;
        fallback = true;
        stream = await session.open();
      }
      if (!current() || !stream) return;
      const listed = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === "videoinput",
      );
      if (!current()) return;
      if (fallback && initialPreference.current.label) {
        const matching = listed.find(
          (d) => d.label === initialPreference.current.label,
        );
        if (
          matching &&
          matching.deviceId !==
            stream.getVideoTracks()[0]?.getSettings().deviceId
        ) {
          stream = await session.open(matching.deviceId);
          if (!current() || !stream) return;
          fallback = false;
          saveAsDefault = true;
        }
      }
      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error("No video track");
      const actualId =
        track.getSettings().deviceId || deviceId || listed[0]?.deviceId || "";
      setDevices(listed);
      selectedRef.current = actualId;
      setSelectedId(actualId);
      if (fallback)
        setNotice(
          t(
            "原来的默认摄像头未连接，已临时打开可用设备。手动选择摄像头后，才会更新默认设备。",
          ),
        );
      track.addEventListener(
        "ended",
        () => {
          if (!current() || session.active !== stream) return;
          session.stop();
          detachVideo();
          setReady(false);
          setConnecting(false);
          setError(
            t("摄像头已断开或停止工作。请重新连接设备，选择摄像头后重试。"),
          );
        },
        { once: true },
      );
      const element = video.current;
      if (!element) {
        session.stop();
        return;
      }
      element.srcObject = stream;
      await element.play();
      if (!current() || session.active !== stream) return;
      if (element.readyState >= 2 && element.videoWidth > 0) {
        setResolution(element.videoWidth + " × " + element.videoHeight);
        setReady(true);
        setConnecting(false);
      }
      if (
        !fallback &&
        (saveAsDefault || (initial && !initialPreference.current.deviceId))
      ) {
        void remember(
          actualId,
          listed.find((d) => d.deviceId === actualId)?.label || track.label,
          token,
        );
      }
    } catch (e) {
      if (!current()) return;
      session.stop();
      detachVideo();
      setReady(false);
      setConnecting(false);
      setError(cameraErrorMessage(e));
    }
  }

  useEffect(() => {
    mounted.current = true;
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia || !media.enumerateDevices) {
      setConnecting(false);
      setError(
        t("当前环境不支持摄像头，请通过元件库桌面程序打开，或使用本地图片。"),
      );
      return () => {
        mounted.current = false;
      };
    }
    const session = new CameraSession(media);
    controller.current = session;
    let disposed = false;
    async function initial() {
      let listed: MediaDeviceInfo[] = [];
      try {
        listed = (await media.enumerateDevices()).filter(
          (d) => d.kind === "videoinput",
        );
      } catch {
        listed = [];
      }
      if (disposed) return;
      setDevices(listed);
      const preferred = initialPreference.current;
      const candidate =
        listed.find((d) => d.deviceId === preferred.deviceId) ||
        listed.find((d) => preferred.label && d.label === preferred.label);
      void start(
        candidate?.deviceId || preferred.deviceId,
        !!candidate && candidate.deviceId !== preferred.deviceId,
        true,
      );
    }
    async function changed() {
      try {
        const listed = (await media.enumerateDevices()).filter(
          (d) => d.kind === "videoinput",
        );
        if (!disposed) setDevices(listed);
      } catch {
        return;
      }
    }
    media.addEventListener("devicechange", changed);
    void initial();
    return () => {
      disposed = true;
      mounted.current = false;
      ++request.current;
      session.stop();
      if (controller.current === session) controller.current = null;
      detachVideo();
      media.removeEventListener("devicechange", changed);
    };
  }, []);

  function videoReady() {
    const element = video.current;
    if (
      !mounted.current ||
      !element ||
      !controller.current?.active ||
      element.srcObject !== controller.current.active ||
      !element.videoWidth ||
      element.readyState < 2
    )
      return;
    setResolution(element.videoWidth + " × " + element.videoHeight);
    setReady(true);
    setConnecting(false);
  }

  function capture() {
    const element = video.current;
    if (
      !element ||
      !ready ||
      !element.videoWidth ||
      element.readyState < 2 ||
      !controller.current?.active
    )
      return;
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(
        1,
        4096 / Math.max(element.videoWidth, element.videoHeight),
      );
      canvas.width = Math.max(1, Math.round(element.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(element.videoHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error(t("无法创建照片画布，请退出后重试。"));
      context.drawImage(element, 0, 0, canvas.width, canvas.height);
      const content = canvas.toDataURL("image/jpeg", 0.94);
      if (
        !content.startsWith("data:image/jpeg;base64,") ||
        content.length > 20 * 1024 * 1024
      )
        throw new Error(t("照片生成失败或超过 15 MB，请调整摄像头后重拍。"));
      setPhoto({
        name:
          t("拍照-") + new Date().toISOString().replace(/[:.]/g, "-") + ".jpg",
        data: content,
      });
      setResolution(canvas.width + " × " + canvas.height);
      setReady(false);
      setConnecting(false);
      ++request.current;
      controller.current.stop();
      detachVideo();
    } catch (e) {
      ++request.current;
      controller.current?.stop();
      detachVideo();
      setReady(false);
      setConnecting(false);
      setError(e instanceof Error ? e.message : t("拍照失败，请重试。"));
    }
  }

  function close() {
    ++request.current;
    controller.current?.stop();
    detachVideo();
    onClose();
  }

  return createPortal(
    <Modal
      title={t("摄像头拍照")}
      subtitle={t("对准元件或外观细节，拍摄后先预览，满意了再上传。")}
      onClose={close}
      wide
      className="camera-dialog"
    >
      <div className="modal-body camera-body">
        <div className="camera-device-row">
          <div className="camera-device-icon">
            <Video size={20} />
          </div>
          <label className="camera-device-field">
            <span>{t("选择摄像头")}</span>
            <div className="camera-select-wrap">
              <select
                aria-label={t("选择摄像头")}
                value={selectedId}
                disabled={!!photo || !controller.current}
                onChange={(e) => void start(e.target.value, true)}
              >
                {!selectedId && (
                  <option value="">
                    {devices.length
                      ? t("系统默认摄像头")
                      : connecting
                        ? t("正在检测摄像头…")
                        : t("未检测到摄像头")}
                  </option>
                )}
                {selectedId &&
                  !devices.some((d) => d.deviceId === selectedId) && (
                    <option value={selectedId}>
                      {t("上次选择的摄像头（未连接）")}
                    </option>
                  )}
                {devices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || t("摄像头 ") + (i + 1)}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </div>
          </label>
          <span className="camera-default-indicator">
            {selectedId && selectedId === data.settings.cameraDeviceId ? (
              <>
                <Check size={14} />
                {t("已设为默认")}
              </>
            ) : (
              <>
                <ShieldCheck size={14} />
                {t("仅本地拍摄")}
              </>
            )}
          </span>
        </div>
        <p className="camera-device-hint">
          {photo
            ? t("照片已定格，重拍后可切换摄像头。")
            : t("成功切换后自动记为默认，下次拍照优先使用。")}
        </p>
        <div
          className={"camera-stage" + (photo ? " review" : "")}
          aria-busy={connecting}
        >
          <video
            ref={video}
            autoPlay
            muted
            playsInline
            onLoadedData={videoReady}
            onCanPlay={videoReady}
            aria-label={t("摄像头实时画面")}
            hidden={!!photo || !!error}
          />
          {photo && <img src={photo.data} alt={t("拍摄照片预览")} />}
          {!photo && (connecting || !!error) && (
            <div
              className="camera-stage-overlay"
              role={error ? "alert" : "status"}
            >
              {error ? (
                <>
                  <CircleAlert size={36} />
                  <h3>{t("暂时无法显示摄像头")}</h3>
                  <p>{error}</p>
                </>
              ) : (
                <>
                  <LoaderCircle size={32} className="spin" />
                  <h3>{t("正在连接摄像头…")}</h3>
                  <p>{t("首次使用可能需要允许系统摄像头权限")}</p>
                </>
              )}
            </div>
          )}
          {(photo || ready) && !error && (
            <>
              <span
                className={"camera-stage-status" + (photo ? " frozen" : "")}
              >
                <i />
                {photo ? t("照片预览 · 摄像头已暂停") : t("实时画面")}
              </span>
              <span className="camera-resolution">{resolution}</span>
              {!photo && (
                <div className="camera-frame-guide" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              )}
            </>
          )}
        </div>
        {photo && (
          <div className="camera-review-message" role="status">
            <Check size={17} />
            <span>
              {t("照片已定格。检查丝印和细节是否清晰，满意后点击“上传”。")}
            </span>
          </div>
        )}
        {notice && (
          <p className="camera-notice" role="status">
            {notice}
          </p>
        )}
        {preferenceError && (
          <p className="camera-notice" role="status">
            {preferenceError}
          </p>
        )}
        <div className="camera-privacy">
          <ShieldCheck size={13} />
          <span>
            {t(
              "不录音、不联网。上传仅添加到当前表单，保存档案后才写入本地附件。",
            )}
          </span>
        </div>
      </div>
      <div className="modal-footer camera-footer">
        <button type="button" className="button secondary" onClick={close}>
          <X size={15} />
          {t("退出")}{" "}
        </button>
        <div className="camera-footer-actions">
          {photo ? (
            <>
              <button
                type="button"
                className="button secondary"
                onClick={() => void start(selectedRef.current)}
              >
                <RotateCcw size={16} />
                {t("重拍")}{" "}
              </button>
              <button
                type="button"
                className="button primary"
                onClick={() => {
                  if (photo) {
                    controller.current?.stop();
                    onConfirm(photo);
                  }
                }}
              >
                <Upload size={16} />
                {t("上传")}{" "}
              </button>
            </>
          ) : (
            <>
              {error && (
                <button
                  type="button"
                  className="button secondary"
                  disabled={!controller.current}
                  onClick={() => void start(selectedRef.current, false, true)}
                >
                  <RefreshCw size={16} />
                  {t("重试")}{" "}
                </button>
              )}
              <button
                type="button"
                className="button primary camera-shutter"
                disabled={!ready || connecting || !!error}
                onClick={capture}
              >
                <Camera size={18} />
                {t("拍照")}{" "}
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>,
    document.body,
  );
}
