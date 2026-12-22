# Ledgerly 记账

本地优先的个人记账 Android 应用。网页前端单文件 + Capacitor 安卓壳，数据只存在手机本地：不联网、不需要账号、不上传。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Android%207.0%2B-3DDC84?logo=android&logoColor=white)](#)

<p align="center">
  <img src="assets/readme/icon.png" width="88" alt="Ledgerly">
</p>
<p align="center">
  <img src="assets/readme/home.png" width="168" alt="首页">
  <img src="assets/readme/accounts.png" width="168" alt="账户">
  <img src="assets/readme/stats.png" width="168" alt="统计">
  <img src="assets/readme/stats-charts.png" width="168" alt="统计图表">
  <img src="assets/readme/system.png" width="168" alt="系统">
</p>

截图使用的是虚构演示账本 [`assets/readme/demo-data.json`](assets/readme/demo-data.json)（覆盖支出、分摊、收入、转账、校准、人情往来、物品、不计入流水等操作）；想复现就把它复制到 `data/dev-data.json` 再启动本地服务。

## 功能

- **日常记账**：支出 / 收入 / 转账 / 校准 / 人情往来，支持多账户分摊、编辑和删除
- **人情往来**：送钱、收钱、送东西、收东西，按「我多花 / 他多花」对等
- **分类**：自建多级分类树，支出大类顺序固定为「衣 食 住 行 娱 医 杂」
- **流水**：按月查看、筛选（账户 / 分类 / 备注）、批量「显示更多」，每条显示记录时间
- **统计**：本月分项、人情对等、矩形树图、桑基图、热力 / 点阵、堆叠面积；支持自定义区间、块排序与隐藏；点矩形树图的小方块可查看对应流水
- **数据**：导入合并 / 覆盖，导出 CSV / Excel / 无损 JSON 备份，走系统分享面板
- **本地优先**：数据存手机 App 私有目录，卸载才会丢；不联网、无埋点


## 下载安装

到 [Releases](../../releases/latest) 下载最新 APK（当前 2.2.2）直接安装，要求 Android 7.0 及以上。升级时覆盖安装即可，数据保留。

## 开发

### 环境

- Node.js 20+ 与 npm
- JDK 21
- Android SDK（compileSdk 36）

### 本地运行

```bash
npm install
node tools/dev-server.mjs --port 8080
```

浏览器打开 `http://localhost:8080/`。开发数据放在 `data/dev-data.json`（不进仓库）。

手机浏览器测试：USB 连电脑后执行

```bash
adb reverse tcp:8080 tcp:8080
```

手机浏览器打开 `http://127.0.0.1:8080/`。

### 打包 APK

```bash
npm run build:apk
```

执行流程：`cap sync android` → 压缩 `www/` → Gradle `assembleRelease`。产物在 `android/app/build/outputs/apk/release/app-release.apk`。

签名信息放在本地 `android/keystore.properties`（参考 `android/keystore.properties.example`，此文件不进仓库）；没有这个文件时打出的 release 包未签名，不能安装。发版前记得同步两处版本号：`android/app/build.gradle` 的 `versionCode` / `versionName` 和 `www/index.html` 的 `APP_VERSION`。

### 测试

```bash
node tests/stats-v2-test.mjs
node tests/pivot-test.mjs
node tests/export-roundtrip-test.mjs
node tests/place-test.mjs
npm run golden:check
```

## 数据与隐私

- 账本存在 App 私有目录的 `ledgerly-data.json`，另外在 WebView 的 localStorage 留一份首屏快照
- 不联网、不收集数据；「检查更新」「上传日志」只连你自己电脑上运行的本地服务 `tools/dev-server.mjs`
- 导入 / 导出通过系统分享面板，不经过服务器
- 仓库不含真实账目、备份或个人信息

## 目录结构

| 目录 | 内容 |
|---|---|
| `www/` | 前端全部代码（单文件 `index.html`）与第三方库 |
| `android/` | Capacitor 安卓工程与两个原生插件（分享、应用内更新） |
| `tools/` | 构建、开发服务器、数据脚本 |
| `tests/` | jsdom 测试与 golden 快照 |
| `docs/` | 需求、数据格式、界面规格、统计口径、版本记录、协作流程 |
| `assets/readme/` | README 截图和演示账本（虚构数据） |

## 文档

从 [`docs/00-索引.md`](docs/00-索引.md) 开始。重点：

- [`docs/01-需求与定稿.md`](docs/01-需求与定稿.md)：需求与决策记录
- [`docs/02-数据与格式.md`](docs/02-数据与格式.md)：数据模型与导入导出格式
- [`docs/04-统计.md`](docs/04-统计.md)：统计口径
- [`docs/05-版本与待办.md`](docs/05-版本与待办.md)：版本与待办

## 协议

[MIT](LICENSE) © 2026 xiaolong9781-png
