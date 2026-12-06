const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const [name, ...args] = process.argv.slice(2);
if (!name || !args.length)
  throw new Error(
    "Usage: node scripts/background.cjs log-name node-script [args]",
  );
const dir = path.join(__dirname, "..");
const fd = fs.openSync(path.join(dir, name + ".log"), "a");
const child = spawn(process.execPath, args, {
  cwd: dir,
  detached: true,
  stdio: ["ignore", fd, fd],
  env: {
    ...process.env,
    ELECTRON_RUN_AS_NODE: undefined,
    ELECTRON_MIRROR: "https://npmmirror.com/mirrors/electron/",
  },
});
child.unref();
console.log("Background process", child.pid);
