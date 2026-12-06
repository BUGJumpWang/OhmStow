const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { Store } = require("../electron/store.cjs");
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR0cAAAAASUVORK5CYII=";
async function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ohmstow-deletion-test-"));
  const store = await Store.open(dir);
  t.after(() => {
    try {
      store.close();
    } catch {}
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return store;
}
function records(s) {
  return {
    components: s.all("components"),
    tests: s.all("tests"),
    movements: s.all("movements"),
    attachments: s.all("attachments"),
  };
}
function photos(s, ownerType, ownerId) {
  return s.addAttachment({
    ownerType,
    ownerId,
    name: "TEST-PHOTO.png",
    data: png,
  });
}
function populate(s) {
  const source = s.saveEntity({ collection: "sources", name: "TEST-SOURCE" });
  const project = s.saveEntity({
    collection: "projects",
    name: "TEST-PROJECT",
  });
  const location = s.saveEntity({ collection: "locations", name: "TEST-BOX" });
  const c = s.saveComponent({
    name: "TEST-REMOVE",
    quantity: 7,
    sourceId: source.id,
    locationId: location.id,
  });
  s.adjust({
    componentId: c.id,
    kind: "use",
    amount: 2,
    projectId: project.id,
  });
  const test = s.saveTest({
    componentId: c.id,
    result: "TEST-RESULT",
    conclusion: "pass",
  });
  photos(s, "component", c.id);
  photos(s, "test", test.id);
  photos(s, "source", source.id);
  photos(s, "project", project.id);
  return { c: s.get("components", c.id), test, source, project, location };
}

test("移入回收站保留数量、照片、检测和项目流转，停止写入，恢复不丢数据", async (t) => {
  const s = await fixture(t);
  const { c, test } = populate(s);
  const before = records(s);
  s.trashComponents({ ids: [c.id] });
  const deleted = s.get("components", c.id);
  assert.ok(deleted.deletedAt);
  assert.equal(deleted.archived, true);
  assert.equal(deleted.archivedBeforeDelete, false);
  assert.equal(deleted.quantity, c.quantity);
  assert.deepEqual(s.all("tests"), before.tests);
  assert.deepEqual(s.all("attachments"), before.attachments);
  assert.equal(s.all("movements").length, before.movements.length + 1);
  assert.equal(s.all("movements")[0].kind, "trash");
  assert.throws(() => s.saveComponent({ ...c, name: "TEST-WRITE" }), /回收站/);
  assert.throws(() => s.adjust({ componentId: c.id, kind: "in", amount: 1 }));
  assert.throws(() =>
    s.saveTest({ componentId: c.id, result: "TEST", conclusion: "pass" }),
  );
  assert.throws(
    () => s.archiveComponent({ id: c.id, archived: false }),
    /回收站/,
  );
  assert.throws(() => photos(s, "component", c.id), /回收站/);
  assert.throws(() => photos(s, "test", test.id), /回收站/);
  s.recoverComponents({ ids: [c.id] });
  const recovered = s.get("components", c.id);
  assert.equal(recovered.deletedAt, undefined);
  assert.equal(recovered.archivedBeforeDelete, undefined);
  assert.equal(recovered.archived, false);
  assert.equal(recovered.quantity, c.quantity);
  assert.equal(s.all("movements")[0].kind, "recover");
  s.validateRestore(s.snapshot());
});
test("归档和回收站独立，混合批量恢复回到删除前状态，重启保留", async (t) => {
  const s = await fixture(t);
  const a = s.saveComponent({ quantity: 1 });
  const b = s.saveComponent({ quantity: 3 });
  s.archiveComponent({ id: b.id, archived: true });
  s.trashComponents({ ids: [a.id, b.id] });
  const disk = await Store.open(s.dir);
  assert.equal(
    disk.get("components", a.id).deletedAt,
    s.get("components", a.id).deletedAt,
  );
  disk.close();
  s.recoverComponents({ ids: [a.id, b.id] });
  assert.equal(s.get("components", a.id).archived, false);
  assert.equal(s.get("components", b.id).archived, true);
  s.validateRestore(s.snapshot());
});
test("批量删除校验、恢复校验和磁盘失败不会出现半批结果", async (t) => {
  const s = await fixture(t);
  const a = s.saveComponent({ quantity: 1 }),
    b = s.saveComponent({ quantity: 2 });
  const before = records(s);
  for (const ids of [[], [a.id, a.id], [a.id, "TEST-MISSING"], [1]])
    assert.throws(() => s.trashComponents({ ids }));
  assert.deepEqual(records(s), before);
  assert.throws(() => s.recoverComponents({ ids: [a.id] }));
  const persist = s.persist;
  s.persist = () => {
    throw new Error("TEST-DISK");
  };
  assert.throws(() => s.trashComponents({ ids: [a.id, b.id] }), /TEST-DISK/);
  assert.deepEqual(records(s), before);
  s.persist = persist;
  s.trashComponents({ ids: [a.id] });
  assert.throws(() => s.trashComponents({ ids: [b.id, a.id] }));
  assert.equal(s.get("components", b.id).deletedAt, undefined);
  assert.throws(() => s.recoverComponents({ ids: [a.id, b.id] }));
  assert.ok(s.get("components", a.id).deletedAt);
});
test("永久删除限回收站且核对完整编号，先备份再级联移除，保留其他档案和元件", async (t) => {
  const s = await fixture(t);
  const { c, test, source, project, location } = populate(s);
  const kept = s.saveComponent({ name: "TEST-KEEP", quantity: 4 });
  const keptPhoto = photos(s, "component", kept.id);
  const before = records(s);
  await assert.rejects(
    s.permanentlyDeleteComponent({ id: c.id, confirmation: c.code }),
    /先将元件/,
  );
  s.trashComponents({ ids: [c.id] });
  await assert.rejects(
    s.permanentlyDeleteComponent({ id: c.id, confirmation: "WRONG" }),
    /完整元件编号/,
  );
  const removedPhotos = s
    .all("attachments")
    .filter((a) => a.ownerId === c.id || a.ownerId === test.id);
  const result = await s.permanentlyDeleteComponent({
    id: c.id,
    confirmation: c.code,
  });
  assert.equal(result.cleanupPending, 0);
  assert.ok(fs.existsSync(result.backupPath));
  assert.equal(s.get("components", c.id), null);
  assert.equal(s.get("tests", test.id), null);
  assert.equal(
    s.all("movements").filter((m) => m.componentId === c.id).length,
    0,
  );
  for (const a of removedPhotos)
    assert.equal(fs.existsSync(path.join(s.imagesDir, a.filename)), false);
  assert.ok(fs.existsSync(path.join(s.imagesDir, keptPhoto.filename)));
  assert.ok(s.get("components", kept.id));
  assert.ok(s.get("sources", source.id));
  assert.ok(s.get("projects", project.id));
  assert.ok(s.get("locations", location.id));
  assert.equal(s.all("attachments").length, before.attachments.length - 2);
  assert.equal(s.snapshot().lastDeletionBackup, result.backupPath);
  s.validateRestore(s.snapshot());
  const restored = await fixture(t);
  restored.restore(
    await restored.previewRestore(fs.readFileSync(result.backupPath)),
  );
  assert.ok(restored.get("components", c.id).deletedAt);
  restored.recoverComponents({ ids: [c.id] });
  assert.equal(restored.get("components", c.id).quantity, c.quantity);
  assert.equal(restored.all("tests").length, 1);
  assert.equal(restored.all("attachments").length, before.attachments.length);
  for (const a of removedPhotos)
    assert.ok(fs.existsSync(path.join(restored.imagesDir, a.filename)));
});
test("备份生成或备份落盘失败时不执行永久删除，锁可释放后重试", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1 });
  photos(s, "component", c.id);
  s.trashComponents({ ids: [c.id] });
  const before = records(s),
    backup = s.backupBuffer;
  s.backupBuffer = async () => {
    throw new Error("TEST-BACKUP-FAIL");
  };
  await assert.rejects(
    s.permanentlyDeleteComponent({ id: c.id, confirmation: c.code }),
    /TEST-BACKUP-FAIL/,
  );
  assert.deepEqual(records(s), before);
  s.backupBuffer = backup;
  fs.writeFileSync(path.join(s.dir, "recovery"), "TEST-BLOCK-DIRECTORY");
  await assert.rejects(
    s.permanentlyDeleteComponent({ id: c.id, confirmation: c.code }),
  );
  assert.deepEqual(records(s), before);
  fs.unlinkSync(path.join(s.dir, "recovery"));
  const result = await s.permanentlyDeleteComponent({
    id: c.id,
    confirmation: c.code,
  });
  assert.ok(result.backupPath);
});
test("删除事务磁盘失败保留数据库与图片，已有恢复备份不被撤销", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1 });
  const photo = photos(s, "component", c.id);
  s.trashComponents({ ids: [c.id] });
  const before = records(s),
    persist = s.persist;
  s.persist = () => {
    throw new Error("TEST-PERSIST-FAIL");
  };
  await assert.rejects(
    s.permanentlyDeleteComponent({ id: c.id, confirmation: c.code }),
    /TEST-PERSIST-FAIL/,
  );
  s.persist = persist;
  assert.deepEqual(records(s), before);
  assert.ok(fs.existsSync(path.join(s.imagesDir, photo.filename)));
  assert.equal(
    fs
      .readdirSync(path.join(s.dir, "recovery"))
      .filter((name) => name.endsWith(".zip")).length,
    1,
  );
  s.validateRestore(s.snapshot());
});
test("永久删除期间阻止并发写入和二次删除，保证备份与删除前状态一致", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1 });
  s.trashComponents({ ids: [c.id] });
  let release;
  const original = s.backupBuffer;
  s.backupBuffer = async () => {
    await new Promise((r) => (release = r));
    return original.call(s);
  };
  const deletion = s.permanentlyDeleteComponent({
    id: c.id,
    confirmation: c.code,
  });
  assert.throws(() => s.saveComponent({ quantity: 9 }), /正在备份/);
  assert.throws(() => s.recoverComponents({ ids: [c.id] }), /正在备份/);
  await assert.rejects(
    s.permanentlyDeleteComponent({ id: c.id, confirmation: c.code }),
    /正在备份/,
  );
  release();
  await deletion;
  assert.equal(s.saveComponent({ quantity: 1 }).code, "BP-000002");
});
test("永久删除后的编号不复用，备份恢复保留编号高水位并兼容旧版 schema=1", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1 });
  s.trashComponents({ ids: [c.id] });
  await s.permanentlyDeleteComponent({ id: c.id, confirmation: c.code });
  const restored = await fixture(t);
  restored.restore(await restored.previewRestore(await s.backupBuffer()));
  assert.equal(restored.saveComponent({ quantity: 1 }).code, "BP-000002");
  const legacy = restored.snapshot();
  legacy.schemaVersion = 1;
  delete legacy.sequence;
  delete legacy.lastDeletionBackup;
  restored.validateRestore(legacy);
  restored.restore({ data: legacy, images: new Map() });
  assert.equal(restored.snapshot().schemaVersion, 2);
  const invalid = restored.snapshot();
  invalid.sequence = 0;
  assert.throws(() => restored.validateRestore(invalid), /编号序列/);
});
test("恢复备份拒绝伪造回收站字段与非布尔恢复状态", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1 });
  s.trashComponents({ ids: [c.id] });
  for (const change of [
    { deletedAt: "" },
    { deletedAt: 5 },
    { archived: false },
    { archivedBeforeDelete: "false" },
  ]) {
    const data = s.snapshot();
    Object.assign(data.components[0], change);
    assert.throws(() => s.validateRestore(data), /回收站/);
  }
  const data = s.snapshot();
  delete data.components[0].deletedAt;
  assert.throws(() => s.validateRestore(data), /回收站/);
});
test("正常、归档与回收站过滤互斥，回收站可搜索，旧数据没有删除字段也能显示", async (t) => {
  const lib = require("../scripts/load-renderer-test.cjs").loadRendererModule(
    path.join(__dirname, "../src/lib.ts"),
  );
  const s = await fixture(t);
  const c = s.saveComponent({ name: "TEST-TRASH-SEARCH", quantity: 1 });
  let current = s.get("components", c.id);
  assert.equal(
    lib.matchComponent(current, s.snapshot(), "", lib.emptyFilter),
    true,
  );
  s.trashComponents({ ids: [c.id] });
  current = s.get("components", c.id);
  assert.equal(
    lib.matchComponent(current, s.snapshot(), "", lib.emptyFilter),
    false,
  );
  assert.equal(
    lib.matchComponent(current, s.snapshot(), "", {
      ...lib.emptyFilter,
      archived: true,
    }),
    false,
  );
  assert.equal(
    lib.matchComponent(current, s.snapshot(), "TRASH", {
      ...lib.emptyFilter,
      trashed: true,
    }),
    true,
  );
  assert.equal(
    lib.matchComponent(current, s.snapshot(), "NO-MATCH", {
      ...lib.emptyFilter,
      trashed: true,
    }),
    false,
  );
});

test("图片被占用时明确报告未清理数，共享图片不误删其他档案", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ quantity: 1 });
  const kept = s.saveComponent({ quantity: 1 });
  const photo = photos(s, "component", c.id);
  s.transaction(() =>
    s.put("attachments", {
      ...photo,
      id: require("node:crypto").randomUUID(),
      ownerId: kept.id,
    }),
  );
  s.trashComponents({ ids: [c.id] });
  const shared = await s.permanentlyDeleteComponent({
    id: c.id,
    confirmation: c.code,
  });
  assert.equal(shared.cleanupPending, 0);
  assert.ok(fs.existsSync(path.join(s.imagesDir, photo.filename)));
  const d = s.saveComponent({ quantity: 1 });
  const blocked = photos(s, "component", d.id);
  s.trashComponents({ ids: [d.id] });
  const remove = fs.rmSync;
  fs.rmSync = (file, options) => {
    if (file === path.join(s.imagesDir, blocked.filename))
      throw new Error("TEST-FILE-LOCK");
    return remove(file, options);
  };
  let result;
  try {
    result = await s.permanentlyDeleteComponent({
      id: d.id,
      confirmation: d.code,
    });
  } finally {
    fs.rmSync = remove;
  }
  assert.equal(result.cleanupPending, 1);
  assert.equal(s.get("components", d.id), null);
  assert.ok(fs.existsSync(result.backupPath));
  assert.ok(fs.existsSync(path.join(s.imagesDir, blocked.filename)));
  s.validateRestore(s.snapshot());
});
test("旧版数据库可升级，写入后 schema=2 避免旧版程序忽略回收站语义", async (t) => {
  const s = await fixture(t);
  const c = s.saveComponent({ name: "TEST-LEGACY", quantity: 2 });
  s.db.run("PRAGMA user_version=1");
  s.persist();
  const upgraded = await Store.open(s.dir);
  t.after(() => upgraded.close());
  assert.equal(upgraded.get("components", c.id).quantity, 2);
  upgraded.trashComponents({ ids: [c.id] });
  const disk = new upgraded.SQL.Database(fs.readFileSync(upgraded.file));
  assert.equal(disk.exec("PRAGMA user_version")[0].values[0][0], 2);
  disk.close();
});
