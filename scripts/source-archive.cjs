const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const JSZip = require("jszip");
const { collectSourceFiles } = require("./source-files.cjs");
const { buildDocuments, verifyDocuments } = require("./licenses.cjs");
(async () => {
  const root = path.resolve(__dirname, "..");
  const pkg = require("../package.json");
  if (verifyDocuments(root, buildDocuments(root)).length)
    throw new Error("请先运行 npm run licenses，确保发布包含最新的第三方许可");
  const executable = pkg.build.portable.artifactName.replace(
    "${version}",
    pkg.version,
  );
  const source = executable.replace("-Windows.exe", "-Source.zip");
  const prefix =
    executable.slice(0, executable.indexOf("-" + pkg.version + "-")) +
    "-Source/";
  const zip = new JSZip();
  const files = collectSourceFiles(root);
  for (const file of files)
    zip.file(prefix + file, fs.readFileSync(path.join(root, file)));
  fs.mkdirSync(path.join(root, "release"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "release", source),
    await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    }),
  );
  const names = [executable, source];
  const sums =
    names
      .map(
        (name) =>
          crypto
            .createHash("sha256")
            .update(fs.readFileSync(path.join(root, "release", name)))
            .digest("hex") +
          "  " +
          name,
      )
      .join("\n") + "\n";
  fs.writeFileSync(path.join(root, "release", "SHA256SUMS.txt"), sums);
  fs.copyFileSync(
    path.join(root, "使用说明.txt"),
    path.join(root, "release", "使用说明.txt"),
  );
  console.log(
    "Source archive, release instructions and SHA256SUMS.txt created; " +
      files.length +
      " explicitly allowed source/license files.",
  );
  for (const name of names)
    console.log(
      name +
        " " +
        (
          fs.statSync(path.join(root, "release", name)).size /
          1024 /
          1024
        ).toFixed(2) +
        " MB",
    );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
