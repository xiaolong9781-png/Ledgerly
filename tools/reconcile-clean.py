# -*- coding: utf-8 -*-
"""双轨测试：清洗后数据 vs 原始账单，必须一分不差。

对账口径：
  原始支出   = 清洗「支出」 + 清洗「人情（送出去）」
  原始收入   = 清洗「收入」 + 清洗「转账（转到我的账户）」
  笔数       = 原始笔数 + 0 元退款行（导入时被 App 丢掉的那种）
"""
import json, io, sys

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass
import openpyxl

ORIG = "data/import-账单.json"
CLEAN = r"testdata\清洗后数据.xlsx"


def cents(x):
    return int(round(float(x or 0) * 100))


def main():
    orig = json.load(io.open(ORIG, encoding="utf-8"))["txns"]
    wb = openpyxl.load_workbook(CLEAN, data_only=True)
    ws = wb.worksheets[0]
    rows = [r for r in ws.iter_rows(min_row=2, values_only=True) if any(r)]

    o_out = sum(abs(int(t.get("amount") or 0)) for t in orig if t.get("type") == "normal" and t.get("direction") == "out")
    o_in = sum(abs(int(t.get("amount") or 0)) for t in orig if t.get("type") == "normal" and t.get("direction") == "in")

    def total(typ, only_out=False, only_in=False):
        s = 0
        for r in rows:
            if str(r[1]) != typ:
                continue
            s += cents(r[2])
        return s

    c_out = total("支出")
    c_in = total("收入")
    c_fav = total("人情")
    c_tf = total("转账")

    checks = [
        ("笔数对得上（原始 + 0 元行）", len(rows), len(orig) + len([r for r in rows if cents(r[2]) == 0])),
        ("支出 = 支出 + 人情", o_out, c_out + c_fav),
        ("收入 = 收入 + 转账", o_in, c_in + c_tf),
    ]

    bad = 0
    print("原始 %d 笔 / 清洗 %d 笔" % (len(orig), len(rows)))
    print("原始支出 %.2f = 清洗支出 %.2f + 人情 %.2f" % (o_out / 100, c_out / 100, c_fav / 100))
    print("原始收入 %.2f = 清洗收入 %.2f + 转账 %.2f" % (o_in / 100, c_in / 100, c_tf / 100))
    print()
    for name, a, b in checks:
        ok = a == b
        if not ok:
            bad += 1
        print(("[OK] " if ok else "[FAIL] ") + "%s：%s / %s" % (name, a, b))

    print()
    print("全部对上" if bad == 0 else "有 %d 项对不上" % bad)
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
