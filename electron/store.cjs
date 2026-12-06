const fs = require("node:fs");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const initSqlJs = require("sql.js");
const JSZip = require("jszip");
const { translate, resolveLanguage } = require("./i18n.cjs");
const validLanguage = (language) => ["zh-CN", "en-US"].includes(language);

const COLLECTIONS = [
  "components",
  "sources",
  "locations",
  "projects",
  "tests",
  "movements",
  "attachments",
  "packages",
  "categories",
];
const STATUSES = [
  "unknown",
  "untested",
  "available",
  "retest",
  "suspect",
  "damaged",
  "depleted",
];
const PACKAGES = [
  "未知 / 待确认",
  "DIP-4",
  "DIP-6",
  "DIP-8",
  "DIP-14",
  "DIP-16",
  "DIP-18",
  "DIP-20",
  "DIP-24",
  "DIP-28",
  "DIP-32",
  "DIP-40",
  "SOP-4",
  "SOP-8",
  "SOP-14",
  "SOP-16",
  "SOP-18",
  "SOP-20",
  "SOP-24",
  "SOP-28",
  "SOIC-8",
  "SOIC-14",
  "SOIC-16",
  "SOIC-20",
  "SSOP-8",
  "SSOP-16",
  "SSOP-20",
  "SSOP-24",
  "SSOP-28",
  "TSSOP-8",
  "TSSOP-14",
  "TSSOP-16",
  "TSSOP-20",
  "TSSOP-24",
  "TSSOP-28",
  "MSOP-8",
  "MSOP-10",
  "SOT-23",
  "SOT-23-5",
  "SOT-23-6",
  "SOT-89",
  "SOT-143",
  "SOT-223",
  "SOT-323",
  "SOT-363",
  "SOT-563",
  "TO-92",
  "TO-126",
  "TO-220",
  "TO-247",
  "TO-252 / DPAK",
  "TO-263 / D2PAK",
  "TO-3",
  "QFP-32",
  "QFP-44",
  "QFP-48",
  "QFP-64",
  "QFP-100",
  "LQFP-32",
  "LQFP-48",
  "LQFP-64",
  "LQFP-100",
  "TQFP-32",
  "TQFP-44",
  "TQFP-48",
  "TQFP-64",
  "QFN-16",
  "QFN-20",
  "QFN-24",
  "QFN-28",
  "QFN-32",
  "QFN-48",
  "DFN-6",
  "DFN-8",
  "DFN-10",
  "BGA",
  "CSP",
  "PLCC-28",
  "PLCC-44",
  "0201",
  "0402",
  "0603",
  "0805",
  "1206",
  "1210",
  "1812",
  "2010",
  "2512",
  "直插 / 轴向",
  "直插 / 径向",
  "插件 / 接插件",
  "模块 / 裸板",
  "其他",
];
const CATEGORIES = [
  "待分类",
  "集成电路",
  "电阻",
  "电容",
  "电感",
  "二极管",
  "三极管",
  "MOS 管",
  "稳压 / 电源",
  "晶振",
  "连接器",
  "开关 / 继电器",
  "传感器",
  "模块",
  "其他",
];
function fail(message, values = [], authoredValues = []) {
  const error = new Error(translate(message, "zh-CN", values));
  error.translationKey = message;
  error.translationValues = values;
  error.translationAuthoredValues = authoredValues;
  throw error;
}
function str(value, max = 500) {
  return String(value ?? "")
    .trim()
    .slice(0, max);
}
function int(value, label, min = 0, max = 1000000000) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max)
    fail("{0}必须是 {1}～{2} 之间的整数", [label, min, max], [0]);
  return n;
}
function now() {
  return new Date().toISOString();
}
function id() {
  return randomUUID();
}
function requireName(value) {
  const name = str(value, 120);
  if (!name) fail("请填写名称");
  return name;
}
function safeFileName(name) {
  return /^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(name);
}
function imageType(buffer) {
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "png";
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return "jpg";
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  if (/^GIF8[79]a/.test(buffer.toString("ascii", 0, 6))) return "gif";
  fail("仅支持 PNG、JPEG、WebP 和 GIF 图片");
}

function legacyBackupDataEntry(manifest) {
  // Read-only compatibility for an explicitly selected legacy ZIP, never a profile fallback.
  if (manifest.app !== "blueparts" || manifest.version !== 1)
    fail("不支持的备份格式或版本");
  return "data.json";
}

class Store {
  static async open(dir, options = {}) {
    const SQL = await initSqlJs({
      locateFile: (f) => require.resolve("sql.js/dist/" + f),
    });
    return new Store(SQL, dir, options);
  }
  constructor(SQL, dir, options = {}) {
    this.SQL = SQL;
    this.dir = dir;
    this.file = path.join(dir, "ohmstow.sqlite");
    const language = Object.hasOwn(options, "systemLocale")
      ? resolveLanguage(options.systemLocale)
      : "zh-CN";
    this.imagesDir = path.join(dir, "attachments");
    fs.mkdirSync(this.imagesDir, { recursive: true });
    this.db = fs.existsSync(this.file)
      ? new SQL.Database(fs.readFileSync(this.file))
      : new SQL.Database();
    const version = this.db.exec("PRAGMA user_version")[0].values[0][0];
    if (version > 2)
      fail("数据库版本较新，请使用新版元件库打开，现有数据未被修改");
    this.db.run(
      "CREATE TABLE IF NOT EXISTS records (collection TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(collection, id)); CREATE INDEX IF NOT EXISTS records_collection ON records(collection); CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL); PRAGMA user_version=2;",
    );
    if (!this.meta("initialized")) {
      this.transaction(() => {
        for (const name of PACKAGES)
          this.put("packages", { id: id(), name: translate(name, language) });
        for (const name of CATEGORIES)
          this.put("categories", { id: id(), name: translate(name, language) });
        this.setMeta("initialized", true);
        this.setMeta("sequence", 0);
        this.setMeta("settings", {
          name: translate("我的电子工作台", language),
          lowStock: 5,
          language,
        });
      });
    }
    if (!validLanguage(this.meta("settings")?.language)) {
      this.transaction(() =>
        this.setMeta("settings", { ...this.meta("settings"), language }),
      );
    }
  }
  t(message, ...values) {
    return translate(
      message,
      this.meta("settings")?.language || "zh-CN",
      values,
    );
  }
  all(collection) {
    if (!COLLECTIONS.includes(collection)) fail("未知数据类型");
    const stmt = this.db.prepare(
      "SELECT data FROM records WHERE collection=? ORDER BY rowid DESC",
    );
    stmt.bind([collection]);
    const rows = [];
    while (stmt.step()) rows.push(JSON.parse(stmt.get()[0]));
    stmt.free();
    return rows;
  }
  get(collection, key) {
    const stmt = this.db.prepare(
      "SELECT data FROM records WHERE collection=? AND id=?",
    );
    stmt.bind([collection, key]);
    const row = stmt.step() ? JSON.parse(stmt.get()[0]) : null;
    stmt.free();
    return row;
  }
  put(collection, value) {
    this.db.run(
      "INSERT INTO records(collection,id,data) VALUES(?,?,?) ON CONFLICT(collection,id) DO UPDATE SET data=excluded.data",
      [collection, value.id, JSON.stringify(value)],
    );
    return value;
  }
  meta(key) {
    const stmt = this.db.prepare("SELECT value FROM meta WHERE key=?");
    stmt.bind([key]);
    const result = stmt.step() ? JSON.parse(stmt.get()[0]) : null;
    stmt.free();
    return result;
  }
  setMeta(key, value) {
    this.db.run(
      "INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      [key, JSON.stringify(value)],
    );
  }
  persist() {
    const tmp = this.file + ".tmp";
    const buffer = Buffer.from(this.db.export());
    const handle = fs.openSync(tmp, "w");
    try {
      fs.writeFileSync(handle, buffer);
      fs.fsyncSync(handle);
    } finally {
      fs.closeSync(handle);
    }
    if (fs.existsSync(this.file))
      fs.copyFileSync(this.file, this.file + ".previous");
    fs.renameSync(tmp, this.file);
  }
  transaction(fn, exclusiveToken) {
    if (this.exclusiveOperation && exclusiveToken !== this.exclusiveOperation)
      fail("正在备份并永久删除元件，请稍后再试");
    if (this.inTransaction) return fn();
    const before = this.db.export();
    this.inTransaction = true;
    try {
      this.db.run("BEGIN IMMEDIATE");
      const value = fn();
      this.db.run("COMMIT");
      this.persist();
      return value;
    } catch (error) {
      this.db.close();
      this.db = new this.SQL.Database(before);
      throw error;
    } finally {
      this.inTransaction = false;
    }
  }
  snapshot() {
    const data = Object.fromEntries(COLLECTIONS.map((c) => [c, this.all(c)]));
    return {
      ...data,
      app: "ohmstow",
      schemaVersion: 2,
      sequence: this.meta("sequence") || 0,
      settings: this.meta("settings"),
      dataPath: this.dir,
      lastBackup: this.meta("lastBackup"),
      lastDeletionBackup: this.meta("lastDeletionBackup"),
    };
  }
  reference(collection, key) {
    if (key && !this.get(collection, key)) fail("关联记录不存在，请刷新后重试");
    return key || "";
  }
  movement(component, delta, kind, note, projectId = "") {
    return this.put("movements", {
      id: id(),
      componentId: component.id,
      delta,
      after: component.quantity,
      kind,
      note: str(note, 2000),
      projectId,
      createdAt: now(),
    });
  }
  addDictionary(collection, name) {
    const value = requireName(name);
    const existing = this.all(collection).find(
      (x) => x.name.toLowerCase() === value.toLowerCase(),
    );
    return existing || this.put(collection, { id: id(), name: value });
  }
  saveComponent(input) {
    return this.transaction(() => {
      const old = input.id ? this.get("components", input.id) : null;
      if (input.id && !old) fail("元件记录不存在");
      if (old?.deletedAt) fail("请先从回收站恢复元件");
      if (old?.archived) fail("请先恢复归档元件");
      const quantity = old ? old.quantity : int(input.quantity ?? 1, "数量");
      const mode = input.mode === "single" ? "single" : "batch";
      if (mode === "single" && quantity > 1) fail("单件管理的数量不能超过 1");
      let status = STATUSES.includes(input.status) ? input.status : "unknown";
      if (quantity === 0) status = "depleted";
      else if (status === "depleted") fail("有库存的元件不能设为已用完");
      const model = str(input.model, 200);
      let sequence = this.meta("sequence") || 0;
      if (!old) this.setMeta("sequence", ++sequence);
      const component = {
        id: old?.id || id(),
        code: old?.code || `BP-${String(sequence).padStart(6, "0")}`,
        name: str(input.name, 200) || model || this.t("待识别元件"),
        model,
        marking: str(input.marking, 300),
        category: str(input.category, 120) || this.t("待分类"),
        package: str(input.package, 120) || this.t("未知 / 待确认"),
        quantity,
        unit: str(input.unit, 20) || this.t("个"),
        estimated: !!input.estimated,
        mode,
        status,
        previousStatus: old?.previousStatus || "",
        sourceId: this.reference("sources", input.sourceId),
        locationId: this.reference("locations", input.locationId),
        specs: str(input.specs, 2000),
        notes: str(input.notes, 10000),
        datasheet: str(input.datasheet, 2000),
        threshold: int(input.threshold ?? 5, "低库存提醒值"),
        archived: false,
        createdAt: old?.createdAt || now(),
        updatedAt: now(),
      };
      this.addDictionary("packages", component.package);
      this.addDictionary("categories", component.category);
      this.put("components", component);
      if (!old)
        this.movement(component, quantity, "initial", this.t("首次入库"));
      else {
        if (old.locationId !== component.locationId)
          this.movement(
            component,
            0,
            "location",
            this.t(
              "位置变更：{0} → {1}",
              this.get("locations", old.locationId)?.name || this.t("未分配"),
              this.get("locations", component.locationId)?.name ||
                this.t("未分配"),
            ),
          );
        if (old.status !== component.status)
          this.movement(
            component,
            0,
            "status",
            this.t("状态变更：{0} → {1}", old.status, component.status),
          );
        this.movement(component, 0, "edit", this.t("更新元件档案"));
      }
      return component;
    });
  }
  adjust(input) {
    return this.transaction(() => {
      const component = this.get("components", input.componentId);
      if (!component || component.archived) fail("元件不存在或已归档");
      const amount = int(input.amount, "变动数量", 1);
      const kind = input.kind;
      if (!["in", "out", "use", "return"].includes(kind))
        fail("无效的库存操作");
      const projectId = ["use", "return"].includes(kind)
        ? this.reference("projects", input.projectId)
        : "";
      if (["use", "return"].includes(kind) && !projectId)
        fail("请选择领用或退回项目");
      if (kind === "return") {
        const net = this.all("movements")
          .filter(
            (m) =>
              m.componentId === component.id &&
              m.projectId === projectId &&
              ["use", "return"].includes(m.kind),
          )
          .reduce((sum, m) => sum - m.delta, 0);
        if (amount > net) fail("这个项目最多可退回 {0} 个", [net]);
      }
      const delta = ["out", "use"].includes(kind) ? -amount : amount;
      const quantity = int(component.quantity + delta, "变动后库存");
      if (component.mode === "single" && quantity > 1)
        fail("单件管理的库存最多为 1");
      if (quantity === 0 && component.status !== "depleted") {
        component.previousStatus = component.status;
        component.status = "depleted";
      } else if (quantity > 0 && component.status === "depleted")
        component.status = component.previousStatus || "untested";
      component.quantity = quantity;
      component.updatedAt = now();
      this.put("components", component);
      this.movement(component, delta, kind, input.note, projectId);
      return component;
    });
  }
  saveEntity(input) {
    return this.transaction(() => {
      const { collection } = input;
      if (!["sources", "locations", "projects"].includes(collection))
        fail("无效的档案类型");
      const old = input.id ? this.get(collection, input.id) : null;
      if (input.id && !old) fail("档案不存在");
      const parentId =
        collection === "locations"
          ? this.reference("locations", input.parentId)
          : "";
      if (parentId) {
        let cursor = parentId;
        const visited = new Set([input.id]);
        while (cursor) {
          if (visited.has(cursor)) fail("收纳位置不能循环嵌套");
          visited.add(cursor);
          cursor = this.get("locations", cursor)?.parentId;
        }
      }
      return this.put(collection, {
        id: old?.id || id(),
        name: requireName(input.name),
        notes: str(input.notes, 5000),
        parentId,
        status:
          str(input.status, 50) ||
          (collection === "sources"
            ? this.t("待拆解")
            : collection === "projects"
              ? this.t("进行中")
              : ""),
        date: str(input.date, 30),
        createdAt: old?.createdAt || now(),
        updatedAt: now(),
      });
    });
  }
  saveTest(input) {
    return this.transaction(() => {
      const component = this.get("components", input.componentId);
      if (!component || component.archived) fail("元件不存在或已归档");
      if (!["pass", "fail", "suspect", "unknown"].includes(input.conclusion))
        fail("请选择测试结论");
      if (!str(input.result)) fail("请填写测量结果或观察记录");
      const record = this.put("tests", {
        id: id(),
        componentId: component.id,
        date: str(input.date, 30) || now().slice(0, 10),
        method: str(input.method, 500),
        conditions: str(input.conditions, 2000),
        result: str(input.result, 5000),
        conclusion: input.conclusion,
        notes: str(input.notes, 5000),
        createdAt: now(),
      });
      if (input.updateStatus) {
        const status = {
          pass: "available",
          fail: "damaged",
          suspect: "retest",
          unknown: "untested",
        }[input.conclusion];
        if (component.quantity > 0) component.status = status;
        else component.previousStatus = status;
        component.updatedAt = now();
        this.put("components", component);
      }
      this.movement(
        component,
        0,
        "test",
        this.t(
          "新增检测记录：{0}{1}",
          record.method || this.t("人工检测"),
          input.updateStatus ? this.t("，已按人工结论更新状态") : "",
        ),
      );
      return record;
    });
  }
  archiveComponent(input) {
    return this.transaction(() => {
      const component = this.get("components", input.id);
      if (!component) fail("元件不存在");
      if (component.deletedAt) fail("请先从回收站恢复元件");
      component.archived = !!input.archived;
      component.updatedAt = now();
      this.put("components", component);
      this.movement(
        component,
        0,
        input.archived ? "archive" : "restore",
        this.t(input.archived ? "归档元件，历史保留" : "恢复归档元件"),
      );
      return component;
    });
  }
  lifecycleComponents(input) {
    if (
      !Array.isArray(input.ids) ||
      !input.ids.length ||
      input.ids.length > 10000 ||
      input.ids.some(
        (key) => typeof key !== "string" || !key || key.length > 100,
      ) ||
      new Set(input.ids).size !== input.ids.length
    )
      fail("请选择有效且不重复的元件（每次最多 10000 项）");
    return input.ids.map((key) => {
      const component = this.get("components", key);
      if (!component) fail("元件已不存在，请刷新后重试");
      return component;
    });
  }
  trashComponents(input) {
    return this.transaction(() => {
      const components = this.lifecycleComponents(input);
      if (components.some((c) => c.deletedAt))
        fail("部分元件已在回收站，请刷新后重试");
      for (const component of components) {
        component.deletedAt = now();
        component.archivedBeforeDelete = component.archived;
        component.archived = true;
        component.updatedAt = component.deletedAt;
        this.put("components", component);
        this.movement(
          component,
          0,
          "trash",
          this.t("移入回收站，库存、照片、检测和流转记录保留"),
        );
      }
      return components;
    });
  }
  recoverComponents(input) {
    return this.transaction(() => {
      const components = this.lifecycleComponents(input);
      if (components.some((c) => !c.deletedAt))
        fail("部分元件不在回收站，请刷新后重试");
      for (const component of components) {
        component.archived = component.archivedBeforeDelete;
        delete component.deletedAt;
        delete component.archivedBeforeDelete;
        component.updatedAt = now();
        this.put("components", component);
        this.movement(
          component,
          0,
          "recover",
          this.t(
            component.archived
              ? "从回收站恢复到归档列表"
              : "从回收站恢复到元件列表",
          ),
        );
      }
      return components;
    });
  }
  async permanentlyDeleteComponent(input) {
    if (this.exclusiveOperation) fail("正在备份并永久删除元件，请稍后再试");
    if (typeof input.id !== "string") fail("元件编号无效");
    const component = this.get("components", input.id);
    if (!component?.deletedAt) fail("请先将元件移入回收站，再执行永久删除");
    if (input.confirmation !== component.code)
      fail("请输入完整元件编号以确认永久删除");
    const token = Symbol("permanent-delete");
    this.exclusiveOperation = token;
    try {
      const recoveryDir = path.join(this.dir, "recovery");
      const backupPath = path.join(
        recoveryDir,
        "before-permanent-delete-" + Date.now() + "-" + id() + ".zip",
      );
      const buffer = await this.backupBuffer();
      fs.mkdirSync(recoveryDir, { recursive: true });
      const temporary = backupPath + ".tmp";
      try {
        const descriptor = fs.openSync(temporary, "wx");
        try {
          fs.writeFileSync(descriptor, buffer);
          fs.fsyncSync(descriptor);
        } finally {
          fs.closeSync(descriptor);
        }
        fs.renameSync(temporary, backupPath);
      } catch (error) {
        fs.rmSync(temporary, { force: true });
        fail("恢复备份保存失败，未执行永久删除：{0}", [
          this.t(
            error.translationKey || error.message,
            ...(error.translationValues || []),
          ),
        ]);
      }
      const tests = this.all("tests").filter(
        (t) => t.componentId === component.id,
      );
      const testIds = new Set(tests.map((t) => t.id));
      const attachments = this.all("attachments").filter(
        (a) =>
          (a.ownerType === "component" && a.ownerId === component.id) ||
          (a.ownerType === "test" && testIds.has(a.ownerId)),
      );
      const movements = this.all("movements").filter(
        (m) => m.componentId === component.id,
      );
      this.transaction(() => {
        for (const [collection, rows] of [
          ["attachments", attachments],
          ["tests", tests],
          ["movements", movements],
          ["components", [component]],
        ]) {
          for (const row of rows)
            this.db.run("DELETE FROM records WHERE collection=? AND id=?", [
              collection,
              row.id,
            ]);
        }
        this.setMeta("lastDeletionBackup", backupPath);
      }, token);
      const stillUsed = new Set(this.all("attachments").map((a) => a.filename));
      const cleanupPending = [];
      for (const filename of new Set(attachments.map((a) => a.filename))) {
        if (stillUsed.has(filename)) continue;
        if (!safeFileName(filename)) {
          cleanupPending.push(filename);
          continue;
        }
        try {
          fs.rmSync(path.join(this.imagesDir, filename), { force: true });
        } catch {
          cleanupPending.push(filename);
        }
      }
      return { backupPath, cleanupPending: cleanupPending.length };
    } finally {
      this.exclusiveOperation = null;
    }
  }
  saveDictionary(input) {
    return this.transaction(() => {
      if (!["packages", "categories"].includes(input.collection))
        fail("未知字典类型");
      return this.addDictionary(input.collection, input.name);
    });
  }
  saveSettings(input) {
    return this.transaction(() => {
      if (input.language !== undefined && !validLanguage(input.language))
        fail("无效的语言设置");
      const settings = {
        ...this.meta("settings"),
        name: requireName(input.name),
        language: input.language ?? this.meta("settings").language,
        lowStock: int(input.lowStock ?? 5, "默认低库存值"),
      };
      this.setMeta("settings", settings);
      return settings;
    });
  }
  saveCameraPreference(input) {
    return this.transaction(() => {
      if (
        typeof input.deviceId !== "string" ||
        !input.deviceId.trim() ||
        input.deviceId.length > 1024 ||
        typeof input.label !== "string" ||
        input.label.length > 500
      )
        fail("摄像头设备信息无效");
      const settings = {
        ...this.meta("settings"),
        cameraDeviceId: input.deviceId.trim(),
        cameraLabel: input.label.trim(),
      };
      this.setMeta("settings", settings);
      return settings;
    });
  }
  addAttachment(input) {
    const ownerCollections = {
      component: "components",
      source: "sources",
      project: "projects",
      test: "tests",
    };
    if (
      !ownerCollections[input.ownerType] ||
      !this.get(ownerCollections[input.ownerType], input.ownerId)
    )
      fail("图片关联档案不存在，请先保存档案");
    const owningComponent =
      input.ownerType === "component"
        ? this.get("components", input.ownerId)
        : input.ownerType === "test"
          ? this.get("components", this.get("tests", input.ownerId).componentId)
          : null;
    if (owningComponent?.deletedAt) fail("请先从回收站恢复元件，再添加照片");
    if (typeof input.data !== "string" || input.data.length > 22 * 1024 * 1024)
      fail("单张图片不能超过 15 MB");
    const buffer = Buffer.from(
      input.data.replace(/^data:image\/[^;]+;base64,/, ""),
      "base64",
    );
    if (!buffer.length || buffer.length > 15 * 1024 * 1024)
      fail("图片为空或超过 15 MB");
    const ext = imageType(buffer);
    const filename = `${id()}.${ext}`;
    const file = path.join(this.imagesDir, filename);
    fs.writeFileSync(file, buffer);
    try {
      return this.transaction(() =>
        this.put("attachments", {
          id: id(),
          ownerType: input.ownerType,
          ownerId: input.ownerId,
          name: str(input.name, 200) || this.t("图片"),
          filename,
          size: buffer.length,
          createdAt: now(),
        }),
      );
    } catch (error) {
      fs.rmSync(file, { force: true });
      throw error;
    }
  }
  async backupBuffer() {
    const zip = new JSZip();
    const data = this.snapshot();
    delete data.dataPath;
    const raw = Buffer.from(JSON.stringify(data, null, 2));
    if (raw.length > 50 * 1024 * 1024)
      fail(
        "数据文件超过 50 MB，请关闭应用后额外复制整个数据目录，并联系开发者扩展备份容量",
      );
    const database = Buffer.from(this.db.export());
    const hashes = {
      "ohmstow-data.json": createHash("sha256").update(raw).digest("hex"),
    };
    let totalSize = raw.length + database.length;
    zip.file("ohmstow-data.json", raw);
    zip.file("ohmstow.sqlite", database);
    for (const a of data.attachments) {
      if (
        !safeFileName(a.filename) ||
        !fs.existsSync(path.join(this.imagesDir, a.filename))
      )
        fail("附件缺失：{0}，请检查数据目录", [a.name]);
      const file = path.join(this.imagesDir, a.filename);
      totalSize += fs.statSync(file).size;
      if (totalSize > 512 * 1024 * 1024)
        fail(
          "完整备份总容量超过 512 MB。请关闭应用后复制整个数据目录备份，不要只复制数据库",
        );
      const bytes = fs.readFileSync(file);
      hashes["attachments/" + a.filename] = createHash("sha256")
        .update(bytes)
        .digest("hex");
      zip.file("attachments/" + a.filename, bytes);
    }
    zip.file(
      "manifest.json",
      JSON.stringify(
        {
          app: "ohmstow",
          version: 1,
          createdAt: now(),
          attachments: data.attachments.length,
          sha256: hashes,
        },
        null,
        2,
      ),
    );
    return zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
  }
  markBackup() {
    this.transaction(() => this.setMeta("lastBackup", now()));
  }
  async previewRestore(buffer) {
    if (buffer.length > 512 * 1024 * 1024) fail("备份文件超过 512 MB");
    const zip = await JSZip.loadAsync(buffer);
    let expanded = 0;
    for (const entry of Object.values(zip.files)) {
      const size = entry._data?.uncompressedSize || 0;
      expanded += size;
      if (
        expanded > 512 * 1024 * 1024 ||
        (["ohmstow-data.json", "data.json"].includes(entry.name) &&
          size > 50 * 1024 * 1024) ||
        (entry.name === "manifest.json" && size > 5 * 1024 * 1024) ||
        (entry.name.startsWith("attachments/") && size > 15 * 1024 * 1024)
      )
        fail("备份解压容量超出限制");
    }
    const manifest = JSON.parse(
      await (zip.file("manifest.json") || fail("缺少备份清单")).async("string"),
    );
    const dataEntry =
      manifest.app === "ohmstow" && manifest.version === 1
        ? "ohmstow-data.json"
        : legacyBackupDataEntry(manifest);
    const raw = await (zip.file(dataEntry) || fail("缺少备份数据")).async(
      "string",
    );
    if (raw.length > 50 * 1024 * 1024) fail("数据文件过大");
    const verify = (name, bytes) => {
      if (
        manifest.sha256 &&
        (typeof manifest.sha256[name] !== "string" ||
          createHash("sha256").update(bytes).digest("hex") !==
            manifest.sha256[name])
      )
        fail("备份完整性检查失败：{0}", [name]);
    };
    verify(dataEntry, Buffer.from(raw));
    const data = JSON.parse(raw);
    this.validateRestore(data);
    const images = new Map();
    let total = 0;
    for (const a of data.attachments) {
      if (!safeFileName(a.filename)) fail("备份中存在不安全的附件路径");
      const entry = zip.file("attachments/" + a.filename);
      if (!entry) fail("备份缺少图片：{0}", [a.name]);
      const bytes = await entry.async("nodebuffer");
      total += bytes.length;
      if (total > 512 * 1024 * 1024 || bytes.length > 15 * 1024 * 1024)
        fail("备份图片大小超出限制");
      verify("attachments/" + a.filename, bytes);
      const ext = imageType(bytes);
      if (!a.filename.endsWith("." + ext)) fail("附件格式不匹配");
      images.set(a.filename, bytes);
    }
    return {
      data,
      images,
      summary: {
        components: data.components.length,
        sources: data.sources.length,
        locations: data.locations.length,
        projects: data.projects.length,
        tests: data.tests.length,
        attachments: data.attachments.length,
        createdAt: manifest.createdAt,
      },
    };
  }
  validateRestore(data) {
    if (![1, 2].includes(data.schemaVersion)) fail("不支持的数据版本");
    if (
      data.lastDeletionBackup != null &&
      (typeof data.lastDeletionBackup !== "string" ||
        data.lastDeletionBackup.length > 4000)
    )
      fail("恢复备份路径格式不正确");
    const ids = {};
    for (const c of COLLECTIONS) {
      if (!Array.isArray(data[c]) || data[c].length > 100000)
        fail("备份中的 {0} 格式不正确", [c]);
      ids[c] = new Set();
      for (const row of data[c]) {
        if (
          !row ||
          typeof row.id !== "string" ||
          row.id.length > 100 ||
          ids[c].has(row.id)
        )
          fail("备份包含重复或无效编号");
        ids[c].add(row.id);
      }
    }
    const checkStrings = (row, fields) => {
      for (const field of fields)
        if (typeof row[field] !== "string" || row[field].length > 10000)
          fail("备份字段 {0} 格式不正确", [field]);
    };
    for (const collection of ["sources", "locations", "projects"])
      for (const row of data[collection])
        checkStrings(row, [
          "name",
          "notes",
          "parentId",
          "status",
          "date",
          "createdAt",
          "updatedAt",
        ]);
    for (const collection of ["packages", "categories"])
      for (const row of data[collection]) checkStrings(row, ["name"]);
    for (const row of data.tests)
      checkStrings(row, [
        "componentId",
        "date",
        "method",
        "conditions",
        "result",
        "conclusion",
        "notes",
        "createdAt",
      ]);
    for (const row of data.movements) {
      checkStrings(row, [
        "componentId",
        "kind",
        "note",
        "projectId",
        "createdAt",
      ]);
      if (
        ![
          "initial",
          "in",
          "out",
          "use",
          "return",
          "edit",
          "test",
          "location",
          "status",
          "archive",
          "restore",
          "trash",
          "recover",
        ].includes(row.kind)
      )
        fail("库存流水类型无效");
    }
    for (const row of data.attachments)
      checkStrings(row, [
        "ownerType",
        "ownerId",
        "name",
        "filename",
        "createdAt",
      ]);
    const codes = new Set();
    const ref = (c, k) => {
      if (k && !ids[c].has(k)) fail("备份包含无效关联");
    };
    for (const c of data.components) {
      checkStrings(c, [
        "code",
        "name",
        "model",
        "marking",
        "category",
        "package",
        "unit",
        "sourceId",
        "locationId",
        "specs",
        "notes",
        "datasheet",
        "createdAt",
        "updatedAt",
      ]);
      if (
        typeof c.quantity !== "number" ||
        typeof c.threshold !== "number" ||
        typeof c.archived !== "boolean" ||
        typeof c.estimated !== "boolean" ||
        !/^BP-\d{6,16}$/.test(c.code) ||
        !Number.isSafeInteger(Number(c.code.slice(3))) ||
        (c.quantity === 0 && c.status !== "depleted") ||
        (c.quantity > 0 && c.status === "depleted")
      )
        fail("元件字段或库存状态不正确");
      if (
        c.deletedAt !== undefined &&
        (typeof c.deletedAt !== "string" ||
          !/^\d{4}-\d{2}-\d{2}T/.test(c.deletedAt) ||
          !Number.isFinite(Date.parse(c.deletedAt)) ||
          c.deletedAt.length > 40 ||
          !c.archived ||
          typeof c.archivedBeforeDelete !== "boolean")
      )
        fail("回收站元件字段无效");
      if (c.deletedAt === undefined && c.archivedBeforeDelete !== undefined)
        fail("回收站恢复状态无效");
      int(c.quantity, "库存");
      int(c.threshold ?? 5, "低库存值");
      if (
        !STATUSES.includes(c.status) ||
        !str(c.code) ||
        codes.has(c.code) ||
        typeof c.name !== "string" ||
        !["single", "batch"].includes(c.mode) ||
        (c.mode === "single" && c.quantity > 1)
      )
        fail("元件数据无效");
      codes.add(c.code);
      ref("sources", c.sourceId);
      ref("locations", c.locationId);
    }
    const largestCode = data.components.reduce(
      (max, c) => Math.max(max, Number(c.code.slice(3))),
      0,
    );
    if (
      data.sequence !== undefined &&
      (!Number.isSafeInteger(data.sequence) || data.sequence < largestCode)
    )
      fail("元件编号序列无效");
    for (const t of data.tests) {
      if (
        !ids.components.has(t.componentId) ||
        !["pass", "fail", "suspect", "unknown"].includes(t.conclusion)
      )
        fail("检测记录无效");
    }
    for (const m of data.movements) {
      if (!ids.components.has(m.componentId)) fail("流水关联无效");
      ref("projects", m.projectId);
      int(m.after, "流水库存");
      int(m.delta, "流水变动", -1000000000);
    }
    const ledgers = new Map();
    for (const m of data.movements) {
      if (!ledgers.has(m.componentId)) ledgers.set(m.componentId, []);
      ledgers.get(m.componentId).push(m);
    }
    for (const c of data.components) {
      const ledger = ledgers.get(c.id) || [];
      if (ledger.reduce((s, m) => s + m.delta, 0) !== c.quantity)
        fail("备份库存与流水不一致");
      const projects = new Map();
      for (const m of ledger)
        if (["use", "return"].includes(m.kind)) {
          if (!m.projectId) fail("项目流水缺少项目");
          projects.set(m.projectId, (projects.get(m.projectId) || 0) - m.delta);
        }
      for (const n of projects.values())
        if (n < 0) fail("项目退回数量超过领用数量");
    }
    const parents = new Map(data.locations.map((l) => [l.id, l.parentId]));
    for (const l of data.locations) {
      ref("locations", l.parentId);
      const seen = new Set([l.id]);
      let p = l.parentId;
      while (p) {
        if (seen.has(p)) fail("备份的位置层级存在循环");
        seen.add(p);
        p = parents.get(p);
      }
    }
    for (const a of data.attachments) {
      const c = {
        component: "components",
        source: "sources",
        project: "projects",
        test: "tests",
      }[a.ownerType];
      if (!c || !ids[c].has(a.ownerId) || !safeFileName(a.filename))
        fail("附件关联无效");
    }
    if (!data.settings || typeof data.settings.name !== "string")
      fail("备份设置无效");
    if (
      data.settings.language !== undefined &&
      !validLanguage(data.settings.language)
    )
      fail("无效的语言设置");
    int(data.settings.lowStock ?? 5, "默认低库存值");
    for (const [key, max] of [
      ["cameraDeviceId", 1024],
      ["cameraLabel", 500],
    ]) {
      if (
        data.settings[key] !== undefined &&
        (typeof data.settings[key] !== "string" ||
          data.settings[key].length > max)
      )
        fail("备份中的摄像头偏好无效");
    }
  }
  restore(preview) {
    const written = [];
    try {
      for (const [filename, buffer] of preview.images) {
        const file = path.join(this.imagesDir, filename);
        if (fs.existsSync(file)) {
          if (!fs.readFileSync(file).equals(buffer))
            fail("附件文件冲突，恢复已停止");
        } else {
          fs.writeFileSync(file, buffer);
          written.push(file);
        }
      }
      this.transaction(() => {
        this.db.run("DELETE FROM records");
        for (const c of COLLECTIONS)
          for (const row of preview.data[c]) this.put(c, row);
        this.setMeta("settings", {
          ...preview.data.settings,
          language: validLanguage(preview.data.settings.language)
            ? preview.data.settings.language
            : this.meta("settings").language,
        });
        this.setMeta(
          "sequence",
          Math.max(
            preview.data.sequence || 0,
            preview.data.components.reduce(
              (max, c) => Math.max(max, Number(c.code.replace("BP-", "")) || 0),
              0,
            ),
          ),
        );
        this.setMeta("lastBackup", preview.data.lastBackup || null);
        this.setMeta(
          "lastDeletionBackup",
          preview.data.lastDeletionBackup || null,
        );
      });
    } catch (error) {
      for (const file of written) fs.rmSync(file, { force: true });
      throw error;
    }
    return this.snapshot();
  }
  close() {
    this.db.close();
  }
}
module.exports = { Store, COLLECTIONS, STATUSES, PACKAGES };
