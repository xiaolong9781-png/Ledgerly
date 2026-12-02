# -*- coding: utf-8 -*-
"""按最新的自用配置（testdata/ledgerly-backup-2026-12-02.json）修正清洗后数据的分类"""
import io, json, shutil
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "testdata" / "清洗后数据.xlsx"
CFG = ROOT / "testdata" / "ledgerly-backup-2026-12-02.json"

cfg = json.load(io.open(CFG, encoding="utf-8"))
by_id = {c["id"]: c for c in cfg["categories"]}

allowed = set()
for c in cfg["categories"]:
    names = []
    cur = c
    guard = 0
    while cur and guard < 8:
        names.insert(0, cur["name"])
        cur = by_id.get(cur["parentId"]) if cur.get("parentId") else None
        guard += 1
    if len(names) >= 2:  # 去掉根（支出/收入/物品）
        allowed.add((names[1], "/".join(names[2:])))

shutil.copy2(CLEAN, CLEAN.with_name(CLEAN.stem + "_改前.xlsx"))

wb = openpyxl.load_workbook(CLEAN)
ws = wb.worksheets[0]
changed = 0

for row in ws.iter_rows(min_row=2):
    a = (row[3].value or "").strip()
    b = (row[4].value or "").strip()
    note = str(row[9].value or "")
    new = None

    if "键盘" in note:
        new = ("娱", "电脑/键盘")
    elif "显示器" in note:
        new = ("娱", "电脑/显示器")
    elif "游戏币" in note:
        new = ("娱", "游戏厅")
    elif a == "杂" and "电压力锅" in note:
        new = ("杂", "生活电器")
    elif a == "收入":
        new = ("工资", b.replace("工资/", ""))
    elif a == "衣" and b == "":
        new = ("衣", "服饰")

    if new and (a, b) != new:
        row[3].value, row[4].value = new
        changed += 1

wb.save(CLEAN)

# 校验
wb2 = openpyxl.load_workbook(CLEAN, data_only=True)
ws2 = wb2.worksheets[0]
left = set()
for r in ws2.iter_rows(min_row=2, values_only=True):
    if not any(r):
        continue
    a, b = (r[3] or "").strip(), (r[4] or "").strip()
    if a and (a, b) not in allowed:
        left.add((a, b))

print("改了", changed, "行")
print("仍不在配置里的:", sorted(left) if left else "无")
