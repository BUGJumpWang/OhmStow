<h1><img src="assets/icon.png" width="48" height="48" alt="OhmStow icon"> 元芯仓 · OhmStow</h1>
<img src="assets/name-note.svg" alt="（名字随便起的，如遇侵权请联系我更改）" width="308" height="18">

## 项目简介

元芯仓（OhmStow）是一款面向电子拆件、维修与 DIY 工作台的本地电子元件库存管理软件。项目主要使用 TypeScript 和 JavaScript 开发，基于 Electron 与 React 构建，采用 Vite 进行前端构建，并通过 SQL.js 将 SQLite 数据库持久化保存到本地文件。软件支持简体中文和英文界面，日常库存管理无需账号、服务器或云端服务。

## 先说我为什么要做这个东西

我是一名电子DIY爱好者，然后家里有一堆之前废弃下来的电路板，上面有一堆元件和MCU等，我觉得可以将这些东西拆下来进行循环利用，但是在用LCEDA画电路板的时候，我总是忘记自己都拆下来点什么东西，以及什么能用和不能用，所以我通过vibe coding做了这么一个软件，拆完之后统计记录下来，后续还出什么功能我也不知道，看着弄了，我README甚至都是AI写的

如果该项目帮助到了你，请为我点个Star，有问题请直接发Issue，会经常看

本项目基于MIT许可证开源

## 主要功能

- **离线本地工作台**：无需账号或服务器，首次库存为空，不预置真实元件、型号或数量。
- **未知元件也能入库**：名称、型号不明可先登记，逐步补充丝印、规格、状态、备注和照片；封装与分类可自行扩充。
- **来源、位置与项目**：建立来源板卡档案、区域 → 收纳盒 → 分格的多层位置，以及项目档案；支持连续入库。
- **库存与不可改写的流水**：加数、减数、项目领用和退回均留下独立记录；禁止负库存与超额退回，用完仍保留档案。
- **人工检测与历史**：保留多次检测的仪器、条件、结果、结论和图片，不自动将元件判为可用。
- **照片与摄像头**：元件、来源、项目和检测记录支持多图；摄像头仅采集视频、不录音，支持选设备、定格确认和重拍，确认并保存记录后才保存本地照片。
- **搜索与浏览**：关键词搜索、组合筛选、排序、列表 / 卡片视图和分页，快速查看待识别、待测试和低库存元件。
- **Excel / CSV**：导入前预览字段、错误与重复项，只新增合格行；支持选中导出真正的 XLSX 或 CSV，不用表格无痕覆盖库存。
- **数据备份与恢复**：可导出结构化 JSON；完整 ZIP 包含数据库、JSON 和全部照片，支持恢复预览、完整性校验及恢复前自动备份。
- **归档与安全删除**：归档、回收站和恢复相互独立；永久删除仅限回收站逐项确认，必须先成功生成完整恢复 ZIP，失败不删除。
- **中英文界面**：支持简体中文和 English (US)；首次按 Windows 区域格式选择，保存的偏好优先，切换后重新载入设置页，不翻译已存的用户内容。

## Project Overview

OhmStow is a local desktop inventory manager for salvaged electronic components, repair benches, and DIY workspaces. Written primarily in TypeScript and JavaScript, it is built with Electron and React, uses Vite for frontend builds, and persists its SQLite database to local files through SQL.js. The application supports Simplified Chinese and English, with no account, server, or cloud service required for everyday inventory management.

## Let me first say why I want to make this thing.

I am an electronics DIY enthusiast, and I have a bunch of previously discarded circuit boards at home, containing many components and MCUs. I think these items can be disassembled and recycled. However, when using LCEDA to design circuit boards, I always forget what I have removed and which parts are usable or not. Therefore, I developed this software through AI vibe coding. After disassembly, I record the statistics, but I don't know what additional features will be added later. It seems like I just did it; even my README is written by AI.

If this project helped you, please give me a Star, If there are problems, please post an Issue directly. I will often check them.

This project is open source under the MIT license.

## Features

- **Offline local workbench**: no account or server required. Inventory starts empty, with no preset real components, models or quantities.
- **Record unidentified parts**: register parts before their names or models are known, then add markings, specifications, status, notes and photos. Extend packages and categories yourself.
- **Sources, locations and projects**: manage source boards, hierarchical locations from areas to boxes and compartments, and project records; keep entering parts from the same source.
- **Stock and immutable movements**: additions, removals, project issues and returns create separate records. Negative stock and excessive returns are blocked; depleted parts retain their records.
- **Manual testing and history**: retain instruments, conditions, results, conclusions and images from multiple tests, without automatically declaring parts usable.
- **Photos and camera capture**: attach multiple images to parts, sources, projects and tests. Camera access is video-only, without audio, with device selection, frozen-frame confirmation and retakes; photos are saved locally only after confirmation and record saving.
- **Search and browsing**: keyword search, combined filters, sorting, list / card views and pagination help find unidentified, untested and low-stock parts.
- **Excel / CSV**: preview fields, errors and duplicates before importing valid new rows. Export selected records as genuine XLSX or CSV without silently overwriting inventory through spreadsheets.
- **Backup and restore**: export structured JSON; complete ZIP backups include the database, JSON and all photos, with restore previews, integrity checks and automatic pre-restore backups.
- **Archive and safe deletion**: archiving, recycling and recovery are separate operations. Permanent deletion requires individual confirmation in the recycle bin and a successful complete recovery ZIP first; backup failure prevents deletion.
- **Chinese and English UI**: choose 简体中文 or English (US). The initial choice follows the Windows regional format; a saved preference takes priority. Switching reloads the Settings page without translating stored user content.
