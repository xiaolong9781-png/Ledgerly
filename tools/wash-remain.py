# -*- coding: utf-8 -*-
"""把 账单_剩余.xlsx 里剩下的流水按规则洗掉：
   - 洗过的追加到 testdata/清洗后数据.xlsx（9 列格式）
   - 从 账单_剩余.xlsx 删掉
   - 两个文件都先备份
"""
import shutil
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "testdata" / "清洗后数据.xlsx"
REST = ROOT / "账单_剩余.xlsx"


def backup(p: Path):
    if p.exists():
        dst = p.with_name(p.stem + "_备份" + p.suffix)
        shutil.copy2(p, dst)
        print("备份:", dst.name)


backup(CLEAN)
backup(REST)

wb = openpyxl.load_workbook(REST, data_only=True)
ws = wb.worksheets[0]
rows = [r for r in ws.iter_rows(min_row=2, values_only=True) if any(r)]


def get(r, i):
    return "" if r[i] is None else str(r[i]).strip()


washed, kept, report = [], [], []

for r in rows:
    date = get(r, 0).split(" ")[0]
    amount_raw = get(r, 2).replace(",", "")
    amount = abs(float(amount_raw)) if amount_raw else 0.0
    cat, sub, acc = get(r, 3), get(r, 4), get(r, 5)
    note = get(r, 9)
    money = f"{amount:.2f}"

    def move(frm, to, typ="转账", extra=""):
        """一行账户对账户；人情往外掏的也是真钱，所以计入流水=是"""
        n = " · ".join(x for x in [note, extra] if x)
        return [date, typ, money, "", "", "", frm, to, "是", n]

    new, why = None, ""

    # 1) 妈妈转来的钱 → 账户互转（真的进钱，不算“不计入”）
    if cat == "收入" and (sub == "妈" or "妈妈转账" in note):
        new, why = move("妈妈", acc, quiet=False), "妈妈给钱→转账"
    # 2) 送礼人情：孝敬长辈、给妈妈的，转给妈妈
    elif cat == "送礼人情" and (sub == "孝敬长辈" or "妈" in note):
        new, why = move(acc, "妈妈", "人情"), "送礼/孝敬→人情（妈妈）"
    # 3) 请客吃饭、送礼、礼物 → 人情往来（张三）
    elif cat == "送礼人情" or (cat == "食品餐饮" and sub == "请客吃饭"):
        new, why = move(acc, "张三", "人情"), "送礼/请客→人情（张三）"
    # 4) 工资、兼职、其它收入 → 收入 / 兼职
    elif cat == "收入" and sub in ("工资", "兼职外快", "其他"):
        new, why = [date, "收入", money, "收入", "工资/兼职", acc, "", "", "是", note], "工资/收入→收入·工资/兼职"
    # 5) 生鲜食品 → 食 / 做饭
    elif sub == "生鲜食品":
        new, why = [date, "支出", money, "食", "买菜", acc, "", "", "是", note], "生鲜→买菜"
    # 6) 日常家居 → 杂 / 日用百货
    elif sub == "日常家居":
        new, why = [date, "支出", money, "杂", "日用百货", acc, "", "", "是", note], "日常家居→日用百货"
    # 7) 装饰类 → 娱 / 花鸟
    elif sub in ("装修装饰", "家具装饰盆栽"):
        new, why = [date, "支出", money, "娱", "花鸟", acc, "", "", "是", note], "装饰→花鸟"
    # 8) 其他（支出）→ 杂 大类
    elif cat == "其他":
        new, why = [date, "支出", money, "杂", "", acc, "", "", "是", note], "其他→杂"
    # 9) 0 元退款行
    elif amount == 0:
        new, why = [date, "支出", "0.00", "娱", "KTV", acc, "", "", "是", "ktv · 退款 39"], "0 元退款→娱/KTV"

    if new:
        washed.append(new)
        report.append((date, money, why, cat, sub, acc))
    else:
        kept.append(r)
        report.append((date, money, "洗不掉，留在剩余", cat, sub, acc))

# 追加
wbc = openpyxl.load_workbook(CLEAN)
wsc = wbc.worksheets[0]
start = wsc.max_row + 1
for i, row in enumerate(washed):
    for j, v in enumerate(row, start=1):
        wsc.cell(row=start + i, column=j, value=v)
wbc.save(CLEAN)

# 删除
wbr = openpyxl.load_workbook(REST)
wsr = wbr.worksheets[0]
wsr.delete_rows(2, wsr.max_row)
for i, r in enumerate(kept, start=2):
    for j, v in enumerate(r, start=1):
        wsr.cell(row=i, column=j, value=v)
wbr.save(REST)

print(f"洗掉 {len(washed)} 条，剩余 {len(kept)} 条；清洗后数据共 {wsc.max_row - 1} 条")
for row in report:
    print(" | ".join(row))
