function isAppPage(value, expected) {
  try {
    const canonical = (input) => {
      const url = new URL(input);
      url.hash = "";
      url.search = "";
      return url.href.replace(/%([0-9a-f]{2})/gi, (escaped, hex) => {
        const character = String.fromCharCode(parseInt(hex, 16));
        return /[A-Za-z0-9._~-]/.test(character)
          ? character
          : escaped.toUpperCase();
      });
    };
    return canonical(value) === canonical(expected);
  } catch {
    return false;
  }
}
function allowCameraCheck(permission, details) {
  return (
    permission === "media" &&
    details.isMainFrame === true &&
    details.mediaType === "video"
  );
}
function allowCameraRequest(permission, details) {
  return (
    permission === "media" &&
    details.isMainFrame === true &&
    Array.isArray(details.mediaTypes) &&
    details.mediaTypes.length > 0 &&
    details.mediaTypes.every((type) => type === "video")
  );
}
module.exports = { isAppPage, allowCameraCheck, allowCameraRequest };
