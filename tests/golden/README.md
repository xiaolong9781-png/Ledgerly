# 金标准快照（step 0）

改了数据层之后，怎么证明「一分钱都没算错」？靠这份快照。

## 它记了什么

对同一份账本，把 App **现在**给出的答案原样抄下来：

1. 每个账户的余额（内部单位：分）
2. 能选的月份范围
3. 每个分类的完整路径文字（`支出 › 食 › 午餐`）
4. 每个月：
   - 流水页的月合计（支出 / 收入）
   - 每一行流水的三个文字（分类、账户、金额）+ 金额的 CSS 类（决定颜色和正负号）
   - 统计页的每一个块（标题 + 每行文字）
5. 导出表的每一行（9 列 × 全部流水）

改了代码之后跑 `golden:check`，任何一项数字或文字变了都会报出来，精确到「第几个月的第几行」。

## 怎么用

```bash
npm run golden:make       # 重新生成合成账本（改了 make-dataset.mjs 才需要）
npm run golden:capture    # 用当前代码重新拍快照（覆盖基准）
npm run golden:check      # 当前代码 vs 基准，一致返回 0，不一致返回 1
```

只跑 `golden:check` 就够了——它会现场拍一次再和基准比。

## 两份基准

| 文件 | 数据来源 | 是否进版本库 | 说明 |
|---|---|---|---|
| `dataset-synthetic.json` + `golden-synthetic.json` | `make-dataset.mjs` 生成的 12 笔，覆盖全部四种流水形态 | **进** | 无隐私数据，换机器也能跑 |
| `.tools/golden-real.json` | 真实的 361 笔账单（`data/import-账单.json`） | **不进**（`.tools/` 被忽略） | 含真实金额，只在本机用于重构验收 |

真实数据那份这样生成：

```bash
node tests/golden/capture.mjs --data data/import-账单.json --out .tools/golden-real.json
node tests/golden/check.mjs --data data/import-账单.json --golden .tools/golden-real.json
```

## 什么时候需要「重新拍基准」

只有一种情况：**你故意改了口径**（比如以后决定「收到东西也要计入支出」）。

那时候不是让测试变绿，而是先确认这是有意的，再 `npm run golden:capture` 覆盖基准，并把这个决定写进 [../../docs/决策记录.md](../../docs/决策记录.md)。

**除此之外，快照不许动。** 它是重构期间唯一能证明「没算错」的东西。
