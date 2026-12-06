const path = require("node:path");
const metadata = require("../package.json");
const PUBLIC_NAME = "OhmStow";
const PRODUCT_NAME = "元芯仓";
const PUBLIC_TITLE = metadata.description;
function configureIdentity(app) {
  app.setName(PUBLIC_NAME);
  app.setPath("userData", path.join(app.getPath("appData"), "OhmStow"));
}
function inventoryDirectory(app, env = process.env) {
  return (
    env.OHMSTOW_DATA_DIR || path.join(app.getPath("userData"), "inventory")
  );
}
module.exports = {
  PUBLIC_NAME,
  PRODUCT_NAME,
  PUBLIC_TITLE,
  configureIdentity,
  inventoryDirectory,
};
