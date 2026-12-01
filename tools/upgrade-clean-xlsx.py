# -*- coding: utf-8 -*-
"""把清洗后数据升级到新版 10 列格式：新增「计入流水」列，人情往来用「类型=人情」表达"""
import shutil
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "testdata" / "清洗后数据.xlsx"
shutil.copy2(CLEAN, CLEAN.with_name(CLEAN.stem + "_备份3" + CLEAN.suffix))

wb = openpyxl.load_workbook(CLEAN)
ws = wb.worksheets[0]

OLD_HEADER = ['日期', '类型', '金额', '类别', '二级分类', '账户', '转出账户', '转入账户', '备注']
NEW_HEADER = ['日期', '类型', '金额', '类别', '二级分类', '账户', '转出账户', '转入账户', '计入流水', '备注']

# 先把数据读出来（备注在第 9 列）
rows = []
for r in ws.iter_rows(min_row=2, values_only=True):
    if not any(r):
        continue
    rows.append(list(r[:9]))

ws.delete_rows(2, ws.max_row)

for j, name in enumerate(NEW_HEADER, start=1):
    ws.cell(row=1, column=j, value=name)

favors = 0
for i, r in enumerate(rows, start=2):
    typ, from_acc, to_acc, note = r[1], r[6], r[7], r[8] or ''
    counted = '是'
    if typ == '转账' and to_acc in ('张三', '妈妈'):
        typ = '人情'
        favors += 1
    out = [r[0], typ, r[2], r[3], r[4], r[5], r[6], r[7], counted, note]
    for j, v in enumerate(out, start=1):
        ws.cell(row=i, column=j, value=v)

wb.save(CLEAN)
print('升级完成：', len(rows), '条；人情', favors, '条')
