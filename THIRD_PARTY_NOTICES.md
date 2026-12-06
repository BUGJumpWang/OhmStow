# 第三方许可与版权声明

本项目自有代码采用 MIT；以下第三方软件、字体和图标仍按其原始许可证分发，不被重新授权为本项目 MIT。

由 scripts/licenses.cjs 根据 package-lock.json 与已安装包生成。范围为所有 npm 生产依赖（含本地字体、图标）及实际分发的 Electron/Chromium；不声称开发工具全部随 EXE 分发。源码贡献者通过 npm 安装的开发工具适用其包内独立许可。

- JSZip 的双许可中选择 MIT 分支；保留的上游原文同时含 GPL，不表示本项目选择 GPL。
- Lucide 为 ISC，原文保留 Feather / Cole Bemis 的版权信息。通用图标不是本项目独占设计。
- Inter 字体保持 OFL-1.1；不修改字体，不单独出售字体，也不改授 MIT。系统手写体仅调用已安装字体，不随程序复制。
- isarray 的完整许可位于其 README；saxes 的 npm 包漏带 LICENSE，补充上游公开原文及来源，见 scripts/license-supplements/README.md。
- 已移除旧 unzipper → binary → buffers 依赖链；不使用对缺失许可的自动猜测。

## Electron / Chromium

Electron 45.6.1 的 MIT 及 Chromium 等第三方条款保留在 third-party-licenses/runtime/；目录版根目录另保留 LICENSE.electron.txt 和 LICENSES.chromium.html。portable 单文件自解压后同样带有这些文件。

## npm 生产依赖（90 个安装项）

| 包 | 版本 | 本次使用许可 | 文本 |
| --- | --- | --- | --- |
| @fontsource-variable/inter | 5.3.0 | OFL-1.1 | [原始文本](third-party-licenses/npm/@fontsource-variable__inter@5.3.0/LICENSE.txt) |
| archiver | 5.3.2 | MIT | [原始文本](third-party-licenses/npm/archiver@5.3.2/LICENSE.txt) |
| archiver-utils | 2.1.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__archiver-utils@2.1.0/LICENSE.txt) |
| readable-stream | 2.3.8 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__archiver-utils__node_modules__readable-stream@2.3.8/LICENSE.txt) |
| async | 3.2.6 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__async@3.2.6/LICENSE.txt) |
| bl | 4.1.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__bl@4.1.0/LICENSE.md.txt) |
| brace-expansion | 1.1.22 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__brace-expansion@1.1.22/LICENSE.txt) |
| compress-commons | 4.1.2 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__compress-commons@4.1.2/LICENSE.txt) |
| crc32-stream | 4.0.3 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__crc32-stream@4.0.3/LICENSE.txt) |
| fs-constants | 1.0.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__fs-constants@1.0.0/LICENSE.txt) |
| fs.realpath | 1.0.0 | ISC | [原始文本](third-party-licenses/npm/archiver__node_modules__fs.realpath@1.0.0/LICENSE.txt) |
| glob | 7.2.3 | ISC | [原始文本](third-party-licenses/npm/archiver__node_modules__glob@7.2.3/LICENSE.txt) |
| inflight | 1.0.6 | ISC | [原始文本](third-party-licenses/npm/archiver__node_modules__inflight@1.0.6/LICENSE.txt) |
| lazystream | 1.0.1 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__lazystream@1.0.1/LICENSE.txt) |
| readable-stream | 2.3.8 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__lazystream__node_modules__readable-stream@2.3.8/LICENSE.txt) |
| lodash.defaults | 4.2.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__lodash.defaults@4.2.0/LICENSE.txt) |
| lodash.difference | 4.5.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__lodash.difference@4.5.0/LICENSE.txt) |
| lodash.flatten | 4.4.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__lodash.flatten@4.4.0/LICENSE.txt) |
| lodash.isplainobject | 4.0.6 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__lodash.isplainobject@4.0.6/LICENSE.txt) |
| lodash.union | 4.6.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__lodash.union@4.6.0/LICENSE.txt) |
| minimatch | 3.1.5 | ISC | [原始文本](third-party-licenses/npm/archiver__node_modules__minimatch@3.1.5/LICENSE.txt) |
| normalize-path | 3.0.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__normalize-path@3.0.0/LICENSE.txt) |
| path-is-absolute | 1.0.1 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__path-is-absolute@1.0.1/license.txt) |
| readdir-glob | 1.1.3 | Apache-2.0 | [原始文本](third-party-licenses/npm/archiver__node_modules__readdir-glob@1.1.3/LICENSE.txt) |
| brace-expansion | 2.1.8 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__readdir-glob__node_modules__brace-expansion@2.1.8/LICENSE.txt) |
| minimatch | 5.1.9 | ISC | [原始文本](third-party-licenses/npm/archiver__node_modules__readdir-glob__node_modules__minimatch@5.1.9/LICENSE.txt) |
| safe-buffer | 5.1.2 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__safe-buffer@5.1.2/LICENSE.txt) |
| tar-stream | 2.2.0 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__tar-stream@2.2.0/LICENSE.txt) |
| zip-stream | 4.1.1 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__zip-stream@4.1.1/LICENSE.txt) |
| archiver-utils | 3.0.4 | MIT | [原始文本](third-party-licenses/npm/archiver__node_modules__zip-stream__node_modules__archiver-utils@3.0.4/LICENSE.txt) |
| balanced-match | 1.0.2 | MIT | [原始文本](third-party-licenses/npm/balanced-match@1.0.2/LICENSE.md.txt) |
| base64-js | 1.5.1 | MIT | [原始文本](third-party-licenses/npm/base64-js@1.5.1/LICENSE.txt) |
| bluebird | 3.7.2 | MIT | [原始文本](third-party-licenses/npm/bluebird@3.7.2/LICENSE.txt) |
| buffer | 5.7.1 | MIT | [原始文本](third-party-licenses/npm/buffer@5.7.1/AUTHORS.md.txt) |
| buffer-crc32 | 0.2.13 | MIT | [原始文本](third-party-licenses/npm/buffer-crc32@0.2.13/LICENSE.txt) |
| concat-map | 0.0.1 | MIT | [原始文本](third-party-licenses/npm/concat-map@0.0.1/LICENSE.txt) |
| core-util-is | 1.0.3 | MIT | [原始文本](third-party-licenses/npm/core-util-is@1.0.3/LICENSE.txt) |
| crc-32 | 1.2.2 | Apache-2.0 | [原始文本](third-party-licenses/npm/crc-32@1.2.2/LICENSE.txt) |
| dayjs | 1.11.23 | MIT | [原始文本](third-party-licenses/npm/dayjs@1.11.23/LICENSE.txt) |
| duplexer2 | 0.1.4 | BSD-3-Clause | [原始文本](third-party-licenses/npm/duplexer2@0.1.4/LICENSE.md.txt) |
| readable-stream | 2.3.8 | MIT | [原始文本](third-party-licenses/npm/duplexer2__node_modules__readable-stream@2.3.8/LICENSE.txt) |
| safe-buffer | 5.1.2 | MIT | [原始文本](third-party-licenses/npm/duplexer2__node_modules__safe-buffer@5.1.2/LICENSE.txt) |
| end-of-stream | 1.4.5 | MIT | [原始文本](third-party-licenses/npm/end-of-stream@1.4.5/LICENSE.txt) |
| exceljs | 4.4.0 | MIT | [原始文本](third-party-licenses/npm/exceljs@4.4.0/LICENSE.txt) |
| fs-extra | 11.4.1 | MIT | [原始文本](third-party-licenses/npm/exceljs__node_modules__fs-extra@11.4.1/LICENSE.txt) |
| unzipper | 0.12.3 | MIT | [原始文本](third-party-licenses/npm/exceljs__node_modules__unzipper@0.12.3/LICENSE.txt) |
| fast-csv | 4.3.6 | MIT | [原始文本](third-party-licenses/npm/fast-csv@4.3.6/LICENSE.txt) |
| @fast-csv/format | 4.3.5 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__@fast-csv__format@4.3.5/LICENSE.txt) |
| @fast-csv/parse | 4.3.6 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__@fast-csv__parse@4.3.6/LICENSE.txt) |
| @types/node | 14.18.63 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__@types__node@14.18.63/LICENSE.txt) |
| lodash.escaperegexp | 4.1.2 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.escaperegexp@4.1.2/LICENSE.txt) |
| lodash.groupby | 4.6.0 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.groupby@4.6.0/LICENSE.txt) |
| lodash.isboolean | 3.0.3 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.isboolean@3.0.3/LICENSE.txt) |
| lodash.isequal | 4.5.0 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.isequal@4.5.0/LICENSE.txt) |
| lodash.isfunction | 3.0.9 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.isfunction@3.0.9/LICENSE.txt) |
| lodash.isnil | 4.0.0 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.isnil@4.0.0/LICENSE.txt) |
| lodash.isundefined | 3.0.1 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.isundefined@3.0.1/LICENSE.txt.txt) |
| lodash.uniq | 4.5.0 | MIT | [原始文本](third-party-licenses/npm/fast-csv__node_modules__lodash.uniq@4.5.0/LICENSE.txt) |
| graceful-fs | 4.2.12 | BlueOak-1.0.0 | [原始文本](third-party-licenses/npm/graceful-fs@4.2.12/LICENSE.md.txt) |
| ieee754 | 1.2.1 | BSD-3-Clause | [原始文本](third-party-licenses/npm/ieee754@1.2.1/LICENSE.txt) |
| immediate | 3.0.6 | MIT | [原始文本](third-party-licenses/npm/immediate@3.0.6/LICENSE.txt.txt) |
| inherits | 2.0.4 | ISC | [原始文本](third-party-licenses/npm/inherits@2.0.4/LICENSE.txt) |
| isarray | 1.0.0 | MIT | [原始文本](third-party-licenses/npm/isarray@1.0.0/README-license.txt) |
| jsonfile | 6.2.1 | MIT | [原始文本](third-party-licenses/npm/jsonfile@6.2.1/LICENSE.txt) |
| jszip | 3.10.2 | MIT | [原始文本](third-party-licenses/npm/jszip@3.10.2/LICENSE.markdown.txt) |
| readable-stream | 2.3.8 | MIT | [原始文本](third-party-licenses/npm/jszip__node_modules__readable-stream@2.3.8/LICENSE.txt) |
| safe-buffer | 5.1.2 | MIT | [原始文本](third-party-licenses/npm/jszip__node_modules__safe-buffer@5.1.2/LICENSE.txt) |
| lie | 3.3.0 | MIT | [原始文本](third-party-licenses/npm/lie@3.3.0/license.md.txt) |
| lucide-react | 0.468.0 | ISC | [原始文本](third-party-licenses/npm/lucide-react@0.468.0/LICENSE.txt) |
| node-int64 | 0.4.0 | MIT | [原始文本](third-party-licenses/npm/node-int64@0.4.0/LICENSE.txt) |
| once | 1.4.0 | ISC | [原始文本](third-party-licenses/npm/once@1.4.0/LICENSE.txt) |
| pako | 1.0.11 | (MIT AND Zlib) | [原始文本](third-party-licenses/npm/pako@1.0.11/LICENSE.txt) |
| process-nextick-args | 2.0.1 | MIT | [原始文本](third-party-licenses/npm/process-nextick-args@2.0.1/license.md.txt) |
| react | 19.3.1 | MIT | [原始文本](third-party-licenses/npm/react@19.3.1/LICENSE.txt) |
| react-dom | 19.3.1 | MIT | [原始文本](third-party-licenses/npm/react-dom@19.3.1/LICENSE.txt) |
| readable-stream | 3.6.2 | MIT | [原始文本](third-party-licenses/npm/readable-stream@3.6.2/LICENSE.txt) |
| string_decoder | 1.4.0 | MIT | [原始文本](third-party-licenses/npm/readable-stream__node_modules__string_decoder@1.4.0/LICENSE.txt) |
| safe-buffer | 5.2.1 | MIT | [原始文本](third-party-licenses/npm/safe-buffer@5.2.1/LICENSE.txt) |
| saxes | 5.0.1 | ISC | [原始文本](third-party-licenses/npm/saxes@5.0.1/upstream-LICENSE.txt) |
| scheduler | 0.28.0 | MIT | [原始文本](third-party-licenses/npm/scheduler@0.28.0/LICENSE.txt) |
| setimmediate | 1.0.5 | MIT | [原始文本](third-party-licenses/npm/setimmediate@1.0.5/LICENSE.txt.txt) |
| sql.js | 1.17.0 | MIT | [原始文本](third-party-licenses/npm/sql.js@1.17.0/AUTHORS.txt) |
| string_decoder | 1.1.1 | MIT | [原始文本](third-party-licenses/npm/string_decoder@1.1.1/LICENSE.txt) |
| safe-buffer | 5.1.2 | MIT | [原始文本](third-party-licenses/npm/string_decoder__node_modules__safe-buffer@5.1.2/LICENSE.txt) |
| tmp | 0.2.7 | MIT | [原始文本](third-party-licenses/npm/tmp@0.2.7/LICENSE.txt) |
| universalify | 2.0.1 | MIT | [原始文本](third-party-licenses/npm/universalify@2.0.1/LICENSE.txt) |
| util-deprecate | 1.0.2 | MIT | [原始文本](third-party-licenses/npm/util-deprecate@1.0.2/LICENSE.txt) |
| uuid | 11.1.1 | MIT | [原始文本](third-party-licenses/npm/uuid@11.1.1/LICENSE.md.txt) |
| wrappy | 1.0.2 | ISC | [原始文本](third-party-licenses/npm/wrappy@1.0.2/LICENSE.txt) |
| xmlchars | 2.2.0 | MIT | [原始文本](third-party-licenses/npm/xmlchars@2.2.0/LICENSE.txt) |

完整的文件来源、许可文本 SHA-256 和锁文件校验值见 third-party-licenses/manifest.json。此清单是工程层面的许可留存，不是商标清查、专利清查或正式法律意见。
