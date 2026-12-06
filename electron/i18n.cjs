const catalog = require("./locales/en-US.json");
const normalize = (text) => String(text).trim().replace(/\s+/g, " ");
function resolveLanguage(locale) {
  return /^zh/i.test(String(locale ?? "")) ? "zh-CN" : "en-US";
}
function translate(text, language, values = []) {
  const key = normalize(text);
  const template =
    language === "en-US" && Object.hasOwn(catalog, key) ? catalog[key] : key;
  return template.replace(/\{(\d+)\}/g, (token, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : token,
  );
}
module.exports = { translate, resolveLanguage };
