# 把「账单_xxx.xls」转成记账 App 能导入的 JSON
# 用法：python convert-bill.py <输入.xlsx> <输出.json>
import sys
import json
import openpyxl

src, dst = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src, data_only=True)
ws = wb[wb.sheetnames[0]]

rows = list(ws.iter_rows(values_only=True))
header = [str(c) if c is not None else '' for c in rows[0]]


def col(name):
    return header.index(name)


i_date = col('日期')
i_type = col('收支类型')
i_amount = col('金额')
i_cat = col('类别')
i_sub = col('二级分类')
i_account = col('账户')
i_note = col('备注')

# 固定 id，导入后重复导入也能对上
accounts = {}   # 名字 -> id
categories = {}  # (方向, 一级, 二级) -> id
txns = []


def acc_id(name):
    name = name.strip() or '未指定账户'
    if name not in accounts:
        accounts[name] = 'acc-' + str(len(accounts) + 1)
    return accounts[name]


def cat_id(direction, first, second):
    """返回二级分类的 id；没有二级分类就返回一级分类的 id"""
    key = (direction, first, second)
    if key in categories:
        return categories[key]

    tree_id = 'tree-expense' if direction == 'out' else 'tree-income'
    first = (first or '').strip() or '未分类'
    second = (second or '').strip()

    # 一级分类
    first_key = (direction, first, '')
    if first_key not in categories:
        categories[first_key] = 'cat-' + direction + '-1-' + str(len(categories) + 1)
    first_id = categories[first_key]

    # 二级分类
    if second:
        categories[key] = 'cat-' + direction + '-2-' + str(len(categories) + 1)
        return categories[key]

    return first_id


for r in rows[1:]:
    if r is None or all(c is None or str(c).strip() == '' for c in r):
        continue

    date_raw = str(r[i_date] or '').strip()
    if not date_raw:
        continue
    date = date_raw[:10]  # '2026-11-28 09:36' -> '2026-11-28'

    kind = str(r[i_type] or '').strip()
    direction = 'in' if kind == '收入' else 'out'

    try:
        amount = abs(float(r[i_amount]))
    except (TypeError, ValueError):
        continue
    if amount <= 0:
        continue
    cents = round(amount * 100)

    first = str(r[i_cat] or '').strip()
    second = str(r[i_sub] or '').strip()
    account = str(r[i_account] or '').strip()
    note = str(r[i_note] or '').strip()

    cid = cat_id(direction, first, second)
    aid = acc_id(account)

    txns.append({
        'id': 'imp-' + str(len(txns) + 1),
        'type': 'normal',
        'amount': cents,
        'direction': direction,
        'payments': [{'accountId': aid, 'amount': cents}],
        'categoryId': cid,
        'date': date,
        'note': note,
        'createdAt': len(txns) + 1,
    })

# 组装分类树
cat_list = [
    {'id': 'tree-expense', 'parentId': None, 'name': '支出', 'order': 0, 'direction': 'out'},
    {'id': 'tree-income', 'parentId': None, 'name': '收入', 'order': 1, 'direction': 'in'},
    {'id': 'tree-transfer', 'parentId': None, 'name': '转账', 'order': 2, 'direction': 'transfer'},
]

# 按「方向+一级」分组生成节点
first_seen = {}
for (direction, first, second), cid in categories.items():
    if second != '':
        continue
    first_seen[(direction, first)] = cid
    parent = 'tree-expense' if direction == 'out' else 'tree-income'
    cat_list.append({
        'id': cid,
        'parentId': parent,
        'name': first,
        'order': len(cat_list),
    })

for (direction, first, second), cid in categories.items():
    if second == '':
        continue
    first_id = first_seen[(direction, first)]
    cat_list.append({
        'id': cid,
        'parentId': first_id,
        'name': second,
        'order': len(cat_list),
    })

acc_list = []
for name, aid in accounts.items():
    acc_list.append({
        'id': aid,
        'name': name,
        'initialBalance': 0,
        'order': len(acc_list),
        'archived': False,
    })

data = {
    'version': 1,
    'accounts': acc_list,
    'categories': cat_list,
    'txns': txns,
}

with open(dst, 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=1)

print('账户', len(acc_list), '分类', len(cat_list), '流水', len(txns))
