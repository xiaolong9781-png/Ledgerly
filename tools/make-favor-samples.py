# -*- coding: utf-8 -*-
"""生成 50 条人情往来示例数据（5 个他人账户，8–11 月），格式同清洗后数据（10 列）"""
import random
from datetime import date, timedelta
import openpyxl

random.seed(20261202)

MY_ACCOUNTS = ['现金', '微信钱包', '支付宝', '建设银行']
PEOPLE = [
    ('张三', 15, 2200, 800),   # 名字, 笔数, 我给他的合计, 他给我的合计
    ('老王', 12, 600, 1600),
    ('小李', 10, 900, 900),
    ('表姐', 8, 1200, 400),
    ('张叔', 5, 300, 700),
]

OUT_NOTES = ['结婚随礼', '孩子满月', '生日红包', '过年红包', '探病', '搬家温锅', '请客吃饭', '中秋送礼', '回礼', '买水果探望']
IN_NOTES = ['回礼', '生日红包', '结婚随礼', '过年红包', '孩子满月', '送的特产', '探病回礼', '搬家回礼']

START = date(2026, 8, 1)
END = date(2026, 11, 28)

rows = []
for name, n, out_total, in_total in PEOPLE:
    # 决定多少笔是我送出去、多少笔是对方给我
    n_out = max(1, round(n * out_total / (out_total + in_total))) if (out_total + in_total) else n
    n_out = min(n_out, n - 1)
    n_in = n - n_out

    def split(total, k):
        """把 total 拆成 k 个 50 的倍数，至少 50"""
        if k <= 0:
            return []
        base = [50] * k
        rest = total - 50 * k
        if rest < 0:
            raise SystemExit('金额不够分')
        step = max(50, (rest // k) // 50 * 50)
        parts = base[:]
        left = rest
        i = 0
        while left > 0:
            add = min(step, left)
            parts[i % k] += add
            left -= add
            i += 1
        return parts

    outs = split(out_total, n_out)
    ins = split(in_total, n_in)

    for amt in outs:
        d = START + timedelta(days=random.randint(0, (END - START).days))
        rows.append([d.isoformat(), '人情', f'{amt:.2f}', '', '送', '',
                     random.choice(MY_ACCOUNTS), name, '是', random.choice(OUT_NOTES)])
    for amt in ins:
        d = START + timedelta(days=random.randint(0, (END - START).days))
        rows.append([d.isoformat(), '人情', f'{amt:.2f}', '', '收', '',
                     name, random.choice(MY_ACCOUNTS), '是', random.choice(IN_NOTES)])

rows.sort(key=lambda r: r[0])

wb = openpyxl.Workbook()
ws = wb.active
ws.title = '流水'
ws.append(['日期', '类型', '金额', '类别', '二级分类', '账户', '转出账户', '转入账户', '计入流水', '备注'])
for r in rows:
    ws.append(r)

doc = wb.create_sheet('说明')
doc.append(['这是什么', '50 条人情往来示例数据，用来试「人情往来 · 对等」图'])
doc.append(['日期', '2026-08 ~ 2026-11'])
doc.append(['类型', '人情（本质是转账：转出账户 → 转入账户）'])
doc.append(['二级分类', '送 = 我给他的；收 = 他给我的（导入靠这个判方向）'])
doc.append(['计入流水', '是 = 真的动账户；否 = 只记人情不动钱'])
doc.append(['对方', '张三 / 老王 / 小李 / 表姐 / 张叔（他人账户，需先在账户页建好或导入时自动建）'])
doc.append(['差额', '张三：我多 1400；老王：他多 1000；小李：两清；表姐：我多 800；张叔：他多 400'])
doc.column_dimensions['A'].width = 14
doc.column_dimensions['B'].width = 80

path = r'testdata\人情往来示例-50条.xlsx'
wb.save(path)

# 自检
from collections import defaultdict
bal = defaultdict(lambda: [0, 0])
for r in rows:
    if r[6] in MY_ACCOUNTS:
        bal[r[7]][0] += float(r[2])
    else:
        bal[r[6]][1] += float(r[2])
print('生成', len(rows), '条 →', path)
for k, (o, i) in bal.items():
    print(f'  {k}: 我给他 {o:.0f} / 他给我 {i:.0f} / 差 {o - i:+.0f}')
