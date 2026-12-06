import { getLanguage, t, unitLabel } from "../i18n";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  CheckCheck,
  ChevronRight,
  CircuitBoard,
  Clock3,
  Cpu,
  FolderKanban,
  MapPin,
  Plus,
  ScanLine,
  Sparkles,
  TestTubeDiagonal,
} from "lucide-react";
import { useApp } from "../context";
import { APP_ALIAS } from "../branding";
import {
  Badge,
  Button,
  ComponentAvatar,
  Empty,
  LocationLabel,
  SectionLink,
} from "../components/ui";
import { date, locationPath, movementLabels, number } from "../lib";
export default function Overview() {
  const { data, openModal, navigate, openDetail } = useApp();
  const live = data.components.filter((c) => !c.archived && !c.deletedAt);
  const total = live.reduce((s, c) => s + c.quantity, 0);
  const unknown = live.filter((c) => c.status === "unknown").length;
  const untested = live.filter((c) =>
    ["untested", "retest", "suspect"].includes(c.status),
  ).length;
  const available = live.filter((c) => c.status === "available").length;
  const recent = [...live]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const movements = [...data.movements]
    .filter((m) => m.delta !== 0)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);
  const stats = [
    {
      label: t("元件档案"),
      value: live.length,
      unit: t("种"),
      sub: t("共 {0} 件实物", number(total)),
      icon: Cpu,
      color: "blue",
      filter: {},
    },
    {
      label: t("等待识别"),
      value: unknown,
      unit: t("种"),
      sub: t("给未知元件一个名字"),
      icon: ScanLine,
      color: "amber",
      filter: { status: "unknown" },
    },
    {
      label: t("等待检测"),
      value: untested,
      unit: t("种"),
      sub: t("确认状态，放心使用"),
      icon: TestTubeDiagonal,
      color: "purple",
      filter: { status: "untested,retest,suspect" },
    },
    {
      label: t("已确认可用"),
      value: available,
      unit: t("种"),
      sub: t("随时开启下一个项目"),
      icon: CheckCheck,
      color: "green",
      filter: { status: "available" },
    },
  ];
  return (
    <div className="page overview-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR LITTLE ELECTRONICS LAB</div>
          <h1>
            {t("每一颗元件，都有新可能")}
            <span className="heading-dot">.</span>
          </h1>
          <p>{t("把拆下来的小零件，整理成触手可及的灵感。")}</p>
        </div>
        <div className="date-pill">
          <Clock3 size={15} />
          {new Date().toLocaleDateString(getLanguage(), {
            month: "long",
            day: "numeric",
            weekday: "long",
          })}
        </div>
      </div>
      <section className="welcome-banner">
        <div className="banner-grid" />
        <div className="banner-content">
          <div className="banner-tag">
            <span />
            {t("从旧电路，到新创造")}
          </div>
          <h2>
            {t("你的电子宝藏，")}
            <br />
            {t("从这里井井有条。")}
          </h2>
          <p>{t("随手记录 · 轻松找到 · 再次派上用场")}</p>
          <div className="banner-actions">
            <Button
              variant="primary"
              onClick={() => openModal({ type: "component", quick: true })}
            >
              <Plus size={18} />
              {t("快速入库")}
              <ArrowRight size={16} />
            </Button>
            <button
              className="banner-link"
              onClick={() => navigate("inventory")}
            >
              {t("浏览我的元件")}
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="chip-scene" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="floating-label label-top">
            <span className="online-dot" />
            {t("每一颗，都值得被发现")}
          </div>
          <div className="chip-platform" />
          <div className="hero-chip">
            <div className="chip-pin-row left">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            <div className="chip-pin-row right">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            <div className="chip-inner">
              <Cpu size={49} strokeWidth={1.2} />
              <span>{APP_ALIAS}</span>
              <small>A NEW POSSIBILITY</small>
              <i />
            </div>
          </div>
          <div className="float-mini mini-one">
            <CircuitBoard size={25} />
          </div>
          <div className="float-mini mini-two">
            <Box size={23} />
          </div>
          <div className="floating-label label-bottom">
            <Sparkles size={14} />
            {t("为灵感留一点库存")}
          </div>
        </div>
      </section>
      <section className="stats-grid">
        {stats.map((s) => (
          <button
            className={`stat-card ${s.color}`}
            key={s.label}
            onClick={() => navigate("inventory", s.filter)}
          >
            <div className="stat-top">
              <span>{s.label}</span>
              <div className="stat-icon">
                <s.icon size={20} />
              </div>
            </div>
            <div className="stat-value">
              {number(s.value)}
              <small>{s.unit}</small>
              <ArrowUpRight size={16} />
            </div>
            <div className="stat-sub">
              <span className="tiny-dot" />
              {s.sub}
            </div>
          </button>
        ))}
      </section>
      <div className="dashboard-columns">
        <section className="panel recent-panel">
          <div className="panel-heading">
            <div>
              <h2>
                <span className="section-indicator" />
                {t("最近整理的元件")}
              </h2>
              <p>{t("让每一次整理，都留下一点进展。")}</p>
            </div>
            <SectionLink onClick={() => navigate("inventory")}>
              {t("查看全部")}
            </SectionLink>
          </div>
          {recent.length ? (
            <div className="recent-list">
              {recent.map((c) => (
                <button
                  className="recent-item"
                  key={c.id}
                  onClick={() => openDetail(c)}
                >
                  <ComponentAvatar component={c} />
                  <div className="recent-name">
                    <strong>{c.name}</strong>
                    <span>
                      {c.model || c.code} · {c.package}
                    </span>
                  </div>
                  <Badge status={c.status} />
                  <div className="recent-quantity">
                    <strong>{number(c.quantity)}</strong>
                    <small>{unitLabel(c.unit)}</small>
                  </div>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          ) : (
            <Empty
              icon={Cpu}
              title={t("你的元件库，等待第一颗宝藏")}
              description={t("知道型号，或只有一张照片，都可以先记下来。")}
              action={
                <Button
                  onClick={() => openModal({ type: "component", quick: true })}
                >
                  <Plus size={16} />
                  {t("记录第一个元件")}
                </Button>
              }
            />
          )}
          <div className="panel-bottom">
            <span>
              <span className="online-dot" />
              {t("本地数据库已就绪")}
            </span>
            <span>{t("{0} 条真实记录", live.length)}</span>
          </div>
        </section>
        <div className="dashboard-side">
          <section className="panel quick-panel">
            <div className="panel-heading">
              <h2>{t("工作台捷径")}</h2>
              <Sparkles size={17} />
            </div>
            {[
              {
                icon: CircuitBoard,
                title: t("从一块旧板开始"),
                sub: t("建立来源，拆件连续记录"),
                view: "sources" as const,
                color: "blue",
              },
              {
                icon: MapPin,
                title: t("给元件找个家"),
                sub: t("收纳盒、抽屉、每一小格"),
                view: "locations" as const,
                color: "purple",
              },
              {
                icon: FolderKanban,
                title: t("开启一个新项目"),
                sub: t("领用和退回，去向有迹可循"),
                view: "projects" as const,
                color: "green",
              },
            ].map((item) => (
              <button
                className="shortcut-item"
                onClick={() => navigate(item.view)}
                key={item.title}
              >
                <div className={`shortcut-icon ${item.color}`}>
                  <item.icon size={19} />
                </div>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.sub}</span>
                </div>
                <ChevronRight size={15} />
              </button>
            ))}
          </section>
          <section className="gentle-note">
            <div className="note-icon">
              <Sparkles size={20} />
            </div>
            <div>
              <strong>{t("不用一次整理完美")}</strong>
              <p>{t("先记下丝印和位置，型号与测试结果，之后再慢慢补齐。")}</p>
            </div>
          </section>
        </div>
      </div>
      <div className="dashboard-columns lower-row">
        <section className="panel movement-panel">
          <div className="panel-heading">
            <h2>
              <span className="section-indicator green" />
              {t("最近库存动态")}
            </h2>
            <SectionLink onClick={() => navigate("history")}>
              {t("全部流水")}
            </SectionLink>
          </div>
          {movements.length ? (
            <div className="movement-list">
              {movements.map((m) => {
                const c = data.components.find((c) => c.id === m.componentId);
                return (
                  <button
                    key={m.id}
                    onClick={() => c && openDetail(c)}
                    className="movement-item"
                  >
                    <div
                      className={`movement-icon ${m.delta > 0 ? "positive" : "negative"}`}
                    >
                      {m.delta > 0 ? (
                        <ArrowDownLeft size={17} />
                      ) : (
                        <ArrowUpRight size={17} />
                      )}
                    </div>
                    <div>
                      <strong>{c?.name || t("元件")}</strong>
                      <span>
                        {movementLabels[m.kind]} · {date(m.createdAt, true)}
                      </span>
                    </div>
                    <b className={m.delta > 0 ? "positive-text" : "muted"}>
                      {m.delta > 0 ? "+" : ""}
                      {m.delta}
                    </b>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="quiet-empty">
              <Clock3 size={22} />
              <p>{t("入库、取用、项目领用都会记录在这里。")}</p>
            </div>
          )}
        </section>
        <section className="panel storage-panel">
          <div className="panel-heading">
            <h2>{t("我的收纳角落")}</h2>
            <SectionLink onClick={() => navigate("locations")}>
              {t("管理位置")}
            </SectionLink>
          </div>
          {data.locations.length ? (
            <div className="storage-preview">
              {data.locations.slice(0, 3).map((l) => (
                <button
                  key={l.id}
                  onClick={() => navigate("inventory", { locationId: l.id })}
                >
                  <div className="storage-box">
                    <Box size={22} />
                  </div>
                  <LocationLabel>{locationPath(data, l.id)}</LocationLabel>
                  <small>
                    {t(
                      "{0} 种元件",
                      live.filter((c) => c.locationId === l.id).length,
                    )}
                  </small>
                </button>
              ))}
            </div>
          ) : (
            <div className="quiet-empty">
              <MapPin size={22} />
              <p>{t("定义收纳位置，下次一找就到。")}</p>
              <button
                className="text-link"
                onClick={() =>
                  openModal({ type: "entity", collection: "locations" })
                }
              >
                {t("添加第一个位置")}
                <Plus size={13} />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
