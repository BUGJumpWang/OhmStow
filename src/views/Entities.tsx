import { entityStatusLabel, t, unitLabel } from "../i18n";
import { useState } from "react";
import {
  ArrowRight,
  Box,
  ChevronRight,
  CircuitBoard,
  Edit3,
  FolderKanban,
  MapPin,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useApp } from "../context";
import type { Collection, Entity, StagedImage } from "../types";
import { date, imageUrl, locationPath, number } from "../lib";
import { Button, Empty, ImageUpload, Modal } from "../components/ui";
const config = {
  sources: {
    title: t("每一块旧板，都有故事。"),
    subtitle: t("记录它从哪里来，看见每一颗元件的新旅程。"),
    eyebrow: "WHERE EVERY PART BEGINS",
    label: t("来源板卡"),
    add: t("新建来源"),
    icon: CircuitBoard,
  },
  locations: {
    title: t("给每一颗元件，一个位置。"),
    subtitle: t("从工作台到收纳盒，再到每一小格，下次一找就到。"),
    eyebrow: "A LITTLE PLACE FOR EVERYTHING",
    label: t("收纳位置"),
    add: t("新建位置"),
    icon: MapPin,
  },
  projects: {
    title: t("让库存，成为新的作品。"),
    subtitle: t("记录每一次领用与退回，让元件的去向清清楚楚。"),
    eyebrow: "TURN PARTS INTO POSSIBILITIES",
    label: t("项目"),
    add: t("新建项目"),
    icon: FolderKanban,
  },
};
export default function Entities({ collection }: { collection: Collection }) {
  const { data, openModal, navigate, openDetail, mutate, notify } = useApp();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Entity | null>(null);
  const [images, setImages] = useState<StagedImage[]>([]);
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const c = config[collection];
  const rows = data[collection].filter((e) =>
    (
      e.name +
      " " +
      e.notes +
      (collection === "locations" ? locationPath(data, e.id) : "")
    )
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const current = selected
    ? data[collection].find((e) => e.id === selected.id)
    : undefined;
  const components = current
    ? data.components.filter((p) =>
        collection === "sources"
          ? p.sourceId === current.id
          : collection === "locations"
            ? p.locationId === current.id
            : data.movements.some(
                (m) => m.projectId === current.id && m.componentId === p.id,
              ),
      )
    : [];
  const attachmentType = collection === "sources" ? "source" : "project";
  const attachments = current
    ? data.attachments.filter(
        (a) => a.ownerType === attachmentType && a.ownerId === current.id,
      )
    : [];
  async function upload() {
    if (!current) return;
    setSaving(true);
    try {
      for (const image of images)
        await mutate("addAttachment", {
          ...image,
          ownerType: attachmentType,
          ownerId: current.id,
        });
      setImages([]);
      notify(t("照片已添加"));
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{c.eyebrow}</div>
          <h1>{c.title}</h1>
          <p>{c.subtitle}</p>
        </div>
        <Button
          variant="primary"
          onClick={() => openModal({ type: "entity", collection })}
        >
          <Plus size={17} />
          {c.add}
        </Button>
      </div>
      <div className="entity-toolbar">
        <span>{t("{0} 个{1}", data[collection].length, c.label)}</span>
        <div className="inline-search">
          <Search size={16} />
          <input
            aria-label={t("搜索{0}", c.label)}
            placeholder={t("搜索{0}…", c.label)}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      {rows.length ? (
        <div className="entity-grid">
          {rows.map((e) => {
            const parts = data.components.filter(
              (p) =>
                !p.archived &&
                (collection === "sources"
                  ? p.sourceId === e.id
                  : collection === "locations"
                    ? p.locationId === e.id
                    : data.movements.some(
                        (m) => m.projectId === e.id && m.componentId === p.id,
                      )),
            );
            const picture = data.attachments.find(
              (a) => a.ownerId === e.id && a.ownerType === attachmentType,
            );
            return (
              <button
                className="entity-card"
                key={e.id}
                onClick={() => {
                  setSelected(e);
                  setImages([]);
                }}
              >
                <div className={`entity-card-art ${collection}`}>
                  {picture && collection !== "locations" ? (
                    <img src={imageUrl(picture.filename)} alt={e.name} />
                  ) : (
                    <>
                      <div className="entity-art-ring" />
                      <c.icon size={43} strokeWidth={1.2} />
                    </>
                  )}
                  {e.status && (
                    <span className="entity-status">
                      {entityStatusLabel(e.status)}
                    </span>
                  )}
                </div>
                <div className="entity-card-content">
                  <div>
                    <h3>{e.name}</h3>
                    <ChevronRight size={17} />
                  </div>
                  <p>
                    {collection === "locations"
                      ? locationPath(data, e.id)
                      : e.notes || t("留一点备注，记住它的故事。")}
                  </p>
                  <div className="entity-card-meta">
                    <span>
                      <Box size={14} />
                      {t("{0} 种元件", parts.length)}
                    </span>
                    <span>
                      {collection === "locations"
                        ? t(
                            "{0} 件实物",
                            number(parts.reduce((s, p) => s + p.quantity, 0)),
                          )
                        : date(e.date || e.createdAt)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <section className="panel">
          <Empty
            icon={c.icon}
            title={search ? t("没有匹配的档案") : t("添加第一个{0}", c.label)}
            description={
              collection === "sources"
                ? t("记住元件来自哪块旧板，连续入库时自动沿用来源。")
                : collection === "locations"
                  ? t(
                      "支持“工作区 → 收纳盒 → 分格”的多层结构，按你的习惯命名。",
                    )
                  : t(
                      "为维修或 DIY 建立项目，从元件详情领用，未用完的随时退回。",
                    )
            }
            action={
              <Button
                variant="primary"
                onClick={() => openModal({ type: "entity", collection })}
              >
                <Plus size={16} />
                {c.add}
              </Button>
            }
          />
        </section>
      )}
      {current && (
        <Modal
          title={current.name}
          subtitle={
            collection === "locations"
              ? locationPath(data, current.id)
              : t("{0}档案 · {1}", c.label, date(current.createdAt))
          }
          onClose={() => setSelected(null)}
          wide
        >
          <div className="modal-body entity-detail">
            <div className="entity-detail-top">
              <span className="soft-tag">
                {current.status ? entityStatusLabel(current.status) : c.label}
              </span>
              <Button
                onClick={() =>
                  openModal({ type: "entity", entity: current, collection })
                }
              >
                <Edit3 size={14} />
                {t("编辑档案")}
              </Button>
            </div>
            {current.notes && <p className="preserve-text">{current.notes}</p>}
            {collection !== "locations" && (
              <>
                <div className="attachment-grid">
                  {attachments.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => setZoom(imageUrl(a.filename))}
                    >
                      <img src={imageUrl(a.filename)} alt={a.name} />
                    </button>
                  ))}
                </div>
                <ImageUpload images={images} onChange={setImages} />
                {images.length > 0 && (
                  <Button disabled={saving} onClick={() => void upload()}>
                    {t("保存照片")}
                  </Button>
                )}
              </>
            )}
            <div className="section-title-row">
              <h3>
                {collection === "projects" ? t("项目关联元件") : t("关联元件")}
                <span>{components.length}</span>
              </h3>
              {collection === "sources" && (
                <Button
                  variant="primary"
                  onClick={() => {
                    setSelected(null);
                    openModal({
                      type: "component",
                      quick: true,
                      entity: current,
                      collection: "sources",
                    });
                  }}
                >
                  <Plus size={15} />
                  {t("从此来源入库")}
                </Button>
              )}
            </div>
            {components.length ? (
              <div className="entity-parts">
                {components.map((p) => {
                  const used = data.movements
                    .filter(
                      (m) =>
                        m.componentId === p.id &&
                        m.projectId === current.id &&
                        ["use", "return"].includes(m.kind),
                    )
                    .reduce((s, m) => s - m.delta, 0);
                  return (
                    <div key={p.id}>
                      <button
                        onClick={() => {
                          setSelected(null);
                          openDetail(p);
                        }}
                      >
                        <strong>
                          {p.name}{" "}
                          {p.deletedAt && (
                            <small className="deleted-tag">{t("回收站")}</small>
                          )}
                        </strong>
                        <span>
                          {p.model || p.code} · {p.package}
                        </span>
                      </button>
                      <span>
                        {collection === "projects"
                          ? t("净领用 {0}", used)
                          : t("库存 {0}", p.quantity)}{" "}
                        {unitLabel(p.unit)}
                      </span>
                      {collection === "projects" && used > 0 && !p.archived && (
                        <Button
                          onClick={() => {
                            setSelected(null);
                            openModal({
                              type: "adjust",
                              component: p,
                              kind: "return",
                              entity: current,
                            });
                          }}
                        >
                          {t("退回")}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="quiet-empty">
                <c.icon size={24} />
                <p>{t("还没有关联元件。")}</p>
              </div>
            )}
          </div>
          <div className="modal-footer">
            {collection !== "projects" && (
              <Button
                variant="primary"
                onClick={() => {
                  setSelected(null);
                  navigate(
                    "inventory",
                    collection === "sources"
                      ? { sourceId: current.id }
                      : { locationId: current.id },
                  );
                }}
              >
                {t("在元件库中查看")}
                <ArrowRight size={15} />
              </Button>
            )}
            <Button onClick={() => setSelected(null)}>{t("关闭")}</Button>
          </div>
        </Modal>
      )}
      {zoom && (
        <div
          className="image-lightbox"
          role="dialog"
          aria-label={t("图片预览")}
          onClick={() => setZoom(null)}
        >
          <button aria-label={t("关闭图片")}>
            <X />
          </button>
          <img src={zoom} alt={t("放大预览")} />
        </div>
      )}
    </div>
  );
}
