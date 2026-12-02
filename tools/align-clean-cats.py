# -*- coding: utf-8 -*-
"""把清洗后数据的分类对齐到「自用配置」的分类名"""
import io, json, shutil
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "testdata" / "清洗后数据.xlsx"
CFG = ROOT / "testdata" / "自用配置-2026-12-02.json"

cfg = json.load(io.open(CFG, encoding="utf-8"))
by_id = {c["id"]: c for c in cfg["categories"]}


def path_of(cid):
    names = []
    cur = by_id.get(cid)
    while cur:
        names.insert(0, cur["name"])
        cur = by_id.get(cur["parentId"]) if cur.get("parentId") else None
    return names[1:]  # 去掉根（支出/收入/物品）


# 老名字 → 新路径（二级列写 a/b 形式）
MAP = {
    ("食", "做饭"): ("食", "买菜"),
    ("收入", "兼职"): ("收入", "工资/兼职"),
    ("娱", "电脑/显示器"): ("娱", "电脑"),
    ("娱", "电脑/键盘"): ("娱", "电脑"),
    ("娱", "游戏厅"): ("娱", ""),
    ("杂", "生活电器"): ("杂", ""),
    ("衣", "服饰"): ("衣", ""),
}

shutil.copy2(CLEAN, CLEAN.with_name(CLEAN.stem + "_改分类前.xlsx"))

wb = openpyxl.load_workbook(CLEAN)
ws = wb.worksheets[0]
changed = 0
for row in ws.iter_rows(min_row=2):
    a = (row[3].value or "").strip()
    b = (row[4].value or "").strip()
    if (a, b) in MAP:
        na, nb = MAP[(a, b)]
        row[3].value = na
        row[4].value = nb
        changed += 1
wb.save(CLEAN)

# 校验：剩下的分类是否都在自用配置里
allowed = set()
for cid in by_id:
    p = path_of(cid)
    if len(p) >= 2:
        allowed.add((p[0], "/".join(p[1:])))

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
print("不在自用配置里的分类:", sorted(left) if left else "无")
