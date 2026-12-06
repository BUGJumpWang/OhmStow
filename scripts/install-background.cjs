const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const fd = fs.openSync(path.join(__dirname, "../install.log"), "a");
const cli = path.join(
  path.dirname(process.execPath),
  "node_modules/npm/bin/npm-cli.js",
);
const child = spawn(process.execPath, [cli, "install"], {
  cwd: path.join(__dirname, ".."),
  detached: true,
  stdio: ["ignore", fd, fd],
  env: {
    ...process.env,
    ELECTRON_MIRROR: "https://npmmirror.com/mirrors/electron/",
  },
});
child.unref();
console.log("安装进程已启动", child.pid);
