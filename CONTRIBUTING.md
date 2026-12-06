# 参与贡献

本项目代码采用 MIT License。提交贡献前请确认你有权按本项目许可提交，不要混入来源不明的代码、图片、字体或商业素材；第三方内容应保留其独立版权与许可。

## 本地验证

使用 Node.js 22 LTS / 24 LTS；完整桌面验证当前面向 Windows x64。

```text
npm ci
npm run typecheck
npm test
npm run licenses:check
npm run build
npm run test:ui
```

修改依赖后运行 npm run licenses 并检查 third-party-licenses/ 与 THIRD_PARTY_NOTICES.md 的变化；不要仅凭扫描器推测填补未知许可证。Windows 发布还需执行目录版 / 单文件版冒烟测试。

## 数据空间与语言回归

- 当前应用只使用 %APPDATA%/OhmStow/inventory/ohmstow.sqlite（副本 ohmstow.sqlite.previous）、app=ohmstow 备份、window.ohmstow IPC 和 OHMSTOW_* 环境变量。新工作台为空，不扫描、自动迁移或删除旧 Blueparts 数据；旧数据回归只可使用隔离夹具，确认其保持原样。
- 语言为 zh-CN / en-US；首次在 app ready 后依据 app.getSystemLocale() 的 Windows 区域“格式”，而非 app.getLocale() 的 UI 语言。已保存偏好优先。测试覆盖 zh 开头与其他区域、保存后重启以及系统区域后续改变。
- OHMSTOW_TEST_LOCALE 仅允许在测试中与隔离 OHMSTOW_DATA_DIR 配合使用，不让真实个人工作台参与测试。
- 共用 electron/locales/en-US.json，中文键 trim 并合并连续空白，参数使用 {0} 等模板；参数和用户存储文本不可翻译。后端 translate / resolveLanguage 与前端 t / getLanguage 必须保持一致。
- preload 必须在前端模块导入前，经可信主框架同步 IPC 暴露 window.ohmstow.locale；语言切换先 saveSettings，再重新载入 renderer 并返回设置页，覆盖模块级标签。不得用保存语言覆盖摄像头或其他设置。
- 回归必须保留库存不可改写流水、照片暂存与确认、仅视频摄像头权限、回收站 / 归档隔离及永久删除前完整恢复 ZIP 的安全约束。

测试仅使用隔离临时数据。不要把自己的数据库、备份、照片、访问令牌、环境配置或 .local/ 会话工作文件提交到仓库。公开截图应使用 TEST- 数据，并遮盖个人路径。

设置页的设计署名不是第三方作者归属声明，也不增加超出 MIT 的强制界面展示条款。
