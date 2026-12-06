import { getLanguage, t } from "./i18n";
import type { Snapshot, Status, Component, Filter } from "./types";
export const statusLabels: Record<Status, string> = {
  unknown: t("待识别"),
  untested: t("待测试"),
  available: t("可用"),
  retest: t("需复测"),
  suspect: t("疑似损坏"),
  damaged: t("已损坏"),
  depleted: t("已用完"),
};
export const conclusionLabels = {
  pass: t("通过"),
  fail: t("未通过"),
  suspect: t("存疑 / 待复查"),
  unknown: t("无法判断"),
};
export const movementLabels: Record<string, string> = {
  initial: t("首次入库"),
  in: t("补充入库"),
  out: t("库存取出"),
  use: t("项目领用"),
  return: t("项目退回"),
  edit: t("编辑档案"),
  test: t("检测记录"),
  location: t("位置变更"),
  status: t("状态变更"),
  archive: t("归档"),
  restore: t("恢复归档"),
  trash: t("移入回收站"),
  recover: t("从回收站恢复"),
};
export const emptyFilter: Filter = {
  status: "",
  category: "",
  package: "",
  sourceId: "",
  locationId: "",
  stock: "",
  tested: "",
  min: "",
  max: "",
  archived: false,
  trashed: false,
};
export const number = (n: number) => n.toLocaleString(getLanguage());
export function date(value: string, withTime = false) {
  if (!value) return "—";
  return new Date(value).toLocaleString(
    getLanguage(),
    withTime
      ? { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }
      : { year: "numeric", month: "2-digit", day: "2-digit" },
  );
}
export function locationPath(data: Snapshot, id: string) {
  const parts: string[] = [];
  const seen = new Set<string>();
  while (id && !seen.has(id)) {
    seen.add(id);
    const l = data.locations.find((l) => l.id === id);
    if (!l) break;
    parts.unshift(l.name);
    id = l.parentId;
  }
  return parts.join(" / ");
}
export function matchComponent(
  c: Component,
  data: Snapshot,
  search: string,
  f: Filter,
) {
  if (Boolean(c.deletedAt) !== Boolean(f.trashed)) return false;
  if (!f.trashed && c.archived !== f.archived) return false;
  const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const hay = [
    c.name,
    c.model,
    c.marking,
    c.code,
    c.specs,
    c.notes,
    c.package,
    c.category,
    data.sources.find((s) => s.id === c.sourceId)?.name,
    locationPath(data, c.locationId),
  ]
    .join(" ")
    .toLowerCase();
  if (!terms.every((t) => hay.includes(t))) return false;
  if (f.status && !f.status.split(",").includes(c.status)) return false;
  if (f.category && c.category !== f.category) return false;
  if (f.package && c.package !== f.package) return false;
  if (f.sourceId && c.sourceId !== f.sourceId) return false;
  if (f.locationId) {
    let p = c.locationId;
    let found = false;
    const seen = new Set<string>();
    while (p && !seen.has(p)) {
      if (p === f.locationId) {
        found = true;
        break;
      }
      seen.add(p);
      p = data.locations.find((l) => l.id === p)?.parentId || "";
    }
    if (!found) return false;
  }
  if (f.stock === "low" && !(c.quantity > 0 && c.quantity <= c.threshold))
    return false;
  if (f.stock === "positive" && c.quantity <= 0) return false;
  if (f.stock === "zero" && c.quantity !== 0) return false;
  if (f.min !== "" && c.quantity < Number(f.min)) return false;
  if (f.max !== "" && c.quantity > Number(f.max)) return false;
  const tested = data.tests.some((t) => t.componentId === c.id);
  if (f.tested === "yes" && !tested) return false;
  if (f.tested === "no" && tested) return false;
  return true;
}
export async function call<T>(action: string, payload?: unknown): Promise<T> {
  if (!window.ohmstow)
    throw new Error(t("请通过桌面应用打开元件库。开发时请运行 npm run dev。"));
  const result = await window.ohmstow.invoke(action, payload);
  if (!result.ok) throw new Error(result.error || t("操作失败"));
  return result.data as T;
}
export function imageUrl(filename: string) {
  return "atom-asset://image/" + encodeURIComponent(filename);
}
