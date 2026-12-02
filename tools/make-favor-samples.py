# -*- coding: utf-8 -*-
"""50 条人情往来示例：只铺 2026-11、2026-12 两个月，每月都有「我多」和「他多」"""
import random
from datetime import date, timedelta
import openpyxl

random.seed(20261203)

MY = ['现金', '微信钱包', '支付宝', '建设银行']
PEOPLE = ['张三', '老王', '小李', '表姐', '张叔']

# 每月每人的目标：我给他的总额、他给我的总额（单位：元）
PLAN = {
    ('2026-11', '张三'): (800, 200),
    ('2026-11', '老王'):   (300, 900),
    ('2026-11', '小李'):   (500, 500),
    ('2026-11', '表姐'):   (600, 200),
    ('2026-11', '张叔'):   (100, 500),

    ('2026-12', '张三'): (200, 900),
    ('2026-12', '老王'):   (1000, 300),
    ('2026-12', '小李'):   (300, 300),
    ('2026-12', '表姐'):   (200, 600),
    ('2026-12', '张叔'):   (600, 100),
}

OUT_NOTES = ['结婚随礼', '孩子满月', '生日红包', '过年红包', '探病', '搬家温锅', '请客吃饭', '中秋送礼', '回礼', '买水果探望']
IN_NOTES = ['回礼', '生日红包', '结婚随礼', '过年红包', '孩子满月', '送的特产', '探病回礼', '搬家回礼', '请客回请']


def split(total, k):
    """把 total 拆成 k 份，每份是 50 的倍数、至少 50，尽量平均"""
    if k <= 0:
        return []
    if total < 50 * k:
        raise SystemExit(f'金额 {total} 不够分成 {k} 份')
    base = total // k
    base -= base % 50
    base = max(50, base)
    parts = [base] * k
    diff = total - sum(parts)
    i = 0
    while diff != 0:
        step = 50 if diff > 0 else -50
        parts[i % k] += step
        diff -= step
        i += 1
    return parts


rows = []
for (month, person), (out_total, in_total) in PLAN.items():
    # 每月每人 5 行：3 行我送、2 行他给（或反过来，看目标金额）
    n_out = 3 if out_total >= in_total else 2
    n_in = 5 - n_out

    year, mon = map(int, month.split('-'))
    days = 28 if mon == 12 else 30
    used = set()

    def when():
        while True:
            d = date(year, mon, random.randint(1, days))
            if d not in used or len(used) > days - 3:
                used.add(d)
                return d.isoformat()

    for amt in split(out_total, n_out):
        rows.append([when(), '人情', f'{amt:.2f}', '', '送', '',
                     random.choice(MY), person, '是', random.choice(OUT_NOTES)])
    for amt in split(in_total, n_in):
        rows.append([when(), '人情', f'{amt:.2f}', '', '收', '',
                     person, random.choice(MY), '是', random.choice(IN_NOTES)])

rows.sort(key=lambda r: r[0])

wb = openpyxl.Workbook()
ws = wb.active
ws.title = '流水'
ws.append(['日期', '类型', '金额', '类别', '二级分类', '账户', '转出账户', '转入账户', '计入流水', '备注'])
for r in rows:
    ws.append(r)

doc = wb.create_sheet('说明')
doc.append(['这是什么', '50 条人情往来示例，只铺 2026-11 和 2026-12 两个月'])
doc.append(['类型', '人情（本质是转账：转出账户 → 转入账户）'])
doc.append(['二级分类', '送 = 我给他的；收 = 他给我的（导入靠它判方向）'])
doc.append(['计入流水', '是 = 真的动账户；否 = 只记人情不动钱'])
doc.append(['11 月差额', '张三 +600、表姐 +400、小李 0、老王 −600、张叔 −400'])
doc.append(['12 月差额', '张三 −700、表姐 −400、小李 0、老王 +700、张叔 +500'])
doc.column_dimensions['A'].width = 14
doc.column_dimensions['B'].width = 80

path = r'testdata\人情往来示例-50条.xlsx'
wb.save(path)

# 自检：按月亮出每人差额
from collections import defaultdict
bal = defaultdict(lambda: [0, 0])
for r in rows:
    m = r[0][:7]
    if r[6] in MY:
        bal[(m, r[7])][0] += float(r[2])
    else:
        bal[(m, r[6])][1] += float(r[2])

print('生成', len(rows), '条 →', path)
for (m, p), (o, i) in sorted(bal.items()):
    print(f'  {m} {p}: 我给他 {o:.0f} / 他给我 {i:.0f} / 差 {o - i:+.0f}')
