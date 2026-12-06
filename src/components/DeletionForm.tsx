import { t, unitLabel } from "../i18n";
import { useState } from "react";
import {
  Archive,
  CheckCircle2,
  FolderOpen,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useApp } from "../context";
import { call, number } from "../lib";
import type { ModalState, Snapshot } from "../types";
import { Button, Field, Modal, Spinner } from "./ui";
import "../deletion.css";

export default function DeletionForm({ modal }: { modal: ModalState }) {
  const { data, mutate, setData, closeModal, closeDetail, notify } = useApp();
  const [targets] = useState(() => {
    const ids = new Set(
      modal.ids || (modal.component ? [modal.component.id] : []),
    );
    return data.components.filter((c) => ids.has(c.id));
  });
  const recovering = modal.kind === "recover";
  const permanent = modal.kind === "purge";
  const [confirmation, setConfirmation] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{
    backupPath: string;
    cleanupPending: number;
  } | null>(null);
  const targetIds = new Set(targets.map((c) => c.id));
  const testIds = new Set(
    data.tests.filter((t) => targetIds.has(t.componentId)).map((t) => t.id),
  );
  const photos = data.attachments.filter(
    (a) =>
      (a.ownerType === "component" && targetIds.has(a.ownerId)) ||
      (a.ownerType === "test" && testIds.has(a.ownerId)),
  ).length;
  const movements = data.movements.filter((m) => targetIds.has(m.componentId));
  const projects = new Set(
    movements.filter((m) => m.projectId).map((m) => m.projectId),
  );
  const total = targets.reduce((sum, c) => sum + c.quantity, 0);
  const archived = targets.filter((c) => c.archivedBeforeDelete).length;
  const canExecute =
    targets.length > 0 &&
    (!permanent ||
      (targets.length === 1 &&
        targets[0].deletedAt &&
        understood &&
        confirmation === targets[0].code));

  async function execute() {
    if (!canExecute || saving) return;
    setSaving(true);
    setError("");
    try {
      if (permanent) {
        const result = await call<{
          snapshot: Snapshot;
          backupPath: string;
          cleanupPending: number;
        }>("permanentlyDeleteComponent", { id: targets[0].id, confirmation });
        setData(result.snapshot);
        closeDetail();
        setDone({
          backupPath: result.backupPath,
          cleanupPending: result.cleanupPending,
        });
      } else {
        await mutate(recovering ? "recoverComponents" : "trashComponents", {
          ids: targets.map((c) => c.id),
        });
        closeDetail();
        closeModal();
        notify(
          recovering
            ? t("已恢复 {0} 项元件", targets.length) +
                (archived
                  ? t("，其中 {0} 项回到归档列表", archived)
                  : t("，照片与历史记录完整保留"))
            : t("已将 {0} 项元件移入回收站，可随时恢复", targets.length),
        );
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function openFolder() {
    try {
      await call("openDataFolder");
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  const title = done
    ? t("永久删除已完成")
    : permanent
      ? t("永久删除这个元件？")
      : recovering
        ? t("从回收站恢复元件？")
        : t("删除元件到回收站？");
  return (
    <Modal
      className="deletion-dialog"
      title={title}
      subtitle={
        targets.length === 1
          ? targets[0].name + " · " + targets[0].code
          : t("本次操作 {0} 项元件", targets.length)
      }
      onClose={() => {
        if (!saving) closeModal();
      }}
    >
      <div className="modal-body deletion-body">
        {done ? (
          <>
            <div className="deletion-notice success">
              <CheckCircle2 size={26} />
              <div>
                <h3>{t("元件及关联记录已永久移除")}</h3>
                <p>
                  {t(
                    "回收站内无法再恢复。删除前的完整工作台备份已保存到本地。",
                  )}
                </p>
              </div>
            </div>
            <Field label={t("删除前恢复备份")}>
              <textarea readOnly value={done.backupPath} rows={3} />
            </Field>
            <p className="deletion-help">
              {t(
                "需要找回时，请到“数据与设置 → 恢复备份”选择这个 ZIP。恢复会替换整个工作台，并自动备份恢复前的数据；请先另存后续新增内容。",
              )}
            </p>
            {done.cleanupPending > 0 && (
              <div className="deletion-notice warning" role="alert">
                <TriangleAlert size={20} />
                <p>
                  {t(
                    "有 {0} 个图片文件因占用或权限未能清理。元件记录已删除，恢复备份仍保留；这不是对磁盘历史副本的安全擦除。",
                    done.cleanupPending,
                  )}
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className={"deletion-notice " + (permanent ? "warning" : "")}>
              {permanent ? (
                <TriangleAlert size={26} />
              ) : recovering ? (
                <RotateCcw size={26} />
              ) : (
                <Trash2 size={26} />
              )}
              <div>
                <h3>
                  {permanent
                    ? t("无法在回收站撤销，请仔细确认")
                    : recovering
                      ? t("恢复原来的档案和关联")
                      : t("先移入回收站，给误删留一步后路")}
                </h3>
                <p>
                  {permanent
                    ? t(
                        "会删除元件、全部检测记录、库存 / 项目流转和专属照片；来源板卡、位置与项目档案本身不会删除。",
                      )
                    : recovering
                      ? t(
                          "型号、数量、状态、来源、位置、检测和照片原样保留。删除前已归档的元件会回到归档列表。",
                        )
                      : t(
                          "元件将从日常库存、搜索和待测队列移除，不扣减或清零数量；照片、检测和流转记录仍保留，可在回收站恢复。",
                        )}
                </p>
              </div>
            </div>
            <ul className="deletion-targets" aria-label={t("本次操作的元件")}>
              {targets.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <div>
                    <strong>{c.name}</strong>
                    <code>{c.code}</code>
                  </div>
                  <span>
                    {number(c.quantity)} {unitLabel(c.unit)}
                    {c.archivedBeforeDelete || (!c.deletedAt && c.archived)
                      ? t(" · 原已归档")
                      : ""}
                  </span>
                </li>
              ))}
              {targets.length > 6 && (
                <li className="deletion-more">
                  {t(
                    "另有 {0} 项，共 {1} 项",
                    targets.length - 6,
                    targets.length,
                  )}
                </li>
              )}
            </ul>
            <div className="deletion-summary">
              <span>{t("{0} 件记录库存", number(total))}</span>
              <span>{t("{0} 次检测", testIds.size)}</span>
              <span>{t("{0} 张照片", photos)}</span>
              <span>{t("{0} 条流转记录", movements.length)}</span>
            </div>
            {permanent && projects.size > 0 && (
              <div className="deletion-project-warning">
                <FolderOpen size={17} />
                <p>
                  {t(
                    "涉及 {0} 个项目。永久删除后，这些项目里对应元件的领用 / 退回历史和关联会消失，不会自动返还实物库存。",
                    projects.size,
                  )}
                </p>
              </div>
            )}
            {permanent ? (
              <>
                <div className="deletion-backup-hint">
                  <ShieldCheck size={18} />
                  <p>
                    {t(
                      "先自动生成完整 ZIP 到本地 recovery 文件夹，再执行删除；备份失败则不删除。备份包含被删除的照片和数据，不会自动清除，也不属于安全擦除。",
                    )}
                  </p>
                </div>
                <Field
                  label={t("输入元件编号 {0} 确认", targets[0]?.code || "")}
                >
                  <input
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={targets[0]?.code || ""}
                    disabled={saving}
                  />
                </Field>
                <label className="deletion-ack">
                  <input
                    type="checkbox"
                    checked={understood}
                    onChange={(e) => setUnderstood(e.target.checked)}
                    disabled={saving}
                  />
                  <span>
                    {t(
                      "我已了解：元件、检测、流转记录及专属照片将永久移除，只能通过删除前备份找回。",
                    )}
                  </span>
                </label>
              </>
            ) : recovering && archived > 0 ? (
              <p className="deletion-help">
                <Archive size={14} />{" "}
                {t(
                  "本次有 {0} 项将恢复到“归档”，其余恢复到正常元件列表。",
                  archived,
                )}
              </p>
            ) : (
              <p className="deletion-help">
                <ShieldCheck size={14} />{" "}
                {recovering
                  ? t("恢复会留下操作记录，不改变库存数量。")
                  : t(
                      "这不是永久删除；之后仍需在回收站单独确认，才会彻底移除。",
                    )}
              </p>
            )}
            {saving && permanent && (
              <p className="deletion-progress" role="status">
                {t("正在备份并删除，请不要关闭程序。图库较大时需要稍等。")}
              </p>
            )}
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
          </>
        )}
      </div>
      <div className="modal-footer deletion-footer">
        {done ? (
          <>
            <Button onClick={() => void openFolder()}>
              <FolderOpen size={16} />
              {t("打开数据目录")}
            </Button>
            <Button variant="primary" onClick={closeModal}>
              {t("完成")}
            </Button>
          </>
        ) : (
          <>
            <Button disabled={saving} onClick={closeModal}>
              {t("取消")}
            </Button>
            <Button
              variant={recovering ? "primary" : "danger"}
              disabled={saving || !canExecute}
              onClick={() => void execute()}
            >
              {saving ? (
                <Spinner />
              ) : recovering ? (
                <RotateCcw size={16} />
              ) : (
                <Trash2 size={16} />
              )}{" "}
              {permanent
                ? t("确认永久删除")
                : recovering
                  ? t("确认恢复")
                  : t("移入回收站")}
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}
