const fs = require("node:fs");
const path = require("node:path");
function licenseDirectory(app, resourcesPath = process.resourcesPath) {
  return app.isPackaged
    ? path.join(resourcesPath, "open-source")
    : path.join(__dirname, "..");
}
function readLicenseInfo(app, resourcesPath) {
  const dir = licenseDirectory(app, resourcesPath);
  return {
    projectLicense: fs.readFileSync(path.join(dir, "LICENSE"), "utf8"),
    notices: fs.readFileSync(path.join(dir, "THIRD_PARTY_NOTICES.md"), "utf8"),
    directory: dir,
  };
}
module.exports = { licenseDirectory, readLicenseInfo };
