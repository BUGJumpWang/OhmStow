// Load authored renderer utilities in Node tests with a deterministic preload locale.
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const ts = require("typescript");
function loadRendererModule(file, locale = "zh-CN") {
  const cache = new Map();
  function load(filename) {
    filename = path.resolve(filename);
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const localRequire = createRequire(filename);
    const requireRenderer = (name) => {
      if (name.startsWith(".")) {
        const candidate = path.resolve(path.dirname(filename), name);
        if (fs.existsSync(candidate + ".ts")) return load(candidate + ".ts");
      }
      return localRequire(name);
    };
    const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    new Function("exports", "require", "module", "window", output)(
      module.exports,
      requireRenderer,
      module,
      { ohmstow: { locale } },
    );
    return module.exports;
  }
  return load(file);
}
module.exports = { loadRendererModule };
