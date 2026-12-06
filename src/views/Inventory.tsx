import { getLanguage, t, unitLabel } from "../i18n";
import { useMemo, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowDownToLine,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  Filter as FilterIcon,
  Grid2X2,
  List,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  TestTubeDiagonal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "../context";
import type { Filter, ImportPreview } from "../types";
import {
  call,
  emptyFilter,
  locationPath,
  matchComponent,
  number,
  statusLabels,
} from "../lib";
import {
  Badge,
  Button,
  ComponentAvatar,
  Empty,
  LocationLabel,
} from "../components/ui";
export default function Inventory({
  search,
  clearSearch,
  filter,
  setFilter,
  testing = false,
}: {
  search: string;
  clearSearch: () => void;
  filter: Filter;
  setFilter: (f: Filter) => void;
  testing?: boolean;
}) {
  const { data, openModal, openDetail, notify, setImportPreview, busy } =
    useApp();
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [more, setMore] = useState(false);
  const [sort, setSort] = useState("updated");
  const [page, setPage] = useState(1);
  const [working, setWorking] = useState(false);
  const filtered = useMemo(
    () =>
      data.components
        .filter((c) => matchComponent(c, data, search, filter))
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name, getLanguage())
            : sort === "quantity"
              ? b.quantity - a.quantity
              : sort === "created"
                ? b.createdAt.localeCompare(a.createdAt)
                : b.updatedAt.localeCompare(a.updatedAt),
        ),
    [data, search, filter, sort],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 30));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * 30, currentPage * 30);
  const selectedIds = filtered
    .filter((c) => selected.has(c.id))
    .map((c) => c.id);
  const allSelected =
    visible.length > 0 && visible.every((c) => selected.has(c.id));
  function update(f: Partial<Filter>) {
    setSelected(new Set());
    setFilter({ ...filter, ...f });
    setPage(1);
  }
  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function toggleAll() {
    setSelected((s) => {
      const n = new Set(s);
      visible.forEach((c) => (allSelected ? n.delete(c.id) : n.add(c.id)));
      return n;
    });
  }
  async function exportSelected(format = "xlsx") {
    setWorking(true);
    try {
      const result = await call<{ canceled?: boolean }>("export", {
        ids: selectedIds,
        format,
      });
      if (!result.canceled)
        notify(t("已导出 {0} 条元件记录", selectedIds.length));
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setWorking(false);
    }
  }
  async function importFile() {
    setWorking(true);
    try {
      const result = await call<ImportPreview & { canceled?: boolean }>(
        "previewImport",
      );
      if (!result.canceled) setImportPreview(result);
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setWorking(false);
    }
  }
  const count = data.components.filter(
    (c) => !c.archived && !c.deletedAt,
  ).length;
  const trashCount = data.components.filter((c) => c.deletedAt).length;
  const archiveCount = data.components.filter(
    (c) => c.archived && !c.deletedAt,
  ).length;
  const filterCount = Object.entries(filter).filter(
    ([k, v]) => v && k !== "archived" && k !== "trashed",
  ).length;
  return (
    <div className="page inventory-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {testing ? "TEST & DISCOVER" : "YOUR COMPONENT COLLECTION"}
          </div>
          <h1>
            {filter.trashed
              ? t("元件回收站")
              : testing
                ? t("让每一颗，放心再用。")
                : filter.archived
                  ? t("归档元件")
                  : t("我的元件库")}
            <span className="count-pill">
              {filter.trashed
                ? trashCount
                : filter.archived
                  ? archiveCount
                  : count}
            </span>
          </h1>
          <p>
            {filter.trashed
              ? t("误删可恢复；永久删除需逐项确认，并先自动生成恢复备份。")
              : testing
                ? t("记录测量依据，保留每一次人工确认的结论。")
                : t("从芯片 ID 到收纳位置，让你的电子宝藏一目了然。")}
          </p>
        </div>
        <div className="heading-actions">
          <Button onClick={() => void importFile()} disabled={working}>
            <Upload size={16} />
            {t("导入表格")}
          </Button>
          <Button
            variant="primary"
            onClick={() => openModal({ type: "component", quick: true })}
          >
            <Plus size={18} />
            {t("快速入库")}
          </Button>
        </div>
      </div>
      {filter.trashed && (
        <div className="recycle-bin-notice">
          <Trash2 size={21} />
          <p>
            {t(
              "回收站不计入日常库存，实物数量和所有记录仍保留。可勾选批量恢复；永久删除请逐项核对，来源、位置和项目档案本身不会删除。",
            )}
          </p>
        </div>
      )}
      {testing && !filter.trashed && (
        <div className="notice">
          <TestTubeDiagonal size={20} />
          <p>
            {t(
              "登记不等于验证可用。选中元件后记录仪器、条件与结果，再由你决定是否更新状态。",
            )}
          </p>
        </div>
      )}
      <div className="inventory-tabs">
        {[
          {
            label: t("全部元件"),
            f: { status: "", archived: false, tested: "", trashed: false },
            n: count,
          },
          {
            label: t("待识别"),
            f: {
              status: "unknown",
              archived: false,
              tested: "",
              trashed: false,
            },
            n: data.components.filter(
              (c) => !c.archived && c.status === "unknown",
            ).length,
          },
          {
            label: t("待测试"),
            f: {
              status: "untested",
              archived: false,
              tested: "",
              trashed: false,
            },
            n: data.components.filter(
              (c) => !c.archived && c.status === "untested",
            ).length,
          },
          {
            label: t("可用"),
            f: {
              status: "available",
              archived: false,
              tested: "",
              trashed: false,
            },
            n: data.components.filter(
              (c) => !c.archived && c.status === "available",
            ).length,
          },
          {
            label: t("需复测"),
            f: {
              status: "retest",
              archived: false,
              tested: "",
              trashed: false,
            },
            n: data.components.filter(
              (c) => !c.archived && c.status === "retest",
            ).length,
          },
        ].map((t) => (
          <button
            key={t.label}
            className={
              !filter.trashed &&
              !filter.archived &&
              filter.status === t.f.status &&
              !filter.tested
                ? "active"
                : ""
            }
            onClick={() => update(t.f)}
          >
            {t.label}
            <span>{t.n}</span>
          </button>
        ))}
        <button
          className={`archive-tab ${!filter.trashed && filter.archived ? "active" : ""}`}
          onClick={() =>
            update({
              archived: !filter.archived,
              trashed: false,
              status: "",
              tested: "",
            })
          }
        >
          <Archive size={14} />
          {t("归档")}
        </button>
        <button
          className={"recycle-tab " + (filter.trashed ? "active" : "")}
          onClick={() => {
            clearSearch();
            update({ ...emptyFilter, trashed: true });
          }}
        >
          <Trash2 size={14} />
          {t("回收站")}
          <span>{trashCount}</span>
        </button>
      </div>
      <section className="panel inventory-panel">
        <div className="inventory-toolbar">
          <div className="filter-controls">
            <select
              aria-label={t("按分类筛选")}
              value={filter.category}
              onChange={(e) => update({ category: e.target.value })}
            >
              <option value="">{t("全部分类")}</option>
              {data.categories.map((c) => (
                <option key={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              aria-label={t("按封装筛选")}
              value={filter.package}
              onChange={(e) => update({ package: e.target.value })}
            >
              <option value="">{t("全部封装")}</option>
              {[...data.packages]
                .sort((a, b) =>
                  a.name.localeCompare(b.name, getLanguage(), {
                    numeric: true,
                  }),
                )
                .map((p) => (
                  <option key={p.id}>{p.name}</option>
                ))}
            </select>
            <select
              aria-label={t("按位置筛选")}
              value={filter.locationId}
              onChange={(e) => update({ locationId: e.target.value })}
            >
              <option value="">{t("所有位置")}</option>
              {data.locations.map((l) => (
                <option value={l.id} key={l.id}>
                  {locationPath(data, l.id)}
                </option>
              ))}
            </select>
            <Button
              variant="ghost"
              className={more ? "filter-active" : ""}
              onClick={() => setMore(!more)}
            >
              <SlidersHorizontal size={15} />
              {t("更多筛选")}
              {filterCount > 0 && (
                <span className="small-count">{filterCount}</span>
              )}
            </Button>
          </div>
          <div className="view-toggle">
            <button
              className={layout === "list" ? "active" : ""}
              aria-label={t("列表视图")}
              onClick={() => setLayout("list")}
            >
              <List size={17} />
            </button>
            <button
              className={layout === "grid" ? "active" : ""}
              aria-label={t("卡片视图")}
              onClick={() => setLayout("grid")}
            >
              <Grid2X2 size={16} />
            </button>
          </div>
        </div>
        {more && (
          <div className="advanced-filters">
            <label>
              {t("状态")}
              <select
                value={filter.status}
                onChange={(e) => update({ status: e.target.value })}
              >
                <option value="">{t("全部状态")}</option>
                <option value="untested,retest,suspect">
                  {t("待测试 / 需复查")}
                </option>
                <option value="unknown,untested,retest,suspect">
                  {t("识别与检测队列")}
                </option>
                {Object.entries(statusLabels).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("来源")}
              <select
                value={filter.sourceId}
                onChange={(e) => update({ sourceId: e.target.value })}
              >
                <option value="">{t("全部来源")}</option>
                {data.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("检测")}
              <select
                value={filter.tested}
                onChange={(e) => update({ tested: e.target.value })}
              >
                <option value="">{t("不限")}</option>
                <option value="no">{t("尚无检测记录")}</option>
                <option value="yes">{t("已有检测记录")}</option>
              </select>
            </label>
            <label>
              {t("库存")}
              <select
                value={filter.stock}
                onChange={(e) => update({ stock: e.target.value })}
              >
                <option value="">{t("不限")}</option>
                <option value="low">{t("低于提醒值")}</option>
                <option value="positive">{t("有库存")}</option>
                <option value="zero">{t("已用完")}</option>
              </select>
            </label>
            <label>
              {t("数量范围")}
              <div className="range-input">
                <input
                  type="number"
                  min="0"
                  value={filter.min}
                  placeholder={t("最少")}
                  aria-label={t("最少数量")}
                  onChange={(e) => update({ min: e.target.value })}
                />
                <span>—</span>
                <input
                  type="number"
                  min="0"
                  value={filter.max}
                  placeholder={t("最多")}
                  aria-label={t("最多数量")}
                  onChange={(e) => update({ max: e.target.value })}
                />
              </div>
            </label>
            <Button
              variant="ghost"
              onClick={() => {
                setFilter({ ...emptyFilter });
                setPage(1);
              }}
            >
              <RotateCcw size={14} />
              {t("重置")}
            </Button>
          </div>
        )}
        <div
          className={`selection-bar ${selectedIds.length ? "has-selection" : ""}`}
        >
          <div>
            {selectedIds.length ? (
              <>
                <Check size={16} />
                <strong>{t("已选中 {0} 项", selectedIds.length)}</strong>
                <button
                  className="text-link"
                  onClick={() => setSelected(new Set())}
                >
                  {t("取消选择")}
                </button>
                <button
                  className="text-link"
                  onClick={() =>
                    setSelected(new Set(filtered.map((c) => c.id)))
                  }
                >
                  {t("选择全部 {0} 项结果", filtered.length)}
                </button>
              </>
            ) : (
              <span>
                {t("共")} <strong>{number(filtered.length)}</strong> {t("项")}
                {search && <> · {t("搜索“{0}”", search)}</>}
              </span>
            )}
          </div>
          <div>
            {selectedIds.length ? (
              <>
                <Button
                  variant={filter.trashed ? "secondary" : "danger"}
                  disabled={working || busy}
                  onClick={() =>
                    openModal({
                      type: "delete",
                      ids: selectedIds,
                      kind: filter.trashed ? "recover" : "trash",
                    })
                  }
                >
                  {filter.trashed ? (
                    <RotateCcw size={14} />
                  ) : (
                    <Trash2 size={14} />
                  )}{" "}
                  {filter.trashed ? t("恢复选中") : t("删除选中")}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => void exportSelected("csv")}
                  disabled={working}
                >
                  <Download size={14} />
                  CSV
                </Button>
                <Button
                  variant="primary"
                  disabled={working}
                  onClick={() => void exportSelected()}
                >
                  <ArrowDownToLine size={15} />
                  {t("导出 Excel")}
                </Button>
              </>
            ) : (
              <label className="sort-select">
                <ArrowUpDown size={14} />
                <select
                  aria-label={t("元件排序")}
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="updated">{t("最近更新")}</option>
                  <option value="created">{t("最近入库")}</option>
                  <option value="name">{t("名称排序")}</option>
                  <option value="quantity">{t("数量从多到少")}</option>
                </select>
              </label>
            )}
          </div>
        </div>
        {layout === "list" ? (
          <div className="table-scroll">
            <table className="data-table inventory-table">
              <thead>
                <tr>
                  <th className="check-col">
                    <input
                      type="checkbox"
                      aria-label={t("选中当前页全部元件")}
                      checked={allSelected}
                      onChange={toggleAll}
                    />
                  </th>
                  <th>{t("元件 / 芯片 ID")}</th>
                  <th>{t("分类与封装")}</th>
                  <th>{t("库存数量")}</th>
                  <th>{t("状态")}</th>
                  <th>{t("收纳位置")}</th>
                  <th className="actions-col">{t("快捷操作")}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => (
                  <tr
                    key={c.id}
                    className={selected.has(c.id) ? "row-selected" : ""}
                    onClick={() => openDetail(c)}
                  >
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={t("选择 {0}", c.name)}
                        checked={selected.has(c.id)}
                        onChange={() => toggle(c.id)}
                      />
                    </td>
                    <td>
                      <div className="table-component">
                        <ComponentAvatar component={c} />
                        <div>
                          <strong>{c.name}</strong>
                          <span>{c.model || c.marking || c.code}</span>
                          {c.deletedAt && (
                            <small className="deleted-meta">
                              {t("已移入回收站")}
                            </small>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="package-tag">{c.package}</span>
                      <span className="cell-sub">{c.category}</span>
                    </td>
                    <td>
                      <span
                        className={`quantity ${c.quantity <= c.threshold ? "low" : ""}`}
                      >
                        {number(c.quantity)}
                      </span>
                      <small className="unit">
                        {unitLabel(c.unit)}
                        {c.estimated ? t(" · 约") : ""}
                      </small>
                    </td>
                    <td>
                      <Badge status={c.status} />
                    </td>
                    <td>
                      <LocationLabel>
                        {locationPath(data, c.locationId)}
                      </LocationLabel>
                      <span className="cell-sub source-sub">
                        {data.sources.find((s) => s.id === c.sourceId)?.name ||
                          t("来源未记录")}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="row-actions">
                        {c.deletedAt ? (
                          <>
                            <button
                              aria-label={t("恢复 {0}", c.name)}
                              title={t("从回收站恢复")}
                              disabled={busy}
                              onClick={() =>
                                openModal({
                                  type: "delete",
                                  kind: "recover",
                                  component: c,
                                })
                              }
                            >
                              <RotateCcw size={15} />
                            </button>
                            <button
                              aria-label={t("永久删除 {0}", c.name)}
                              title={t("永久删除（需再次确认）")}
                              className="row-delete-button"
                              disabled={busy}
                              onClick={() =>
                                openModal({
                                  type: "delete",
                                  kind: "purge",
                                  component: c,
                                })
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        ) : c.archived ? (
                          <Button
                            variant="ghost"
                            onClick={() =>
                              openModal({ type: "archive", component: c })
                            }
                          >
                            <RotateCcw size={15} />
                            {t("恢复")}
                          </Button>
                        ) : (
                          <>
                            <button
                              aria-label={t("给 {0} 加数", c.name)}
                              title={t("补充入库")}
                              onClick={() =>
                                openModal({
                                  type: "adjust",
                                  component: c,
                                  kind: "in",
                                })
                              }
                            >
                              <Plus size={16} />
                            </button>
                            <button
                              aria-label={t("给 {0} 减数", c.name)}
                              title={t("库存取出")}
                              disabled={!c.quantity || busy}
                              onClick={() =>
                                openModal({
                                  type: "adjust",
                                  component: c,
                                  kind: "out",
                                })
                              }
                            >
                              <Minus size={16} />
                            </button>
                            <button
                              aria-label={t("检测 {0}", c.name)}
                              title={t("记录检测")}
                              onClick={() =>
                                openModal({ type: "test", component: c })
                              }
                            >
                              <TestTubeDiagonal size={16} />
                            </button>
                          </>
                        )}
                        {!c.deletedAt && (
                          <button
                            aria-label={t("删除 {0}", c.name)}
                            title={t("移入回收站")}
                            className="row-delete-button"
                            disabled={busy}
                            onClick={() =>
                              openModal({ type: "delete", component: c })
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="component-grid">
            {visible.map((c) => (
              <div
                className={`component-card ${selected.has(c.id) ? "selected" : ""}`}
                key={c.id}
              >
                <div className="component-card-head">
                  <input
                    type="checkbox"
                    aria-label={t("选择 {0}", c.name)}
                    checked={selected.has(c.id)}
                    onChange={() => toggle(c.id)}
                  />
                  <Badge status={c.status} />
                </div>
                <button
                  className="component-card-main"
                  onClick={() => openDetail(c)}
                >
                  <ComponentAvatar component={c} large />
                  <h3>{c.name}</h3>
                  <span>{c.model || c.code}</span>
                  <div>
                    <span className="package-tag">{c.package}</span>
                    <span>{c.category}</span>
                  </div>
                </button>
                <div className="component-card-footer">
                  <LocationLabel>
                    {locationPath(data, c.locationId)}
                  </LocationLabel>
                  <span>
                    <b>{number(c.quantity)}</b> {unitLabel(c.unit)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        {!filtered.length && (
          <Empty
            icon={search || filterCount ? FilterIcon : Cpu}
            title={
              search || filterCount
                ? t("暂时没有匹配的元件")
                : filter.trashed
                  ? t("回收站是空的")
                  : filter.archived
                    ? t("还没有归档的元件")
                    : t("从第一颗元件开始")
            }
            description={
              search || filterCount
                ? t("试试缩短关键词，或调整筛选条件。")
                : filter.trashed
                  ? t("删除的元件会先放在这里，确认后还可以恢复。")
                  : t("输入型号、选择封装，或先为未知元件拍张照。")
            }
            action={
              search || filterCount ? (
                <Button
                  onClick={() => {
                    setFilter({ ...emptyFilter });
                    clearSearch();
                    setPage(1);
                  }}
                >
                  <X size={15} />
                  {t("清除筛选")}
                </Button>
              ) : filter.trashed ? (
                <Button onClick={() => update({ ...emptyFilter })}>
                  {t("返回全部元件")}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => openModal({ type: "component", quick: true })}
                >
                  <Plus size={16} />
                  {t("记录元件")}
                </Button>
              )
            }
          />
        )}
        <div className="table-pagination">
          <span>{t("每页 30 项 · 已选 {0} 项", selectedIds.length)}</span>
          <div>
            <Button
              variant="ghost"
              className="icon-button"
              aria-label={t("上一页")}
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft size={16} />
            </Button>
            <span>
              {currentPage} / {pages}
            </span>
            <Button
              variant="ghost"
              className="icon-button"
              aria-label={t("下一页")}
              disabled={currentPage >= pages}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      </section>
      <div className="inventory-hint">
        <ArrowDown size={14} />
        <span>{t("点击元件查看完整档案；勾选记录后一键导出 Excel。")}</span>
        <span>{t("用完也不丢历史")}</span>
      </div>
    </div>
  );
}
