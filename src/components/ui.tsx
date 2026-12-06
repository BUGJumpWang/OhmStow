import { getLanguage, t } from "../i18n";
import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { ReactElement } from "react";
import type { ReactNode, ButtonHTMLAttributes } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ImagePlus,
  Camera,
  Plus,
  Search,
  X,
  LoaderCircle,
  MapPin,
  Cpu,
  Package,
  Layers3,
} from "lucide-react";
import type { Component, StagedImage, Status } from "../types";
import { useApp } from "../context";
import { imageUrl, statusLabels } from "../lib";
import CameraCapture from "./CameraCapture";
export function Button({
  children,
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  children: ReactNode;
}) {
  return (
    <button className={`button ${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}
export function Badge({ status }: { status: Status }) {
  return (
    <span className={`status-badge ${status}`}>
      <i />
      {statusLabels[status]}
    </span>
  );
}
export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const controlId = useId();
  const labelId = controlId + "-label";
  let labeled = false;
  const control = Children.toArray(children).map((child) => {
    if (
      !labeled &&
      isValidElement(child) &&
      typeof child.type === "string" &&
      ["input", "textarea", "select"].includes(child.type)
    ) {
      labeled = true;
      return cloneElement(
        child as ReactElement<{ id?: string; "aria-labelledby"?: string }>,
        { id: controlId, "aria-labelledby": labelId },
      );
    }
    return child;
  });
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={controlId}>
        <span id={labelId}>{label}</span>
        {hint && <small>{hint}</small>}
      </label>
      {control}
    </div>
  );
}
export function Empty({
  icon: Icon = Package,
  title,
  description,
  action,
  compact = false,
}: {
  icon?: typeof Package;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty ${compact ? "compact" : ""}`}>
      <div className="empty-icon">
        <Icon size={28} />
        <span className="empty-spark s1" />
        <span className="empty-spark s2" />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export { Modal } from "./Modal";
export function PackagePicker({
  value,
  onChange,
  options,
  placeholder = t("搜索或选择封装"),
}: {
  value: string;
  onChange: (s: string) => void;
  options: string[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const fn = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [open]);
  const filtered = options
    .filter((p) => p.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.localeCompare(b, getLanguage(), { numeric: true }));
  return (
    <div className="combobox" ref={ref}>
      <button
        type="button"
        className="select-trigger"
        onClick={() => {
          setOpen(!open);
          setQuery("");
        }}
        aria-expanded={open}
        aria-label={placeholder}
      >
        <span>{value || placeholder}</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="select-menu">
          <div className="select-search">
            <Search size={16} />
            <input
              autoFocus
              placeholder={t("输入封装名称…")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setOpen(false);
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered[0] || query.trim()) {
                    onChange(filtered[0] || query.trim());
                    setOpen(false);
                  }
                }
              }}
            />
          </div>
          <div className="select-options">
            {filtered.map((p) => (
              <button
                type="button"
                key={p}
                onClick={() => {
                  onChange(p);
                  setOpen(false);
                }}
              >
                {p}
                {p === value && <Check size={15} />}
              </button>
            ))}
            {query.trim() &&
              !options.some(
                (p) => p.toLowerCase() === query.trim().toLowerCase(),
              ) && (
                <button
                  type="button"
                  className="create-option"
                  onClick={() => {
                    onChange(query.trim());
                    setOpen(false);
                  }}
                >
                  <Plus size={15} />
                  {t("使用新封装“{0}”", query.trim())}
                </button>
              )}
            {!filtered.length && !query && (
              <div className="muted pad">{t("暂无封装")}</div>
            )}
          </div>
          <div className="select-foot">
            {t("{0} 种封装 · 支持自定义", options.length)}
          </div>
        </div>
      )}
    </div>
  );
}
export function ImageUpload({
  images,
  onChange,
}: {
  images: StagedImage[];
  onChange: (images: StagedImage[]) => void;
}) {
  const { notify } = useApp();
  const [cameraOpen, setCameraOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function select(files: FileList | null) {
    if (!files) return;
    try {
      const next: StagedImage[] = [];
      for (const f of Array.from(files)) {
        if (
          !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
            f.type,
          )
        )
          throw new Error(t("请选择 PNG、JPEG、WebP 或 GIF 图片"));
        if (f.size > 15 * 1024 * 1024)
          throw new Error(t("单张图片不能超过 15 MB"));
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error(t("图片读取失败")));
          reader.readAsDataURL(f);
        });
        next.push({ name: f.name, data });
      }
      onChange([...images, ...next]);
    } catch (e) {
      notify((e as Error).message, true);
    }
    if (input.current) input.current.value = "";
  }
  return (
    <div className="image-upload">
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        onChange={(e) => void select(e.target.files)}
      />
      {images.map((im, i) => (
        <div className="image-thumb" key={i}>
          <img src={im.data} alt={im.name} />
          <button
            type="button"
            aria-label={t("移除 {0}", im.name)}
            onClick={() => onChange(images.filter((_, idx) => idx !== i))}
          >
            <X size={12} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="image-upload-button"
        onClick={() => input.current?.click()}
      >
        <ImagePlus size={22} />
        <span>{t("添加照片")}</span>
        <small>{t("每张 ≤ 15 MB")}</small>
      </button>
      <button
        type="button"
        className="image-upload-button camera-upload-button"
        aria-label={t("摄像头拍照")}
        onClick={() => setCameraOpen(true)}
      >
        <Camera size={22} />
        <span>{t("摄像头拍照")}</span>
        <small>{t("拍摄 · 确认后添加")}</small>
      </button>
      {cameraOpen && (
        <CameraCapture
          onClose={() => setCameraOpen(false)}
          onConfirm={(photo) => {
            onChange([...images, photo]);
            setCameraOpen(false);
          }}
        />
      )}
    </div>
  );
}
export function ComponentAvatar({
  component,
  large = false,
}: {
  component: Component;
  large?: boolean;
}) {
  const { data } = useApp();
  const attachment = data.attachments.find(
    (a) => a.ownerType === "component" && a.ownerId === component.id,
  );
  return (
    <div
      className={`component-avatar ${large ? "large" : ""} category-${data.categories.findIndex((x) => x.name === component.category) % 5}`}
    >
      {attachment ? (
        <img src={imageUrl(attachment.filename)} alt={component.name} />
      ) : component.category.includes("电容") ? (
        <Layers3 />
      ) : (
        <Cpu />
      )}
    </div>
  );
}
export function LocationLabel({ children }: { children: ReactNode }) {
  return (
    <span className="location-label">
      <MapPin size={13} />
      {children || t("未分配位置")}
    </span>
  );
}
export function Spinner() {
  return <LoaderCircle size={17} className="spin" />;
}
export function SectionLink({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="text-link" onClick={onClick}>
      {children}
      <ArrowUpRight size={14} />
    </button>
  );
}
