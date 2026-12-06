const { spawn } = require("node:child_process");
const http = require("node:http");
const path = require("node:path");
const vite = spawn(
  process.execPath,
  [
    path.join(__dirname, "../node_modules/vite/bin/vite.js"),
    "--host",
    "127.0.0.1",
  ],
  { stdio: "inherit" },
);
let desktop;
let closed = false;
function cleanup(code = 0) {
  if (closed) return;
  closed = true;
  desktop?.kill();
  vite.kill();
  process.exit(code);
}
function poll() {
  if (closed) return;
  const req = http.get("http://127.0.0.1:5173", (res) => {
    res.resume();
    if (res.statusCode === 200) {
      desktop = spawn(require("electron"), ["."], {
        stdio: "inherit",
        env: { ...process.env, OHMSTOW_DEV: "1", ELECTRON_RUN_AS_NODE: "" },
      });
      desktop.on("exit", (code) => cleanup(code || 0));
    } else setTimeout(poll, 300);
  });
  req.on("error", () => setTimeout(poll, 300));
}
vite.on("exit", (code) => cleanup(code || 0));
process.on("SIGINT", () => cleanup());
process.on("SIGTERM", () => cleanup());
poll();
