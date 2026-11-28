# 个人记账 App

> 状态：**1.5 版本可用**（2026-11-28）
> 找文件看 **[docs/项目地图.md](docs/项目地图.md)**，待办看 **[docs/待办清单.md](docs/待办清单.md)**
> 本文件只讲"为什么这么做"和"接续要知道的事"

---

## 1. 要做什么

一个自己用的安卓记账 App。不用会员、不联网、账目只存在本机。

三条核心能力：

1. **资金账户自定义**——微信、现金、银行卡……每个都能设初始资金
2. **分类树任意层**——根节点自己建，层数自己定，记账可以停在任意一层
3. **每棵树独立统计**

外加：余额校准、账户间转账、多账户组合支付、导入其他记账软件的账单、备份导出。

---

## 2. 不做什么

云同步、多设备、预算、图表报表、账本层级、首次使用引导、微信自动记账（还没做）。

**待定**：

- **统计 2.0**——用户说统计是核心，要做成上下滚动的长页面（环形图、趋势、账户对比、指标卡），具体做什么等他定
- **根节点任意多个**——现在只能往已有树里加子分类，不能新建一棵树；用户说暂时用不到，搁置
- 日历视图

---

## 3. 技术选型

| 部分 | 选择 | 说明 |
|---|---|---|
| 界面 | HTML + CSS + 原生 JavaScript | 单文件 `www/index.html`，零框架，用户学过 C/Python 能看懂 |
| 数据存储（手机） | **App 私有目录的文件** `files/ledgerly-data.json` | 用 Capacitor Filesystem 插件；清缓存、升级 App 都不丢，只有卸载才丢 |
| 数据存储（电脑） | 浏览器 localStorage | **只在电脑浏览器直接打开 index.html 测试时用**，手机上不走这条路 |
| 打包 | Capacitor → 安卓 APK | 产物是真 App |
| Excel 解析 | SheetJS（`www/vendor/xlsx.full.min.js`，861KB） | 导入其他软件导出的 .xls/.xlsx |
| 版本管理 | Git + GitHub 私有仓库 | 仓库 `xiaolong9781-png/Ledgerly` |

---

## 4. 数据模型

金额**一律用整数「分」**存储，显示时除以 100。

```
Account 资金账户
  id, name, initialBalance（分）, order, archived
  ※ initialBalance 建好后不可改；要调余额用校准

Category 分类节点
  id, parentId（null=根节点/一棵树）, name, order
  direction 仅根节点有：out（支出）/ in（收入）/ transfer（转账）
  —— 内部属性，只用于算余额；界面不显示，创建时也不问

Txn 流水
  id
  type       normal（普通）/ transfer（转账）/ adjust（校准）
  amount     总额（分，正数）
  direction  仅 normal：out / in
  payments   仅 normal：付款分摊 [{ accountId, amount }]，合计必须等于 amount
  accountId  仅 transfer：转出账户；adjust：被校准账户
  toAccountId 仅 transfer：转入账户
  categoryId  仅 normal：挂在哪一层分类
  date, note, createdAt
  beforeBalance 仅 adjust：校准前账面余额
```

余额计算：

```
余额 = 初始资金
     + normal(in) 各 payments 分项
     − normal(out) 各 payments 分项
     − transfer 转出 + transfer 转入
     + adjust 调整额
```

---

## 5. 几个关键设计（别改坏）

- **记账两种动作**：钱进出账户体系 → 挂分类树；钱在账户间挪 → 转账，不挂分类
- **记账界面没有出入开关**：方向由分类所属的树决定（支出树→出，收入树→入）
- **记账流程**：分类页点选分类 → 点右下角 ＋ → 底部弹出计算器 → 敲金额 → 保存
- **账户按钮点开有两层**：先列「资金账户」供切换（切换即按全额扣）；底部蓝色按钮进「组合支付」。界面文案不出现"分摊"两个字
- **组合支付**：开头几行全是 0 时不自动补；只要有一行填了数，最后一行自动补剩余
- **改流水里的组合支付**：每个账户金额单独可改，不按比例重算
- **校准**：填实际余额 → 差额自动记一笔 adjust 流水，留 beforeBalance
- **导入**：JSON 和 Excel 都支持；Excel 按表头名字找列（日期/收支类型/金额/类别/二级分类/账户/备注），有「转出账户/转入账户」列的识别为转账表；导入后可选「合并」或「覆盖」
- **月份选择**：只能选有账的月份到本月，未来和装软件之前的月份禁用

---

## 6. 进度

| 阶段 | 内容 | 状态 |
|---|---|---|
| M1 | 工具链 + Capacitor 骨架 | ✅ |
| M2 | 账户管理 + 分类树 | ✅ |
| M3 | 记一笔 + 组合支付 + 转账 | ✅ |
| M4 | 流水 + 筛选 + 统计（基础版） | ✅ |
| M5 | 校准 + 备份 | ✅ |
| 补做 | 日期/备注、流水改删、备注搜索、账户归档排序、分类排序、导入 Excel | ✅ |
| **1.5** | 初始资金锁定、账户切换自动全额、组合支付入口 | ✅ 已打包 |
| M7 | 无障碍自动记账 | 未做 |
| 2.0 | 统计大改版 | 待定，等用户说需求 |

---

## 7. 工作流程（重要）

1. **改代码 → 提交 → 用户自己在电脑网页测**（打开 `www/index.html`）
2. **用户说通过，才打包**
3. **不要主动用 USB 装到手机**，用户说自己装
4. **每次打包必须升版本号**：`android/app/build.gradle` 里 `versionCode` +1、`versionName` 改一次；产物复制成 `release/ledgerly-vX.Y.apk`
5. 打完包告诉用户路径，**不要 adb install**
6. 每个里程碑验收通过打 tag（已有 m1–m5、v1.5）

---

## 8. 本机环境

全部装在 `jizhang\.tools\`，不碰系统目录：

- `jdk21`——构建用（Capacitor 要求 Java 21）
- `android-sdk`——platform-tools / build-tools 34 / android-34
- `gradle-home`、`npm-cache`——构建缓存
- `gradle.properties` 已配代理 `127.0.0.1:7897`（filesystem 插件要下载 Kotlin 编译器，不配代理会卡住）

Git 凭据在 `.git-credentials`（被忽略），推送用 `.tools\push.ps1`。任何 git 配置里都不存 token。

npm 用 `npm.cmd`（`npm.ps1` 被系统策略挡），缓存指向 `.tools\npm-cache`。

---

## 9. 已知风险

- **卸载 App 会丢数据**（私有目录一起删）；防这个只能导出 JSON 到手机外面
- 推送偶尔因代理断开失败，重试即可
- 测试脚本要 jsdom，`npm install jsdom --no-save` 会因为 `--no-save` 修剪其他临时包，用完注意
