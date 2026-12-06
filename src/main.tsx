import { APP_ALIAS, APP_NAME } from "./branding";
import { getLanguage, t } from "./i18n";
import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import App from "./App";
import "./styles.css";
import "./readability.css";
import "./open-source.css";
import "./i18n.css";
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: string }
> {
  state = { error: "" };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    if (this.state.error)
      return (
        <div className="startup-screen">
          <h2>{t("页面遇到了问题")}</h2>
          <p>{this.state.error}</p>
          <p>{t("数据库中的记录会保留。重新打开页面即可重试。")}</p>
          <button className="button primary" onClick={() => location.reload()}>
            {t("重新加载")}
          </button>
        </div>
      );
    return this.props.children;
  }
}
document.documentElement.lang = getLanguage();
document.title = `${getLanguage() === "en-US" ? APP_ALIAS : APP_NAME} · ${t("本地电子拆件库存管理")}`;
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
