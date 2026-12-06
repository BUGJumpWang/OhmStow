import { getLanguage, t } from "../i18n";
import type { Language } from "../i18n";
import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  ClipboardList,
  Database,
  Download,
  FileJson,
  FolderOpen,
  HardDrive,
  Info,
  Plus,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useApp } from "../context";
import { APP_ALIAS, APP_NAME, APP_VERSION } from "../branding";
import type { ImportPreview, RestorePreview, Snapshot } from "../types";
import { call, date, movementLabels } from "../lib";
import { Button, Empty, Field, Spinner, Modal } from "../components/ui";
interface LicenseInfo {
  projectLicense: string;
  notices: string;
  directory: string;
}
export function Dictionaries() {
  const { data, openModal, navigate } = useApp();
  const [tab, setTab] = useState<"packages" | "categories">("packages");
  const [search, setSearch] = useState("");
  const rows = data[tab]
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) =>
      a.name.localeCompare(b.name, getLanguage(), { numeric: true }),
    );
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">LITTLE DETAILS, WELL ORGANIZED</div>
          <h1>{t("封装与分类，都按你的习惯。")}</h1>
          <p>
            {t("内置常见封装，支持不断扩充。这里的类型不会生成任何虚构库存。")}
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => openModal({ type: "dictionary", dictionary: tab })}
        >
          <Plus size={17} />
          {t("添加")}
          {tab === "packages" ? t("封装") : t("分类")}
        </Button>
      </div>
      <section className="panel">
        <div className="dictionary-toolbar">
          <div className="segmented-control">
            <button
              className={tab === "packages" ? "active" : ""}
              onClick={() => setTab("packages")}
            >
              {t("封装类型")} <span>{data.packages.length}</span>
            </button>
            <button
              className={tab === "categories" ? "active" : ""}
              onClick={() => setTab("categories")}
            >
              {t("元件分类")} <span>{data.categories.length}</span>
            </button>
          </div>
          <div className="inline-search">
            <Search size={15} />
            <input
              aria-label={t("搜索字典")}
              placeholder={t("搜索类型…")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="dictionary-grid">
          {rows.map((p) => {
            const count = data.components.filter(
              (c) =>
                !c.archived &&
                (tab === "packages" ? c.package : c.category) === p.name,
            ).length;
            return (
              <button
                className="dictionary-item"
                key={p.id}
                onClick={() =>
                  navigate(
                    "inventory",
                    tab === "packages"
                      ? { package: p.name }
                      : { category: p.name },
                  )
                }
              >
                <div className="dictionary-icon">
                  <Boxes size={19} />
                </div>
                <div>
                  <strong>{p.name}</strong>
                  <span>{t("{0} 种元件", count)}</span>
                </div>
                <ArrowUpRight size={14} />
              </button>
            );
          })}
        </div>
        {!rows.length && (
          <Empty
            compact
            title={t("还没有这种类型")}
            description={t("可以随时添加你需要的封装或分类。")}
          />
        )}
      </section>
    </div>
  );
}
export function History() {
  const { data, openDetail } = useApp();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const rows = [...data.movements]
    .filter((m) => {
      const c = data.components.find((c) => c.id === m.componentId);
      return (
        (!kind || m.kind === kind) &&
        [
          c?.name,
          c?.model,
          c?.code,
          m.note,
          data.projects.find((p) => p.id === m.projectId)?.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const pages = Math.max(1, Math.ceil(rows.length / 50));
  const current = Math.min(page, pages);
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">EVERY CHANGE LEAVES A TRACE</div>
          <h1>{t("每一次流转，都记得。")}</h1>
          <p>{t("入库、取用、位置变更与检测，在这里串起完整的元件旅程。")}</p>
        </div>
        <div className="soft-tag">
          <ShieldCheck size={16} />
          {t("历史记录持续保留")}
        </div>
      </div>
      <section className="panel">
        <div className="dictionary-toolbar">
          <span className="muted">{t("{0} 条记录", rows.length)}</span>
          <div className="filter-controls">
            <select
              aria-label={t("流水类型")}
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t("全部操作")}</option>
              {Object.entries(movementLabels).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <div className="inline-search">
              <Search size={15} />
              <input
                aria-label={t("搜索库存流水")}
                placeholder={t("搜索元件或备注…")}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("时间")}</th>
                <th>{t("元件")}</th>
                <th>{t("操作")}</th>
                <th>{t("变动")}</th>
                <th>{t("变动后库存")}</th>
                <th>{t("项目 / 备注")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice((current - 1) * 50, current * 50).map((m) => {
                const c = data.components.find((c) => c.id === m.componentId);
                const note = m.note;
                return (
                  <tr key={m.id}>
                    <td className="nowrap">{date(m.createdAt, true)}</td>
                    <td>
                      <button
                        className="table-name-button"
                        onClick={() => c && openDetail(c)}
                      >
                        <strong>{c?.name}</strong>
                        <span>{c?.model || c?.code}</span>
                      </button>
                    </td>
                    <td>
                      <span className="soft-tag">
                        {movementLabels[m.kind] || m.kind}
                      </span>
                    </td>
                    <td
                      className={
                        m.delta > 0
                          ? "positive-text"
                          : m.delta < 0
                            ? "negative-text"
                            : "muted"
                      }
                    >
                      {m.delta > 0 ? "+" : ""}
                      {m.delta || "—"}
                    </td>
                    <td>{m.after}</td>
                    <td className="note-cell">
                      {m.projectId && (
                        <span className="project-pill">
                          {
                            data.projects.find((p) => p.id === m.projectId)
                              ?.name
                          }
                        </span>
                      )}
                      {note}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <Empty
            icon={ClipboardList}
            title={t("元件的旅程，从第一次入库开始")}
            description={t("所有库存变化都会自动留在这里，无需额外登记。")}
          />
        )}
        <div className="table-pagination">
          <span>{t("每页 50 条")}</span>
          <div>
            <Button
              variant="ghost"
              disabled={current <= 1}
              onClick={() => setPage(current - 1)}
            >
              {t("上一页")}
            </Button>
            <span>
              {current} / {pages}
            </span>
            <Button
              variant="ghost"
              disabled={current >= pages}
              onClick={() => setPage(current + 1)}
            >
              {t("下一页")}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
export function Settings() {
  const { data, setData, mutate, notify, setRestorePreview, setImportPreview } =
    useApp();
  const [name, setName] = useState(data.settings.name);
  const [lowStock, setLowStock] = useState(data.settings.lowStock);
  const [language, setLanguage] = useState<Language>(
    data.settings.language || getLanguage(),
  );
  const [switching, setSwitching] = useState(false);
  const [working, setWorking] = useState("");
  const [licenseInfo, setLicenseInfo] = useState<LicenseInfo | null>(null);
  async function action(kind: string) {
    if (working) return;
    setWorking(kind);
    try {
      if (kind === "save") {
        await mutate("saveSettings", {
          ...data.settings,
          name,
          lowStock,
          language,
        });
        if (language !== getLanguage()) {
          setSwitching(true);
          sessionStorage.setItem("ohmstow:language-return", "settings");
          window.location.reload();
          return;
        }
        notify(t("工作台设置已保存"));
      } else if (kind === "backup") {
        const r = await call<{ canceled?: boolean; snapshot?: Snapshot }>(
          "backup",
        );
        if (r.snapshot) setData(r.snapshot);
        if (!r.canceled) notify(t("数据库与图片已完整备份"));
      } else if (kind === "restore") {
        const r = await call<RestorePreview & { canceled?: boolean }>(
          "previewRestore",
        );
        if (!r.canceled) setRestorePreview(r);
      } else if (kind === "import") {
        const r = await call<ImportPreview & { canceled?: boolean }>(
          "previewImport",
        );
        if (!r.canceled) setImportPreview(r);
      } else if (kind === "json") {
        const r = await call<{ canceled?: boolean }>("exportJson");
        if (!r.canceled) notify(t("JSON 已导出；照片请使用完整备份"));
      } else if (kind === "folder") await call("openDataFolder");
      else if (kind === "licenses")
        setLicenseInfo(await call<LicenseInfo>("licenseInfo"));
      else if (kind === "licenseFolder") await call("openLicenseFolder");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setWorking("");
    }
  }
  return (
    <div className="page settings-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR DATA, ALWAYS YOURS</div>
          <h1>{t("安心整理，自在掌控。")}</h1>
          <p>{t("没有账号，也不需要联网。你的工作台，保存在你的电脑里。")}</p>
        </div>
        <div className="soft-tag">
          <HardDrive size={15} />
          {t("本地优先")}
        </div>
      </div>
      <div className="settings-columns">
        <div>
          <section className="panel settings-section">
            <div className="panel-heading">
              <h2>{t("我的工作台")}</h2>
              <span className="soft-tag">{t("个性设置")}</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action("save");
              }}
              className="settings-form"
            >
              <Field
                label={t("界面语言")}
                hint={t("保存后切换界面语言并重新加载，库存内容不会被翻译。")}
              >
                <select
                  value={language}
                  disabled={!!working || switching}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                >
                  <option value="zh-CN">{t("简体中文")}</option>
                  <option value="en-US">English (United States)</option>
                </select>
              </Field>
              <Field label={t("工作台名称")}>
                <input
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field
                label={t("默认低库存提醒值")}
                hint={t("用于新录入元件，已有档案可独立调整")}
              >
                <input
                  type="number"
                  required
                  min={0}
                  max={1000000000}
                  step={1}
                  value={lowStock}
                  onChange={(e) => setLowStock(Number(e.target.value))}
                />
              </Field>
              <Button
                variant="primary"
                disabled={!!working || switching}
                type="submit"
              >
                {working === "save" || switching ? (
                  <Spinner />
                ) : (
                  <Check size={16} />
                )}
                {t(switching ? "正在切换语言…" : "保存设置")}
              </Button>
            </form>
          </section>
          <section className="panel settings-section">
            <div className="panel-heading">
              <h2>{t("数据备份与恢复")}</h2>
              <ShieldCheck size={19} />
            </div>
            <div className="backup-feature">
              <div className="backup-feature-icon">
                <Database size={30} />
              </div>
              <div>
                <h3>{t("一份备份，带走整个工作台。")}</h3>
                <p>
                  {t(
                    "元件、库存流水、来源、项目、检测记录与全部照片，一起保存在 ZIP 文件里。",
                  )}
                </p>
                <span>
                  {t("上次备份：")}
                  {data.lastBackup
                    ? date(data.lastBackup, true)
                    : t("还没有备份，建议首次入库后备份")}
                </span>
              </div>
            </div>
            <div className="settings-action-row">
              <Button
                variant="primary"
                disabled={!!working}
                onClick={() => void action("backup")}
              >
                {working === "backup" ? <Spinner /> : <Download size={16} />}
                {t("完整备份")}
              </Button>
              <Button
                disabled={!!working}
                onClick={() => void action("restore")}
              >
                {working === "restore" ? <Spinner /> : <Upload size={16} />}
                {t("从备份恢复")}
              </Button>
            </div>
            <div className="notice subtle">
              <Info size={17} />
              <p>
                {t(
                  "恢复前会先预览内容，并自动备份当前数据。备份推荐另存一份到其他磁盘或移动存储设备。",
                )}
              </p>
            </div>
          </section>
        </div>
        <div>
          <section className="panel settings-section">
            <div className="panel-heading">
              <h2>{t("数据交换")}</h2>
            </div>
            <button
              className="settings-menu-item"
              disabled={!!working}
              onClick={() => void action("import")}
            >
              <div className="shortcut-icon blue">
                <Upload size={19} />
              </div>
              <div>
                <strong>{t("导入 Excel / CSV")}</strong>
                <span>{t("先预览，检查重复与字段错误")}</span>
              </div>
              <ArrowRight size={16} />
            </button>
            <button
              className="settings-menu-item"
              disabled={!!working}
              onClick={() => void action("json")}
            >
              <div className="shortcut-icon purple">
                <FileJson size={19} />
              </div>
              <div>
                <strong>{t("导出完整 JSON")}</strong>
                <span>{t("结构化数据与关联，不含图片文件")}</span>
              </div>
              <ArrowRight size={16} />
            </button>
            <div className="settings-note">
              <ArrowDownToLine size={17} />
              <p>
                {t(
                  "需要 Excel 清单？在“全部元件”中勾选记录，即可导出所选元件。",
                )}
              </p>
            </div>
          </section>
          <section className="panel settings-section">
            <div className="panel-heading">
              <h2>{t("本地数据位置")}</h2>
              <HardDrive size={18} />
            </div>
            <div className="data-path">
              <Database size={20} />
              <code>{data.dataPath}</code>
            </div>
            <div className="path-description">
              <p>
                {t("库存保存在")} <code>ohmstow.sqlite</code>
                {t("，照片保存在")} <code>attachments</code>{" "}
                {t("文件夹。桌面版数据不依赖浏览器缓存。")}
              </p>
              <p>
                {t(
                  "应用升级会沿用此目录。请通过完整备份迁移数据，避免在运行时手动移动数据库文件。",
                )}
              </p>
            </div>
            {data.lastDeletionBackup && (
              <aside
                className="settings-deletion-backup"
                aria-label={t("永久删除恢复备份")}
              >
                <ShieldCheck size={18} aria-hidden="true" />
                <div>
                  <h3>{t("最近一次永久删除前的恢复备份")}</h3>
                  <code className="deletion-backup-path">
                    {data.lastDeletionBackup}
                  </code>
                  <p>
                    {t(
                      "如需找回，请在“从备份恢复”中选择这个 ZIP；恢复会替换整个工作台，备份中的元件仍在回收站。",
                    )}
                  </p>
                </div>
              </aside>
            )}
            <Button disabled={!!working} onClick={() => void action("folder")}>
              <FolderOpen size={16} />
              {t("打开数据文件夹")}
            </Button>
          </section>
          <div className="version-note">
            <div className="brand-mark small">
              <Boxes size={20} />
            </div>
            <p className="version-identity">
              <strong>
                {APP_NAME} · {APP_ALIAS}
              </strong>
              <span>
                {t("电子拆件库存管理 · v")}
                {APP_VERSION}
              </span>
            </p>
            <div
              className="designer-signature"
              aria-label="Designed By BUGJumpWang"
            >
              <span className="designer-signature-intro">Designed By</span>
              <strong className="designer-signature-name">BUGJumpWang</strong>
              <svg viewBox="0 0 160 14" fill="none" aria-hidden="true">
                <path
                  d="M3 9C33 2 82 2 153 6M66 11C93 7 125 6 158 7"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
          <div className="settings-license-link">
            <Button
              variant="ghost"
              disabled={
                !!working &&
                working !== "licenses" &&
                working !== "licenseFolder"
              }
              aria-busy={working === "licenses"}
              onClick={() => void action("licenses")}
            >
              {t("MIT 开源 · 许可与第三方声明")}
            </Button>
          </div>
        </div>
      </div>
      {licenseInfo && (
        <Modal
          title={t("开源许可与第三方声明")}
          className="license-dialog"
          wide
          onClose={() => setLicenseInfo(null)}
        >
          <div className="modal-body">
            <p className="license-summary">
              {t(
                "本项目代码使用 MIT，允许使用、修改、再发布和商用；再发布应保留版权与许可声明。第三方库、字体及图标仍按各自许可证分发，不被改授 MIT。",
              )}
            </p>
            <details open>
              <summary>{t("本项目 MIT License")}</summary>
              <pre className="license-text">{licenseInfo.projectLicense}</pre>
            </details>
            <details>
              <summary>{t("第三方依赖与素材来源")}</summary>
              <pre className="license-text">{licenseInfo.notices}</pre>
            </details>
            <p className="license-directory">
              {t("完整版权文本与校验清单随程序离线提供：")}
              <br />
              {licenseInfo.directory}
              <br />
              {t(
                "设计署名不代表第三方作品归属，也不增加超出 MIT 的强制界面展示要求。",
              )}
            </p>
          </div>
          <div className="modal-footer">
            <Button
              disabled={!!working}
              onClick={() => void action("licenseFolder")}
            >
              {t("打开完整许可目录")}
            </Button>
            <Button variant="primary" onClick={() => setLicenseInfo(null)}>
              {t("关闭")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
