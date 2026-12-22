# 记账（Ledgerly）

个人 Android 记账 App。单文件前端 `www/index.html` + Capacitor 壳，数据只存在手机本地。

## 怎么用

- 电脑上打包：`npm run build:apk`（压缩版，装机用）；`npm run build:apk:raw`（不压缩，调试用）
- 打包产物：`release\`，历史版本在 `release\archive\`
- 手机上传日志、检查更新要用的本地服务：双击 `启动服务器.cmd`（端口 8080，关窗口即停）

## 现在到哪了

- 最新：2.2.2
- 文档入口：`docs\00-索引.md`

## 东西放哪

- `www/` 前端全部代码
- `android/` Capacitor 安卓壳
- `tools/` 脚本，一个职责一个文件
- `testdata/` 测试数据；`data/raw/` 外部原始账单（不进 git）
- `release/` 安装包

## 协议

MIT License，见 [LICENSE](LICENSE)。
