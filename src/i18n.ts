import english from "../electron/locales/en-US.json";

export type Language = "zh-CN" | "en-US";

/** Preload obtains this synchronously from the trusted main frame before imports. */
export function getLanguage(): Language {
  return window.ohmstow?.locale === "zh-CN" ? "zh-CN" : "en-US";
}

/** Only call on authored UI messages, never on inventory fields or parameter values. */
export function t(message: string, ...values: unknown[]): string {
  const key = message.trim().replace(/\s+/g, " ");
  const template =
    getLanguage() === "en-US"
      ? (english as Record<string, string>)[key] || key
      : key;
  return template.replace(/\{(\d+)\}/g, (placeholder, index: string) =>
    Number(index) < values.length ? String(values[Number(index)]) : placeholder,
  );
}

/** Known, canonical enums only. User-defined units are returned untouched. */
export function entityStatusLabel(status: string): string {
  return [
    "待拆解",
    "拆解中",
    "已完成",
    "暂存",
    "计划中",
    "进行中",
    "暂停",
  ].includes(status)
    ? t(status)
    : status;
}

export function unitLabel(unit: string): string {
  return ["个", "只", "颗", "片", "组", "套", "米", "条", "块", "对"].includes(
    unit,
  )
    ? t(unit)
    : unit;
}
