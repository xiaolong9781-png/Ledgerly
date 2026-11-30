// 生成一份「覆盖所有流水形态」的合成账本，给金标准快照用（不含真实数据，可进版本库）
import { writeFileSync } from 'node:fs';

const cat = (id, name, parentId, direction) => ({ id, name, parentId, order: 0, direction });

const data = {
  version: 1,
  seededExpense: true,
  accounts: [
    { id: 'a-wx', name: '微信', initialBalance: 100000, order: 0, archived: false, kind: 'self' },
    { id: 'a-cash', name: '现金', initialBalance: 50000, order: 1, archived: false, kind: 'self' },
    { id: 'a-bank', name: '建行', initialBalance: 0, order: 2, archived: false, kind: 'self' },
    { id: 'a-old', name: '旧卡', initialBalance: 10000, order: 3, archived: true, kind: 'self' },
    { id: 'a-mom', name: '老妈', initialBalance: 0, order: 4, archived: false, kind: 'other' },
    { id: 'a-zhang', name: '老张', initialBalance: 0, order: 5, archived: false, kind: 'other' }
  ],
  categories: [
    cat('t-out', '支出', null, 'out'),
    cat('c-food', '食', 't-out'),
    cat('c-food-1', '午餐', 'c-food'),
    cat('c-food-2', '买菜', 'c-food'),
    cat('c-cloth', '衣', 't-out'),
    cat('c-home', '住', 't-out'),
    cat('t-in', '收入', null, 'in'),
    cat('c-salary', '工资', 't-in'),
    cat('c-gift-in', '红包', 't-in'),
    cat('t-favor', '人情往来', null, 'item'),
    cat('c-favor-out', '送礼', 't-favor'),
    cat('c-favor-in', '收礼', 't-favor')
  ],
  txns: [
    // 普通支出（单账户）
    { id: 'n1', type: 'normal', amount: 2500, direction: 'out', payments: [{ accountId: 'a-wx', amount: 2500 }], categoryId: 'c-food-1', date: '2026-11-01', note: '午饭', createdAt: 1 },
    // 普通支出（多账户分摊）
    { id: 'n2', type: 'normal', amount: 14000, direction: 'out', payments: [{ accountId: 'a-wx', amount: 10000 }, { accountId: 'a-cash', amount: 4000 }], categoryId: 'c-food-2', date: '2026-11-02', note: '超市', createdAt: 2 },
    // 普通收入
    { id: 'n3', type: 'normal', amount: 800000, direction: 'in', payments: [{ accountId: 'a-bank', amount: 800000 }], categoryId: 'c-salary', date: '2026-11-05', note: '工资', createdAt: 3 },
    // 转账
    { id: 'tr1', type: 'transfer', amount: 50000, accountId: 'a-wx', toAccountId: 'a-bank', date: '2026-11-06', note: '还信用卡', createdAt: 4 },
    // 校准
    { id: 'ad1', type: 'adjust', amount: -3000, accountId: 'a-cash', date: '2026-11-07', note: '盘账', createdAt: 5 },
    // 人情往来：计入流水，单账户
    { id: 'f1', type: 'favor', dir: 'out', counted: true, amount: 50000, categoryId: 'c-favor-out', fromList: [{ accountId: 'a-wx', amount: 50000 }], toList: [{ accountId: 'a-mom', amount: 50000 }], date: '2026-11-08', note: '给老妈', createdAt: 6 },
    // 人情往来：不计入流水
    { id: 'f2', type: 'favor', dir: 'out', counted: false, amount: 20000, categoryId: 'c-favor-out', fromList: [{ accountId: 'a-cash', amount: 20000 }], toList: [{ accountId: 'a-zhang', amount: 20000 }], date: '2026-11-09', note: '送二手手机', createdAt: 7 },
    // 人情往来：收到钱（计入流水）
    { id: 'f3', type: 'favor', dir: 'in', counted: true, amount: 30000, categoryId: 'c-favor-in', fromList: [{ accountId: 'a-mom', amount: 30000 }], toList: [{ accountId: 'a-wx', amount: 30000 }], date: '2026-11-10', note: '老妈给的', createdAt: 8 },
    // 人情往来：收到东西（不动钱）
    { id: 'f4', type: 'favor', dir: 'gift', counted: false, amount: 300000, categoryId: 'c-favor-in', otherId: 'a-mom', fromList: [], toList: [], date: '2026-11-11', note: '冰箱', createdAt: 9 },
    // 人情往来：多账户一起出
    { id: 'f5', type: 'favor', dir: 'out', counted: true, amount: 8800, categoryId: 'c-favor-out', fromList: [{ accountId: 'a-wx', amount: 5000 }, { accountId: 'a-cash', amount: 3800 }], toList: [{ accountId: 'a-zhang', amount: 8800 }], date: '2026-11-12', note: '凑份子', createdAt: 10 },
    // 上个月的两笔（测跨月）
    { id: 'n4', type: 'normal', amount: 6600, direction: 'out', payments: [{ accountId: 'a-cash', amount: 6600 }], categoryId: 'c-cloth', date: '2026-10-20', note: '袜子', createdAt: 11 },
    { id: 'n5', type: 'normal', amount: 120000, direction: 'out', payments: [{ accountId: 'a-bank', amount: 120000 }], categoryId: 'c-home', date: '2026-10-21', note: '房租', createdAt: 12 }
  ]
};

const out = process.argv[2] || 'tests/golden/dataset-synthetic.json';
writeFileSync(out, JSON.stringify(data, null, 2));
console.log(`已写入 ${out}：${data.txns.length} 笔流水，${data.accounts.length} 个账户，${data.categories.length} 个分类`);
