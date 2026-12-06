import { getLanguage, t } from "./i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Cloud,
  Command,
  Cpu,
  Database,
  Download,
  FolderKanban,
  HardDrive,
  LayoutDashboard,
  MapPin,
  Search,
  Settings2,
  TestTubeDiagonal,
  Upload,
  X,
} from "lucide-react";
import { AppContext } from "./context";
import { APP_ALIAS, APP_NAME, APP_VERSION } from "./branding";
import type {
  Component,
  Filter,
  ImportPreview,
  ModalState,
  RestorePreview,
  Snapshot,
  View,
} from "./types";
import { call, emptyFilter } from "./lib";
import { Button, Modal, Spinner } from "./components/ui";
import Overview from "./views/Overview";
import Inventory from "./views/Inventory";
import Entities from "./views/Entities";
import { Dictionaries, History, Settings } from "./views/Management";
import Forms from "./components/Forms";
import Detail from "./components/Detail";
const nav = [
  { id: "overview", label: t("工作台总览"), icon: LayoutDashboard },
  { id: "inventory", label: t("全部元件"), icon: Cpu },
  { id: "tests", label: t("检测工作台"), icon: TestTubeDiagonal },
  { id: "sources", label: t("来源板卡"), icon: LayersIcon },
  { id: "locations", label: t("收纳位置"), icon: MapPin },
  { id: "projects", label: t("我的项目"), icon: FolderKanban },
] as const;
function LayersIcon({ size = 20 }: { size?: number }) {
  return <Boxes size={size} />;
}
const titles: Record<View, string> = {
  overview: t("工作台总览"),
  inventory: t("全部元件"),
  tests: t("检测工作台"),
  sources: t("来源板卡"),
  locations: t("收纳位置"),
  projects: t("我的项目"),
  packages: t("封装与分类"),
  history: t("库存流水"),
  settings: t("数据与设置"),
};
export default function App() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>(() => {
    const returnToSettings =
      sessionStorage.getItem("ohmstow:language-return") === "settings";
    return returnToSettings ? "settings" : "overview";
  });
  const [filter, setFilter] = useState<Filter>({ ...emptyFilter });
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalState | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(
    null,
  );
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(
    null,
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [help, setHelp] = useState(false);
  const notify = useCallback((message: string, error = false) => {
    setToast({ message, error });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), error ? 7000 : 4000);
  }, []);
  const mutate = useCallback(async (action: string, payload?: unknown) => {
    setBusy(true);
    try {
      const next = await call<Snapshot>(action, payload);
      setData(next);
      return next;
    } finally {
      setBusy(false);
    }
  }, []);
  const navigate = useCallback(
    (target: View, filters: Partial<Filter> = {}) => {
      setView(target);
      setFilter({
        ...emptyFilter,
        ...(target === "tests"
          ? { status: "unknown,untested,retest,suspect" }
          : {}),
        ...filters,
      });
      setSearch("");
    },
    [],
  );
  const openModal = useCallback((m: ModalState) => setModal(m), []);
  const closeModal = useCallback(() => setModal(null), []);
  const openDetail = useCallback((c: Component) => setDetailId(c.id), []);
  useEffect(() => {
    sessionStorage.removeItem("ohmstow:language-return");
    void call<Snapshot>("snapshot")
      .then((snapshot) => {
        setData(snapshot);
        if (sessionStorage.getItem("ohmstow:restore-complete")) {
          sessionStorage.removeItem("ohmstow:restore-complete");
          notify(
            t("恢复完成。恢复前的数据已自动备份到数据目录的 recovery 文件夹"),
          );
        }
      })
      .catch((e) => setError(e.message));
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        document.querySelector(
          ".camera-dialog, .deletion-dialog, .license-dialog",
        )
      )
        return;
      const editing = ["INPUT", "TEXTAREA", "SELECT"].includes(
        (e.target as HTMLElement)?.tagName,
      );
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setModal({ type: "component", quick: true });
      }
      if (e.key === "Escape" && !modal && !editing) setDetailId(null);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [modal]);
  async function backup() {
    setBusy(true);
    try {
      const result = await call<{
        canceled?: boolean;
        path?: string;
        snapshot?: Snapshot;
      }>("backup");
      if (result.snapshot) setData(result.snapshot);
      if (!result.canceled) notify(t("完整备份已保存，数据库和照片都在里面"));
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function executeImport() {
    if (!importPreview) return;
    setBusy(true);
    try {
      const result = await call<{ snapshot: Snapshot; count: number }>(
        "import",
        { token: importPreview.token },
      );
      setData(result.snapshot);
      setImportPreview(null);
      navigate("inventory");
      notify(t("已导入 {0} 条元件记录", result.count));
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function executeRestore() {
    if (!restorePreview) return;
    setBusy(true);
    try {
      const result = await call<{ snapshot: Snapshot; rollbackPath: string }>(
        "restore",
        { token: restorePreview.token },
      );
      setData(result.snapshot);
      if (result.snapshot.settings.language !== getLanguage()) {
        sessionStorage.setItem("ohmstow:restore-complete", "1");
        window.location.reload();
        return;
      }
      setRestorePreview(null);
      setDetailId(null);
      navigate("overview");
      notify(t("恢复完成。恢复前的数据已自动备份到数据目录的 recovery 文件夹"));
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <div className="startup-screen">
        <div className="brand-mark">
          <Cpu size={27} />
        </div>
        <h1>
          {APP_NAME}
          <span>{APP_ALIAS}</span>
        </h1>
        {error ? (
          <>
            <p>{error}</p>
            <Button variant="primary" onClick={() => location.reload()}>
              {t("重新连接")}
            </Button>
          </>
        ) : (
          <>
            <Spinner />
            <p>{t("正在打开你的电子工作台…")}</p>
          </>
        )}
      </div>
    );
  const live = data.components.filter((c) => !c.archived && !c.deletedAt);
  const waiting = live.filter((c) =>
    ["unknown", "untested", "retest", "suspect"].includes(c.status),
  ).length;
  const detail = data.components.find((c) => c.id === detailId);
  return (
    <AppContext.Provider
      value={{
        data,
        setData,
        mutate,
        notify,
        openModal,
        closeModal,
        openDetail,
        closeDetail: () => setDetailId(null),
        navigate,
        setImportPreview,
        setRestorePreview,
        busy,
      }}
    >
      <div className="app-shell">
        <aside className="sidebar">
          <button className="brand" onClick={() => navigate("overview")}>
            <div className="brand-mark">
              <Cpu size={27} />
            </div>
            <div>
              <strong>
                {APP_NAME}
                <span className="brand-dot">.</span>
              </strong>
              <span>{APP_ALIAS}</span>
            </div>
          </button>
          <div className="workspace-tag">
            <span className="online-dot" />
            <span>{data.settings.name}</span>
            <HardDrive size={12} />
          </div>
          <p className="nav-caption">{t("我的工作空间")}</p>
          <nav aria-label={t("主导航")}>
            {nav.map((n) => (
              <button
                key={n.id}
                className={`nav-item ${view === n.id ? "active" : ""}`}
                aria-label={n.label}
                title={n.label}
                onClick={() => navigate(n.id)}
              >
                <n.icon size={19} />
                <span>{n.label}</span>
                {n.id === "inventory" && live.length > 0 && (
                  <em>{live.length}</em>
                )}
                {n.id === "tests" && waiting > 0 && (
                  <em className="nav-dot-count">{waiting}</em>
                )}
              </button>
            ))}
          </nav>
          <div className="nav-divider" />
          <p className="nav-caption">{t("资料与管理")}</p>
          <nav>
            {[
              { id: "packages", label: t("封装与分类"), icon: Boxes },
              { id: "history", label: t("库存流水"), icon: ClipboardList },
              { id: "settings", label: t("数据与设置"), icon: Settings2 },
            ].map((n) => (
              <button
                key={n.id}
                className={`nav-item ${view === n.id ? "active" : ""}`}
                aria-label={n.label}
                title={n.label}
                onClick={() => navigate(n.id as View)}
              >
                <n.icon size={19} />
                <span>{n.label}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="local-card">
              <div className="local-card-icon">
                <Database size={20} />
                <span />
              </div>
              <div>
                <strong>{t("每一颗，都有迹可循")}</strong>
                <p>{t("本地保存，离线也能安心使用。")}</p>
              </div>
              <button onClick={() => void backup()} disabled={busy}>
                <Download size={14} />
                {t("备份工作台")}
                <ArrowUpRight size={14} />
              </button>
            </div>
            <button className="help-button" onClick={() => setHelp(true)}>
              <CircleHelp size={16} />
              {t("使用小贴士")}
              <span>v{APP_VERSION}</span>
            </button>
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <div className="breadcrumb">
              <span>{t("工作空间")}</span>
              <ChevronRight size={13} />
              <strong>{titles[view]}</strong>
            </div>
            <div className="global-search">
              <Search size={16} />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (!["inventory", "tests"].includes(view)) {
                    setView("inventory");
                    setFilter({ ...emptyFilter });
                  }
                }}
                placeholder={t("搜索型号、丝印、来源、位置…")}
                aria-label={t("全局搜索")}
              />
              {search ? (
                <button
                  aria-label={t("清除搜索")}
                  onClick={() => setSearch("")}
                >
                  <X size={14} />
                </button>
              ) : (
                <kbd>Ctrl K</kbd>
              )}
            </div>
            <div className="topbar-right">
              <span className="local-indicator">
                {busy ? <Spinner /> : <span className="online-dot" />}
                {busy ? t("正在保存") : t("本地已连接")}
              </span>
              <div className="avatar">{APP_NAME.slice(0, 1)}</div>
            </div>
          </header>
          <main className="main-content" key={view}>
            {view === "overview" && <Overview />}
            {["inventory", "tests"].includes(view) && (
              <Inventory
                search={search}
                clearSearch={() => setSearch("")}
                filter={filter}
                setFilter={setFilter}
                testing={view === "tests"}
              />
            )}
            {["sources", "locations", "projects"].includes(view) && (
              <Entities
                collection={view as "sources" | "locations" | "projects"}
              />
            )}
            {view === "packages" && <Dictionaries />}
            {view === "history" && <History />}
            {view === "settings" && <Settings />}
            <footer className="app-footer">
              <span>
                <span className="mini-brand">
                  <Cpu size={13} />
                </span>
                {t("让旧电路，开启新的可能。")}
              </span>
              <span>
                <HardDrive size={12} />
                {t("数据仅保存在这台电脑")}
              </span>
            </footer>
          </main>
        </div>
      </div>
      {detail && (
        <Detail component={detail} onClose={() => setDetailId(null)} />
      )}
      {modal && <Forms modal={modal} />}
      {toast && (
        <div className={`toast ${toast.error ? "error" : ""}`} role="status">
          {toast.error ? <CircleHelp size={19} /> : <CheckCircle2 size={19} />}
          <span>{toast.message}</span>
          <button aria-label={t("关闭提示")} onClick={() => setToast(null)}>
            <X size={15} />
          </button>
        </div>
      )}
      {help && (
        <Modal
          title={t("让工作台更顺手")}
          subtitle={t("从一颗未知元件开始，慢慢建立你的元件库。")}
          onClose={() => setHelp(false)}
        >
          <div className="modal-body help-content">
            <div>
              <Command />
              <p>
                <strong>{t("随时搜索")}</strong>
                <span>{t("Ctrl + K 聚焦搜索；Alt + N 打开快速入库。")}</span>
              </p>
            </div>
            <div>
              <Cpu />
              <p>
                <strong>{t("信息不全，也可以先记")}</strong>
                <span>
                  {t(
                    "只填丝印、型号或临时名称即可。选择“保存并继续”会沿用来源和位置。",
                  )}
                </span>
              </p>
            </div>
            <div>
              <ArrowDownToLine />
              <p>
                <strong>{t("选中就能导出 Excel")}</strong>
                <span>
                  {t(
                    "在元件列表勾选记录，点击“导出 Excel”，也可以在详情中单独导出。",
                  )}
                </span>
              </p>
            </div>
            <div>
              <Cloud />
              <p>
                <strong>{t("给数据留一份备份")}</strong>
                <span>
                  {t(
                    "完整备份包含数据库和全部照片；JSON 和表格用于交换数据。数据与设置中可查看保存位置。",
                  )}
                </span>
              </p>
            </div>
          </div>
          <div className="modal-footer">
            <Button variant="primary" onClick={() => setHelp(false)}>
              {t("开始整理")}
              <ArrowRight size={16} />
            </Button>
          </div>
        </Modal>
      )}
      {importPreview && (
        <Modal
          title={t("确认导入表格")}
          subtitle={t(
            "仅新增记录；已有库存不会被覆盖。错误行将跳过，新记录重新分配编号。",
          )}
          onClose={() => {
            if (!busy) setImportPreview(null);
          }}
          wide
        >
          <div className="modal-body">
            <div className="import-summary">
              <span>
                <Check size={17} />
                {t("{0} 行可导入", importPreview.valid)}
              </span>
              <span>{t("{0} 行需修正", importPreview.invalid)}</span>
            </div>
            <div className="preview-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t("行号")}</th>
                    <th>{t("名称 / 型号")}</th>
                    <th>{t("封装")}</th>
                    <th>{t("数量")}</th>
                    <th>{t("检查结果")}</th>
                  </tr>
                </thead>
                <tbody>
                  {importPreview.rows.slice(0, 200).map((r) => (
                    <tr key={r.row}>
                      <td>{r.row}</td>
                      <td>
                        {r.data.name}
                        <small className="cell-sub">{r.data.model}</small>
                      </td>
                      <td>{r.data.package}</td>
                      <td>{r.data.quantity}</td>
                      <td>
                        {r.errors.length ? (
                          <span className="error-text">
                            {r.errors.join("；")}
                          </span>
                        ) : r.warnings.length ? (
                          <span className="warning-text">
                            {r.warnings.join("；")}
                          </span>
                        ) : (
                          <span className="success-text">{t("可以导入")}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {importPreview.rows.length > 200 && (
              <p className="muted">
                {t("预览前 200 行，将导入全部通过检查的行。")}
              </p>
            )}
          </div>
          <div className="modal-footer">
            <Button disabled={busy} onClick={() => setImportPreview(null)}>
              {t("取消")}
            </Button>
            <Button
              variant="primary"
              disabled={busy || !importPreview.valid}
              onClick={() => void executeImport()}
            >
              {busy ? <Spinner /> : <Upload size={16} />}
              {t("导入")} {t("{0} 条记录", importPreview.valid)}
            </Button>
          </div>
        </Modal>
      )}
      {restorePreview && (
        <Modal
          title={t("从完整备份恢复")}
          subtitle={t(
            "恢复将替换当前工作台。操作前会自动保留一份当前数据的完整备份。",
          )}
          onClose={() => {
            if (!busy) setRestorePreview(null);
          }}
        >
          <div className="modal-body">
            <div className="notice warning">
              <Archive size={20} />
              <p>
                {t(
                  "请核对备份内容。恢复后可在数据目录的 recovery 文件夹找到恢复前的备份。",
                )}
              </p>
            </div>
            <div className="restore-stats">
              {[
                [t("元件"), restorePreview.summary.components],
                [t("来源"), restorePreview.summary.sources],
                [t("位置"), restorePreview.summary.locations],
                [t("项目"), restorePreview.summary.projects],
                [t("检测记录"), restorePreview.summary.tests],
                [t("图片"), restorePreview.summary.attachments],
              ].map(([label, n]) => (
                <div key={label}>
                  <strong>{n}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <p className="muted">
              {t("备份时间：")}
              {new Date(restorePreview.summary.createdAt).toLocaleString(
                getLanguage(),
              )}
            </p>
          </div>
          <div className="modal-footer">
            <Button disabled={busy} onClick={() => setRestorePreview(null)}>
              {t("取消")}
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void executeRestore()}
            >
              {busy ? <Spinner /> : <Download size={16} />}
              {t("确认替换并恢复")}
            </Button>
          </div>
        </Modal>
      )}
    </AppContext.Provider>
  );
}
