import { entityStatusLabel, t as tr, unitLabel } from "../i18n";
import { useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderKanban,
  ImagePlus,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  TestTubeDiagonal,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "../context";
import type { Component, StagedImage } from "../types";
import {
  call,
  conclusionLabels,
  date,
  imageUrl,
  locationPath,
  movementLabels,
  number,
  statusLabels,
} from "../lib";
import {
  Badge,
  Button,
  ComponentAvatar,
  Empty,
  ImageUpload,
  Spinner,
} from "./ui";
export default function Detail({
  component: c,
  onClose,
}: {
  component: Component;
  onClose: () => void;
}) {
  const { data, openModal, navigate, mutate, notify } = useApp();
  const [tab, setTab] = useState("info");
  const [images, setImages] = useState<StagedImage[]>([]);
  const [working, setWorking] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setTab("info");
    setImages([]);
    panelRef.current?.focus();
  }, [c.id]);
  const attachments = data.attachments.filter(
    (a) => a.ownerType === "component" && a.ownerId === c.id,
  );
  const tests = data.tests
    .filter((t) => t.componentId === c.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const movements = data.movements
    .filter((m) => m.componentId === c.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const source = data.sources.find((s) => s.id === c.sourceId);
  async function exportOne() {
    setWorking(true);
    try {
      const r = await call<{ canceled?: boolean }>("export", { ids: [c.id] });
      if (!r.canceled) notify(tr("该元件已导出为 Excel"));
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setWorking(false);
    }
  }
  async function upload() {
    setWorking(true);
    try {
      let remaining = [...images];
      for (const im of images) {
        await mutate("addAttachment", {
          ...im,
          ownerType: "component",
          ownerId: c.id,
        });
        remaining = remaining.slice(1);
        setImages(remaining);
      }
      notify(tr("照片已保存"));
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setWorking(false);
    }
  }
  async function openLink() {
    try {
      await call("openLink", { url: c.datasheet });
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside
        className="detail-drawer"
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-label={tr("{0} 元件详情", c.name)}
        aria-modal="true"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            if (zoom) setZoom(null);
            else onClose();
          }
          if (e.key === "Tab") {
            const nodes = panelRef.current?.querySelectorAll<HTMLElement>(
              "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)",
            );
            if (!nodes?.length) return;
            const first = nodes[0],
              last = nodes[nodes.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <div className="drawer-heading">
          <span>
            {tr("元件档案")} <ChevronRight size={13} />
            <code>{c.code}</code>
          </span>
          <Button
            variant="ghost"
            className="icon-button"
            aria-label={tr("关闭详情")}
            onClick={onClose}
          >
            <X size={20} />
          </Button>
        </div>
        <div className="detail-hero">
          <ComponentAvatar component={c} large />
          <div>
            <Badge status={c.status} />
            {c.deletedAt ? (
              <span className="deleted-tag">
                <Trash2 size={12} />
                {tr("已在回收站")}
              </span>
            ) : (
              c.archived && <span className="soft-tag">{tr("已归档")}</span>
            )}
            <h2>{c.name}</h2>
            <p>
              {c.model || c.marking || tr("型号待识别")} <span>·</span>{" "}
              {c.package}
            </p>
          </div>
        </div>
        {c.deletedAt && (
          <div className="detail-deleted-note">
            <Trash2 size={18} />
            <span>
              {tr(
                "已于 {0} 移入回收站。历史和照片保留；恢复后才能修改。",
                date(c.deletedAt, true),
              )}
              {c.archivedBeforeDelete ? tr("恢复将回到归档列表。") : ""}
            </span>
          </div>
        )}
        <div className="detail-quantity-card">
          <div>
            <span>
              {tr("当前库存")}
              {c.estimated ? tr(" · 估算") : ""}
            </span>
            <strong>
              {number(c.quantity)}
              <small>{unitLabel(c.unit)}</small>
            </strong>
          </div>
          <div className="detail-quantity-actions">
            {!c.archived && (
              <>
                <Button
                  variant="primary"
                  onClick={() =>
                    openModal({ type: "adjust", component: c, kind: "in" })
                  }
                >
                  <Plus size={16} />
                  {tr("加数")}
                </Button>
                <Button
                  disabled={!c.quantity}
                  onClick={() =>
                    openModal({ type: "adjust", component: c, kind: "out" })
                  }
                >
                  <Minus size={16} />
                  {tr("减数")}
                </Button>
              </>
            )}
          </div>
        </div>
        <button
          className="detail-location"
          onClick={() => {
            onClose();
            navigate("inventory", { locationId: c.locationId });
          }}
          disabled={!c.locationId}
        >
          <MapPin size={19} />
          <div>
            <span>{tr("存放位置")}</span>
            <strong>
              {locationPath(data, c.locationId) || tr("还没有指定位置")}
            </strong>
          </div>
          {c.locationId && <ArrowUpRight size={16} />}
        </button>
        <div className="detail-tabs">
          {[
            { v: "info", l: tr("基本资料") },
            { v: "tests", l: tr("检测历史"), n: tests.length },
            { v: "history", l: tr("流转记录"), n: movements.length },
            { v: "photos", l: tr("照片"), n: attachments.length },
          ].map((t) => (
            <button
              key={t.v}
              onClick={() => setTab(t.v)}
              className={tab === t.v ? "active" : ""}
            >
              {t.l}
              {t.n !== undefined && <span>{t.n}</span>}
            </button>
          ))}
        </div>
        <div className="drawer-content">
          {tab === "info" && (
            <>
              <div className="detail-info-grid">
                {[
                  [tr("唯一编号"), c.code],
                  [tr("元件分类"), c.category],
                  [tr("封装类型"), c.package],
                  [tr("丝印 / 标记"), c.marking || tr("未填写")],
                  [
                    tr("管理方式"),
                    c.mode === "single"
                      ? tr("单件独立追踪")
                      : tr("批次数量管理"),
                  ],
                  [tr("低库存提醒"), `${c.threshold} ${unitLabel(c.unit)}`],
                ].map(([l, v]) => (
                  <div key={l}>
                    <span>{l}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <section className="detail-section">
                <div className="detail-section-title">
                  <ScanLine size={16} />
                  <h3>{tr("来源设备 / 板卡")}</h3>
                </div>
                {source ? (
                  <button
                    className="source-link"
                    onClick={() => {
                      onClose();
                      navigate("inventory", { sourceId: source.id });
                    }}
                  >
                    <div>
                      <strong>{source.name}</strong>
                      <span>
                        {source.notes || entityStatusLabel(source.status)}
                      </span>
                    </div>
                    <ArrowUpRight size={16} />
                  </button>
                ) : (
                  <p className="muted">{tr("来源暂未记录，可以之后补充。")}</p>
                )}
              </section>
              {c.specs && (
                <section className="detail-section">
                  <div className="detail-section-title">
                    <FileText size={16} />
                    <h3>{tr("规格 / 已知参数")}</h3>
                  </div>
                  <p className="preserve-text">{c.specs}</p>
                </section>
              )}
              {c.notes && (
                <section className="detail-section">
                  <div className="detail-section-title">
                    <ClipboardList size={16} />
                    <h3>{tr("备注与线索")}</h3>
                  </div>
                  <p className="preserve-text">{c.notes}</p>
                </section>
              )}
              {c.datasheet && (
                <Button onClick={() => void openLink()}>
                  <ExternalLink size={16} />
                  {tr("打开资料链接")}
                </Button>
              )}
              <section className="detail-section">
                <div className="detail-section-title">
                  <FolderKanban size={16} />
                  <h3>{tr("项目去向")}</h3>
                </div>
                {data.projects
                  .filter((p) => movements.some((m) => m.projectId === p.id))
                  .map((p) => {
                    const net = movements
                      .filter(
                        (m) =>
                          m.projectId === p.id &&
                          ["use", "return"].includes(m.kind),
                      )
                      .reduce((s, m) => s - m.delta, 0);
                    return (
                      <div className="project-usage" key={p.id}>
                        <div>
                          <strong>{p.name}</strong>
                          <span>
                            {tr("净领用 {0} {1}", net, unitLabel(c.unit))}
                          </span>
                        </div>
                        {net > 0 && !c.archived && (
                          <button
                            className="text-link"
                            onClick={() =>
                              openModal({
                                type: "adjust",
                                component: c,
                                kind: "return",
                                entity: p,
                              })
                            }
                          >
                            {tr("退回")}
                            <RotateCcw size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                {!movements.some((m) => m.projectId) && (
                  <p className="muted">{tr("还没有项目领用记录。")}</p>
                )}
                {!c.archived && (
                  <Button
                    onClick={() =>
                      openModal({ type: "adjust", component: c, kind: "use" })
                    }
                    disabled={!c.quantity}
                  >
                    <FolderKanban size={15} />
                    {tr("领用到项目")}
                  </Button>
                )}
              </section>
              <div className="detail-dates">
                <CalendarDays size={14} />
                <span>{tr("创建于 {0}", date(c.createdAt))}</span>
                <span>{tr("更新于 {0}", date(c.updatedAt, true))}</span>
              </div>
            </>
          )}
          {tab === "tests" && (
            <>
              <div className="detail-tab-heading">
                <p>{tr("{0} 次检测，完整保留依据。", tests.length)}</p>
                {!c.archived && (
                  <Button
                    variant="primary"
                    onClick={() => openModal({ type: "test", component: c })}
                  >
                    <Plus size={15} />
                    {tr("记录检测")}
                  </Button>
                )}
              </div>
              {tests.map((t) => (
                <article className="test-card" key={t.id}>
                  <div className="test-card-heading">
                    <span className={`test-conclusion ${t.conclusion}`}>
                      {conclusionLabels[t.conclusion]}
                    </span>
                    <time>{t.date}</time>
                  </div>
                  <h4>{t.method || tr("人工检测")}</h4>
                  {t.conditions && (
                    <p>
                      <span>{tr("测试条件")}</span>
                      {t.conditions}
                    </p>
                  )}
                  <p>
                    <span>{tr("测量结果")}</span>
                    {t.result}
                  </p>
                  {t.notes && <p className="test-note">{t.notes}</p>}
                  <div className="attachment-grid small">
                    {data.attachments
                      .filter(
                        (a) => a.ownerType === "test" && a.ownerId === t.id,
                      )
                      .map((a) => (
                        <button
                          key={a.id}
                          onClick={() => setZoom(imageUrl(a.filename))}
                        >
                          <img src={imageUrl(a.filename)} alt={a.name} />
                        </button>
                      ))}
                  </div>
                </article>
              ))}
              {!tests.length && (
                <Empty
                  compact
                  icon={TestTubeDiagonal}
                  title={tr("还没有检测记录")}
                  description={tr(
                    "记录仪器、条件、结果和人工结论，让每次测试都有依据。",
                  )}
                />
              )}
            </>
          )}
          {tab === "history" && (
            <div className="timeline">
              {movements.map((m) => (
                <div className="timeline-item" key={m.id}>
                  <span
                    className={`timeline-dot ${m.delta > 0 ? "plus" : m.delta < 0 ? "minus" : ""}`}
                  />
                  <div>
                    <div className="timeline-top">
                      <strong>{movementLabels[m.kind] || m.kind}</strong>
                      <time>{date(m.createdAt, true)}</time>
                    </div>
                    {m.delta !== 0 && (
                      <div className="timeline-delta">
                        <b
                          className={
                            m.delta > 0 ? "positive-text" : "negative-text"
                          }
                        >
                          {m.delta > 0 ? "+" : ""}
                          {number(m.delta)} {unitLabel(c.unit)}
                        </b>
                        <span>
                          {tr("变动后 {0} {1}", m.after, unitLabel(c.unit))}
                        </span>
                      </div>
                    )}
                    {m.projectId && (
                      <span className="project-pill">
                        {data.projects.find((p) => p.id === m.projectId)?.name}
                      </span>
                    )}
                    <p>
                      {m.note.replace(
                        /unknown|untested|available|retest|suspect|damaged|depleted/g,
                        (s) =>
                          statusLabels[s as keyof typeof statusLabels] || s,
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {tab === "photos" && (
            <>
              <div className="detail-tab-heading">
                <p>{tr("外观、丝印与识别线索。")}</p>
                <span className="muted">
                  {tr("{0} 张图片", attachments.length)}
                </span>
              </div>
              <div className="attachment-grid">
                {attachments.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setZoom(imageUrl(a.filename))}
                  >
                    <img src={imageUrl(a.filename)} alt={a.name} />
                    <span>{a.name}</span>
                  </button>
                ))}
              </div>
              {!c.archived && (
                <>
                  <ImageUpload images={images} onChange={setImages} />
                  {images.length > 0 && (
                    <Button
                      variant="primary"
                      disabled={working}
                      onClick={() => void upload()}
                    >
                      {working ? <Spinner /> : <ImagePlus size={15} />}
                      {tr("保存照片")}
                    </Button>
                  )}
                </>
              )}
              {!attachments.length && !images.length && (
                <p className="muted">
                  {tr("照片将保存在本地，完整备份会一起带走。")}
                </p>
              )}
            </>
          )}
        </div>
        <div className="drawer-footer deletion-drawer-footer">
          {!c.deletedAt && (
            <Button
              variant="ghost"
              className="icon-button"
              title={c.archived ? tr("恢复归档") : tr("归档元件")}
              aria-label={c.archived ? tr("恢复归档") : tr("归档元件")}
              onClick={() => openModal({ type: "archive", component: c })}
            >
              {c.archived ? <RotateCcw size={17} /> : <Archive size={17} />}
            </Button>
          )}
          <Button disabled={working} onClick={() => void exportOne()}>
            <ArrowDownToLine size={16} />
            {tr("导出 Excel")}
          </Button>
          {c.deletedAt ? (
            <>
              <Button
                disabled={working}
                variant="danger"
                onClick={() =>
                  openModal({ type: "delete", kind: "purge", component: c })
                }
              >
                <Trash2 size={15} />
                {tr("永久删除")}
              </Button>
              <Button
                disabled={working}
                variant="primary"
                onClick={() =>
                  openModal({ type: "delete", kind: "recover", component: c })
                }
              >
                <RotateCcw size={15} />
                {tr("恢复元件")}
              </Button>
            </>
          ) : (
            <Button
              disabled={working}
              variant="danger"
              onClick={() => openModal({ type: "delete", component: c })}
            >
              <Trash2 size={15} />
              {tr("删除元件")}
            </Button>
          )}
          {!c.archived && !c.deletedAt && (
            <Button
              variant="primary"
              onClick={() => openModal({ type: "component", component: c })}
            >
              {tr("编辑档案")}
              <ArrowRight size={16} />
            </Button>
          )}
        </div>
      </aside>
      {zoom && (
        <div className="image-lightbox" onClick={() => setZoom(null)}>
          <button aria-label={tr("关闭图片预览")}>
            <X />
          </button>
          <img src={zoom} alt={tr("放大预览")} />
        </div>
      )}
    </>
  );
}
