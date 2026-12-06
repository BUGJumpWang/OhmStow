import { entityStatusLabel, t, unitLabel } from "../i18n";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  Archive,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  FolderKanban,
  Info,
  Plus,
  RotateCcw,
  Save,
  TestTubeDiagonal,
} from "lucide-react";
import { useApp } from "../context";
import DeletionForm from "./DeletionForm";
import type { Component, ModalState, StagedImage } from "../types";
import { conclusionLabels, locationPath, number, statusLabels } from "../lib";
import {
  Button,
  Field,
  ImageUpload,
  Modal,
  PackagePicker,
  Spinner,
} from "./ui";
export default function Forms({ modal }: { modal: ModalState }) {
  return modal.type === "component" ? (
    <ComponentForm key={modal.component?.id || "new"} modal={modal} />
  ) : modal.type === "adjust" ? (
    <AdjustForm modal={modal} />
  ) : modal.type === "test" ? (
    <TestForm modal={modal} />
  ) : modal.type === "entity" ? (
    <EntityForm key={modal.entity?.id || modal.collection} modal={modal} />
  ) : modal.type === "dictionary" ? (
    <DictionaryForm modal={modal} />
  ) : modal.type === "delete" ? (
    <DeletionForm modal={modal} />
  ) : (
    <ArchiveForm modal={modal} />
  );
}
function ComponentForm({ modal }: { modal: ModalState }) {
  const { data, mutate, notify, closeModal } = useApp();
  const existing = modal.component;
  const initial = (): Partial<Component> =>
    existing
      ? { ...existing }
      : {
          name: "",
          model: "",
          marking: "",
          category: t("待分类"),
          package: t("未知 / 待确认"),
          quantity: 1,
          unit: t("个"),
          status: "unknown",
          mode: "batch",
          sourceId:
            modal.collection === "sources" ? modal.entity?.id || "" : "",
          locationId:
            modal.collection === "locations" ? modal.entity?.id || "" : "",
          threshold: data.settings.lowStock,
          estimated: false,
          specs: "",
          notes: "",
          datasheet: "",
        };
  const [form, setForm] = useState<Partial<Component>>(initial);
  const [images, setImages] = useState<StagedImage[]>([]);
  const [advanced, setAdvanced] = useState(!modal.quick || !!existing);
  const [saving, setSaving] = useState(false);
  const [next, setNext] = useState(false);
  const [recordedId, setRecordedId] = useState<string | undefined>(
    existing?.id,
  );
  const [saved, setSaved] = useState(0);
  const [error, setError] = useState("");
  function update(key: keyof Component, value: unknown) {
    setForm((p) => ({ ...p, [key]: value }));
  }
  const duplicates = data.components.filter(
    (c) =>
      !c.archived &&
      !c.deletedAt &&
      c.id !== recordedId &&
      form.model?.trim() &&
      c.model.toLowerCase() === form.model.trim().toLowerCase() &&
      c.package.toLowerCase() === form.package?.toLowerCase(),
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const before = new Set(data.components.map((c) => c.id));
      const result = await mutate("saveComponent", { ...form, id: recordedId });
      const component = recordedId
        ? result.components.find((c) => c.id === recordedId)
        : result.components.find((c) => !before.has(c.id));
      if (!component)
        throw new Error(t("元件已保存，但未能读取新编号，请刷新确认"));
      setRecordedId(component.id);
      setForm({ ...component });
      let remaining = [...images];
      for (const image of images) {
        await mutate("addAttachment", {
          ...image,
          ownerType: "component",
          ownerId: component.id,
        });
        remaining = remaining.slice(1);
        setImages(remaining);
      }
      notify(existing ? t("元件档案已更新") : t("{0} 已入库", component.code));
      if (next && !existing) {
        setSaved((s) => s + 1);
        setRecordedId(undefined);
        setForm({
          ...initial(),
          sourceId: form.sourceId,
          locationId: form.locationId,
        });
        setImages([]);
        setNext(false);
      } else closeModal();
    } catch (e) {
      setError((e as Error).message);
      notify((e as Error).message, true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title={
        existing
          ? t("编辑元件档案")
          : modal.quick
            ? t("快速入库")
            : t("记录新元件")
      }
      subtitle={
        existing
          ? t("{0} · 数量请通过加数 / 减数调整，自动保留流水", existing.code)
          : t("信息不全也没关系，先记下来，之后再慢慢补齐。")
      }
      onClose={() => {
        if (!saving) closeModal();
      }}
      wide
    >
      <form onSubmit={(e) => void submit(e)}>
        <div className="modal-body">
          {saved > 0 && (
            <div className="notice success">
              <Check size={18} />
              <p>{t("已连续录入 {0} 项，已沿用来源和收纳位置。", saved)}</p>
            </div>
          )}
          <div className="form-grid">
            <Field label={t("芯片 ID / 型号")} hint={t("可先只填这一项")}>
              <input
                autoFocus
                maxLength={200}
                value={form.model || ""}
                onChange={(e) => {
                  update("model", e.target.value);
                  if (!form.name || form.name === form.model)
                    update("name", e.target.value);
                }}
                placeholder={t("输入芯片表面型号，也可暂时留空")}
              />
            </Field>
            <Field label={t("元件名称 / 临时名称")}>
              <input
                maxLength={200}
                value={form.name || ""}
                onChange={(e) => update("name", e.target.value)}
                placeholder={t("留空自动命名为“待识别元件”")}
              />
            </Field>
            <Field label={t("封装类型")}>
              <PackagePicker
                value={form.package || ""}
                onChange={(v) => update("package", v)}
                options={data.packages.map((p) => p.name)}
              />
            </Field>
            <Field label={t("元件分类")}>
              <input
                list="component-categories"
                maxLength={120}
                value={form.category || ""}
                onChange={(e) => update("category", e.target.value)}
                placeholder={t("选择或输入自定义分类")}
              />
              <datalist id="component-categories">
                {data.categories.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </Field>
            <div className="quantity-field-group">
              <Field label={existing ? t("当前库存（只读）") : t("入库数量")}>
                <input
                  type="number"
                  required
                  min={0}
                  max={form.mode === "single" ? 1 : 1000000000}
                  step={1}
                  disabled={!!existing || !!recordedId}
                  value={form.quantity ?? 1}
                  onChange={(e) =>
                    update(
                      "quantity",
                      e.target.value === "" ? "" : Number(e.target.value),
                    )
                  }
                />
              </Field>
              <Field label={t("单位")}>
                <input
                  maxLength={20}
                  value={form.unit || ""}
                  onChange={(e) => update("unit", e.target.value)}
                  placeholder={t("个")}
                />
              </Field>
            </div>
            <Field label={t("当前状态")}>
              <select
                value={form.status || "unknown"}
                onChange={(e) => update("status", e.target.value)}
              >
                {Object.entries(statusLabels)
                  .filter(([v]) => v !== "depleted" || form.quantity === 0)
                  .map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label={t("来源设备 / 板卡")}>
              <select
                value={form.sourceId || ""}
                onChange={(e) => update("sourceId", e.target.value)}
              >
                <option value="">{t("暂不指定来源")}</option>
                {data.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("收纳位置")}>
              <select
                value={form.locationId || ""}
                onChange={(e) => update("locationId", e.target.value)}
              >
                <option value="">{t("暂不指定位置")}</option>
                {data.locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {locationPath(data, l.id)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {duplicates.length > 0 && (
            <div className="notice warning">
              <Info size={18} />
              <p>
                {t("已有 {0} 条相同型号和封装的档案（", duplicates.length)}
                {duplicates.map((c) => c.code).join("、")}
                {t(
                  "）。同一批次补货可以取消后使用“加数”；不同来源或状态也可以另建档案。",
                )}
              </p>
            </div>
          )}
          <div className="form-section">
            <div className="form-section-heading">
              <h3>{t("外观照片")}</h3>
              <span>{t("可选 · 芯片丝印、拆件前位置都可以拍下来")}</span>
            </div>
            <ImageUpload images={images} onChange={setImages} />
          </div>
          <button
            type="button"
            className="expand-form"
            onClick={() => setAdvanced(!advanced)}
          >
            {advanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            {t("更多信息：丝印、规格、管理方式与备注")}
            <span>{t("选填")}</span>
          </button>
          {advanced && (
            <div className="advanced-form form-grid">
              <Field label={t("丝印 / 外观标记")}>
                <input
                  maxLength={300}
                  value={form.marking || ""}
                  onChange={(e) => update("marking", e.target.value)}
                  placeholder={t("尚未识别的文字、颜色或特征")}
                />
              </Field>
              <Field label={t("管理方式")}>
                <select
                  value={form.mode || "batch"}
                  onChange={(e) => update("mode", e.target.value)}
                >
                  <option value="batch">{t("批次数量管理")}</option>
                  <option value="single">
                    {t("单件独立追踪（最多 1 件）")}
                  </option>
                </select>
              </Field>
              <Field label={t("低库存提醒值")}>
                <input
                  type="number"
                  min={0}
                  max={1000000000}
                  required
                  step={1}
                  value={form.threshold ?? 5}
                  onChange={(e) =>
                    update(
                      "threshold",
                      e.target.value === "" ? "" : Number(e.target.value),
                    )
                  }
                />
              </Field>
              <div className="checkbox-field">
                <label>
                  <input
                    type="checkbox"
                    checked={!!form.estimated}
                    onChange={(e) => update("estimated", e.target.checked)}
                  />
                  {t("数量为估算值，待清点")}
                </label>
              </div>
              <Field label={t("规格 / 已知参数")} className="full-width">
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={form.specs || ""}
                  onChange={(e) => update("specs", e.target.value)}
                  placeholder={t("可以随时补充已知的参数和用途")}
                />
              </Field>
              <Field label={t("数据手册 / 资料链接")} className="full-width">
                <input
                  type="url"
                  maxLength={2000}
                  value={form.datasheet || ""}
                  onChange={(e) => update("datasheet", e.target.value)}
                  placeholder="https://…"
                />
              </Field>
              <Field label={t("备注")} className="full-width">
                <textarea
                  rows={3}
                  maxLength={10000}
                  value={form.notes || ""}
                  onChange={(e) => update("notes", e.target.value)}
                  placeholder={t("记录拆件情况、识别线索或之后要做的事")}
                />
              </Field>
            </div>
          )}
          {error && (
            <div className="form-error" role="alert">
              {recordedId && !existing
                ? t("元件档案已保存，照片可继续补充。")
                : ""}
              {error}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <span className="footer-hint">
            <span className="online-dot" />
            {t("仅保存到本地")}
          </span>
          <Button type="button" disabled={saving} onClick={closeModal}>
            {t("取消")}
          </Button>
          {!existing && (
            <Button
              type="submit"
              disabled={saving}
              onClick={() => setNext(true)}
            >
              <Plus size={16} />
              {t("保存并继续")}
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            disabled={saving}
            onClick={() => setNext(false)}
          >
            {saving ? <Spinner /> : <Save size={16} />}
            {existing ? t("保存修改") : t("保存入库")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function AdjustForm({ modal }: { modal: ModalState }) {
  const { data, mutate, notify, closeModal } = useApp();
  const component =
    data.components.find((c) => c.id === modal.component?.id) ||
    modal.component!;
  const [kind, setKind] = useState(modal.kind || "in");
  const [amount, setAmount] = useState<number | string>(1);
  const [projectId, setProjectId] = useState(modal.entity?.id || "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const isPositive = ["in", "return"].includes(kind);
  const balance =
    component.quantity + (isPositive ? Number(amount) : -Number(amount));
  const net = data.movements
    .filter(
      (m) =>
        m.componentId === component.id &&
        m.projectId === projectId &&
        ["use", "return"].includes(m.kind),
    )
    .reduce((s, m) => s - m.delta, 0);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await mutate("adjust", {
        componentId: component.id,
        kind,
        amount,
        projectId,
        note,
      });
      notify(t("库存已更新，变动已记录到流水"));
      closeModal();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title={t("库存加减")}
      subtitle={`${component.name} · ${component.code}`}
      onClose={() => {
        if (!saving) closeModal();
      }}
    >
      <form onSubmit={(e) => void submit(e)}>
        <div className="modal-body">
          <div className="adjust-kind-grid">
            {[
              { v: "in", l: t("补充入库"), icon: ArrowDownLeft },
              { v: "out", l: t("库存取出"), icon: ArrowUpRight },
              { v: "use", l: t("项目领用"), icon: FolderKanban },
              { v: "return", l: t("项目退回"), icon: RotateCcw },
            ].map((k) => (
              <button
                type="button"
                className={kind === k.v ? "active" : ""}
                key={k.v}
                onClick={() => setKind(k.v)}
              >
                <k.icon size={18} />
                {k.l}
              </button>
            ))}
          </div>
          <div className="adjust-preview">
            <div>
              <span>{t("当前库存")}</span>
              <strong>
                {number(component.quantity)}
                <small>{unitLabel(component.unit)}</small>
              </strong>
            </div>
            <ArrowRight size={22} />
            <div className={balance < 0 ? "negative-text" : ""}>
              <span>{t("操作后库存")}</span>
              <strong>
                {Number.isFinite(balance) ? number(balance) : "—"}
                <small>{unitLabel(component.unit)}</small>
              </strong>
            </div>
          </div>
          <Field label={t("变动数量")}>
            <input
              autoFocus
              type="number"
              min={1}
              max={1000000000}
              required
              step={1}
              value={amount}
              onChange={(e) =>
                setAmount(e.target.value === "" ? "" : Number(e.target.value))
              }
            />
          </Field>
          {["use", "return"].includes(kind) && (
            <Field label={t("关联项目")} hint={t("在“我的项目”中可创建项目")}>
              <select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              >
                <option value="">{t("请选择项目")}</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {kind === "return" && projectId && (
            <div className="notice subtle">
              <Info size={17} />
              <p>
                {t(
                  "该项目净领用 {0} {1}，最多可退回 {2} {3}。",
                  net,
                  unitLabel(component.unit),
                  net,
                  unitLabel(component.unit),
                )}
              </p>
            </div>
          )}
          <Field label={t("用途 / 变动备注")}>
            <textarea
              rows={3}
              value={note}
              maxLength={2000}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("记下本次补充、取用或退回的原因（选填）")}
            />
          </Field>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <Button type="button" disabled={saving} onClick={closeModal}>
            {t("取消")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={saving || balance < 0}
          >
            {saving ? <Spinner /> : <Check size={16} />}
            {t("确认")}
            {isPositive ? t("加数") : t("减数")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function TestForm({ modal }: { modal: ModalState }) {
  const { data, mutate, notify, closeModal } = useApp();
  const component = modal.component!;
  const [form, setForm] = useState({
    date: new Date().toLocaleDateString("sv-SE"),
    method: "",
    conditions: "",
    result: "",
    conclusion: "unknown",
    notes: "",
    updateStatus: false,
  });
  const [images, setImages] = useState<StagedImage[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  function update(k: string, v: unknown) {
    setForm((p) => ({ ...p, [k]: v }));
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      let testId = savedId;
      if (!testId) {
        const before = new Set(data.tests.map((t) => t.id));
        const result = await mutate("saveTest", {
          ...form,
          componentId: component.id,
        });
        testId = result.tests.find((t) => !before.has(t.id))?.id || null;
        if (!testId) throw new Error(t("无法读取检测编号"));
        setSavedId(testId);
      }
      let remaining = [...images];
      for (const image of images) {
        await mutate("addAttachment", {
          ...image,
          ownerType: "test",
          ownerId: testId,
        });
        remaining = remaining.slice(1);
        setImages(remaining);
      }
      notify(t("检测记录已保存，历史记录会一直保留"));
      closeModal();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title={t("记录一次检测")}
      subtitle={t("{0} · 结论由你确认，历史不会被覆盖", component.name)}
      onClose={() => {
        if (!saving) closeModal();
      }}
      wide
    >
      <form onSubmit={(e) => void submit(e)}>
        <div className="modal-body">
          <fieldset disabled={!!savedId} className="form-fieldset">
            <div className="form-grid">
              <Field label={t("测试日期")}>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => update("date", e.target.value)}
                />
              </Field>
              <Field label={t("仪器 / 测试方式")}>
                <input
                  autoFocus
                  maxLength={500}
                  value={form.method}
                  onChange={(e) => update("method", e.target.value)}
                  placeholder={t("万用表、示波器、LCR 或人工观察…")}
                />
              </Field>
              <Field label={t("测试条件")} className="full-width">
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={form.conditions}
                  onChange={(e) => update("conditions", e.target.value)}
                  placeholder={t("电压、档位、接线、温度或其他必要条件")}
                />
              </Field>
              <Field label={t("测量结果 / 观察记录")} className="full-width">
                <textarea
                  required
                  rows={3}
                  maxLength={5000}
                  value={form.result}
                  onChange={(e) => update("result", e.target.value)}
                  placeholder={t("如实记下看到的现象与测得的结果")}
                />
              </Field>
              <Field label={t("人工结论")}>
                <select
                  value={form.conclusion}
                  onChange={(e) => update("conclusion", e.target.value)}
                >
                  {Object.entries(conclusionLabels).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="checkbox-field">
                <label>
                  <input
                    type="checkbox"
                    checked={form.updateStatus}
                    onChange={(e) => update("updateStatus", e.target.checked)}
                  />
                  {t("按本次结论更新元件状态")}
                </label>
              </div>
              <Field label={t("补充备注")} className="full-width">
                <textarea
                  rows={2}
                  maxLength={5000}
                  value={form.notes}
                  onChange={(e) => update("notes", e.target.value)}
                />
              </Field>
            </div>
          </fieldset>
          <div className="notice subtle">
            <Info size={17} />
            <p>
              {t(
                "勾选更新状态后：通过 → 可用；未通过 → 已损坏；存疑 → 需复测；无法判断 → 待测试。已有检测历史完整保留。",
              )}
            </p>
          </div>
          <div className="form-section">
            <h3>{t("测试接线 / 波形 / 结果照片")}</h3>
            <ImageUpload images={images} onChange={setImages} />
          </div>
          {error && (
            <div className="form-error" role="alert">
              {savedId ? t("检测已保存，照片可继续补充。") : ""}
              {error}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <Button type="button" onClick={closeModal} disabled={saving}>
            {t("取消")}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? <Spinner /> : <TestTubeDiagonal size={16} />}
            {t("保存检测记录")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function EntityForm({ modal }: { modal: ModalState }) {
  const { data, mutate, notify, closeModal } = useApp();
  const collection = modal.collection!;
  const existing = modal.entity;
  const label = {
    sources: t("来源板卡 / 设备"),
    locations: t("收纳位置"),
    projects: t("项目"),
  }[collection];
  const [form, setForm] = useState({
    id: existing?.id,
    name: existing?.name || "",
    notes: existing?.notes || "",
    parentId: existing?.parentId || "",
    status:
      existing?.status ||
      (collection === "sources"
        ? "待拆解"
        : collection === "projects"
          ? "进行中"
          : ""),
    date: existing?.date || new Date().toLocaleDateString("sv-SE"),
  });
  const [images, setImages] = useState<StagedImage[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [recordId, setRecordId] = useState(existing?.id);
  function update(k: string, v: string) {
    setForm((p) => ({ ...p, [k]: v }));
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const before = new Set(data[collection].map((e) => e.id));
      const next = await mutate("saveEntity", {
        ...form,
        id: recordId,
        collection,
      });
      const entity = recordId
        ? next[collection].find((e) => e.id === recordId)
        : next[collection].find((e) => !before.has(e.id));
      if (!entity) throw new Error(t("未能读取档案编号"));
      setRecordId(entity.id);
      let remaining = [...images];
      for (const image of images) {
        await mutate("addAttachment", {
          ...image,
          ownerType: collection === "sources" ? "source" : "project",
          ownerId: entity.id,
        });
        remaining = remaining.slice(1);
        setImages(remaining);
      }
      notify(t("档案已保存"));
      closeModal();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  function isDescendant(id: string) {
    let cursor = id;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      if (cursor === existing?.id) return true;
      seen.add(cursor);
      cursor = data.locations.find((l) => l.id === cursor)?.parentId || "";
    }
    return false;
  }
  return (
    <Modal
      title={t(existing ? "编辑{0}" : "新建{0}", label)}
      subtitle={
        collection === "locations"
          ? t("按你的习惯命名，支持多层收纳。")
          : t("先记录基本信息，照片与更多细节随时补充。")
      }
      onClose={() => {
        if (!saving) closeModal();
      }}
    >
      <form onSubmit={(e) => void submit(e)}>
        <div className="modal-body">
          <Field label={t("名称")}>
            <input
              autoFocus
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder={
                collection === "sources"
                  ? t("输入旧板或来源设备的名称")
                  : collection === "locations"
                    ? t("输入区域、盒子或分格名称")
                    : t("输入维修或 DIY 项目名称")
              }
            />
          </Field>
          {collection === "locations" ? (
            <Field label={t("上级位置")}>
              <select
                value={form.parentId}
                onChange={(e) => update("parentId", e.target.value)}
              >
                <option value="">{t("顶层位置")}</option>
                {data.locations
                  .filter((l) => !isDescendant(l.id))
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {locationPath(data, l.id)}
                    </option>
                  ))}
              </select>
            </Field>
          ) : (
            <div className="form-grid">
              <Field
                label={collection === "sources" ? t("拆解进度") : t("项目状态")}
              >
                <select
                  value={form.status}
                  onChange={(e) => update("status", e.target.value)}
                >
                  {(collection === "sources"
                    ? ["待拆解", "拆解中", "已完成", "暂存"]
                    : ["计划中", "进行中", "已完成", "暂停"]
                  ).map((s) => (
                    <option key={s} value={s}>
                      {entityStatusLabel(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={collection === "sources" ? t("拆解日期") : t("开始日期")}
              >
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => update("date", e.target.value)}
                />
              </Field>
            </div>
          )}
          <Field label={t("备注")}>
            <textarea
              rows={3}
              maxLength={5000}
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              placeholder={t("补充需要记住的信息（选填）")}
            />
          </Field>
          {collection !== "locations" && (
            <div className="form-section">
              <h3>{t("档案照片")}</h3>
              <ImageUpload images={images} onChange={setImages} />
            </div>
          )}
          {error && <div className="form-error">{error}</div>}
        </div>
        <div className="modal-footer">
          <Button type="button" onClick={closeModal} disabled={saving}>
            {t("取消")}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? <Spinner /> : <Save size={16} />}
            {t("保存档案")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function DictionaryForm({ modal }: { modal: ModalState }) {
  const { mutate, closeModal, notify } = useApp();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const collection = modal.dictionary || "packages";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await mutate("saveDictionary", { collection, name });
      notify(t("类型已添加，可在入库时直接选择"));
      closeModal();
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title={t(
        "添加{0}",
        collection === "packages" ? t("封装类型") : t("元件分类"),
      )}
      subtitle={t("按你的习惯命名，保存后即可在下拉框中选择。")}
      onClose={() => {
        if (!saving) closeModal();
      }}
    >
      <form onSubmit={(e) => void submit(e)}>
        <div className="modal-body">
          <Field label={t("名称")}>
            <input
              autoFocus
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("输入类型名称")}
            />
          </Field>
        </div>
        <div className="modal-footer">
          <Button type="button" onClick={closeModal} disabled={saving}>
            {t("取消")}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? <Spinner /> : <Plus size={16} />}
            {t("添加类型")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function ArchiveForm({ modal }: { modal: ModalState }) {
  const { mutate, closeModal, notify } = useApp();
  const c = modal.component!;
  const [saving, setSaving] = useState(false);
  async function execute() {
    setSaving(true);
    try {
      await mutate("archiveComponent", { id: c.id, archived: !c.archived });
      notify(
        c.archived ? t("元件已恢复") : t("元件已归档，可在归档列表中恢复"),
      );
      closeModal();
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title={c.archived ? t("恢复这个元件？") : t("将这个元件归档？")}
      subtitle={`${c.name} · ${c.code}`}
      onClose={() => {
        if (!saving) closeModal();
      }}
    >
      <div className="modal-body">
        <div className="notice">
          <Archive size={23} />
          <p>
            {c.archived
              ? t("恢复后将重新出现在元件列表，全部历史和照片继续保留。")
              : t(
                  "归档后从日常列表隐藏，当前 {0} {1}库存、检测历史和照片都会保留，可以随时恢复。",
                  c.quantity,
                  unitLabel(c.unit),
                )}
          </p>
        </div>
      </div>
      <div className="modal-footer">
        <Button disabled={saving} onClick={closeModal}>
          {t("取消")}
        </Button>
        <Button
          variant="primary"
          disabled={saving}
          onClick={() => void execute()}
        >
          {saving ? <Spinner /> : <Archive size={16} />}
          {c.archived ? t("恢复元件") : t("确认归档")}
        </Button>
      </div>
    </Modal>
  );
}
