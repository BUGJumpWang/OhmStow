# 项目与素材说明

## 项目代码与署名

元芯仓 / OhmStow 的本项目代码、文档及自绘应用图标按根目录 LICENSE 中的 MIT License 发布；第三方内容除外，继续适用各自许可证。

Designed By BUGJumpWang 是项目设计署名，不表示 BUGJumpWang 编写或拥有第三方库、字体及图标的版权。MIT 不要求必须在界面展示本署名；再发布时应保留 LICENSE 中要求的版权和许可文本。

本项目使用 AI 辅助开发。AI 辅助生成不构成代码唯一性、可登记著作权、商标可用性或不侵权的保证。第三方版权归其各自权利人。

## 名称与数据空间

公开名称采用元芯仓 / OhmStow，不再将旧开发名称及作者姓名作为产品品牌；作者的 Designed By BUGJumpWang 设计署名与 MIT 版权署名保留。本项目与使用 BlueParts 等名称的企业无隶属、授权或背书关系。

1.3.0 使用独立的 %APPDATA%/OhmStow/inventory/ 数据空间，数据库为 ohmstow.sqlite（副本为 ohmstow.sqlite.previous），备份 app=ohmstow，IPC 为 window.ohmstow，开发 / 测试变量使用 OHMSTOW_*。新工作台从空库存开始，不自动读取、迁移或删除旧 Blueparts 数据。旧数据应由旧程序另行备份保管，不要手动改名为新数据库。

中文名、英文名和图标未完成正式商标近似清查；公开网页初筛不能排除未被收录的同名或近似在先权利，也不保证域名、账号或商标可注册。不能以本文件或普通搜索结果作为商标权证明。MIT 许可不构成第三方商标授权。README 的小字“（名字随便起的，如遇侵权请联系我更改）”只是名称说明及联系意愿，不构成法律清查、无侵权保证或免责。

## 图标、字体与截图

- assets/name-note.svg 为自绘文字 SVG，仅使用系统字体回退，不嵌入或分发字体文件。
- assets/icon.png 和 icon.ico 由 scripts/make-icon.py 的几何绘制生成，不依赖外部图片素材。该来源记录不保证图形具有独占性或不存在近似商标。
- 界面通用图标（包括部分芯片图形）来自 Lucide，ISC 许可，包含 Feather 的版权信息；不将其作为独占的原创设计宣称。
- Inter 字体按 OFL-1.1 单独许可，保留其原始许可及版权声明，不改授 MIT。
- 设置页手写署名使用系统自带字体回退和自绘装饰线，没有打包或复制 Windows 字体文件。
- docs/screenshots 中 TEST- 记录、Chromium 测试画面及合成测试图片仅用于验证，不是用户库存照片；个人数据和自行导入的图片不因本项目开源而自动获得 MIT 授权。

完整运行依赖清单及原始许可文本见 THIRD_PARTY_NOTICES.md、third-party-licenses/。Electron / Chromium 的运行时声明随程序一并分发。
