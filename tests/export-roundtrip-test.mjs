// 导出的两种格式必须能各自往返：
//   xlsx（完整格式）→ 再导入 → 人情还是人情、礼物还是礼物、转账还是转账
//   csv（通用格式） → 再导入 → 人情变转账（对方仍保留）、礼物变收入（谁送的进备注）
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const html = readFileSync('www/index.html', 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/' });
const { window } = dom;

let failed = 0;
function check(ok, name, extra) {
  console.log((ok ? '✅ ' : '❌ ') + name + (extra === undefined ? '' : '  → ' + extra));
  if (!ok) failed++;
}

const data = {
  version: 2,
  accounts: [
    { id: 'acc-cash', name: '现金', kind: 'self', initialBalance: 0 },
    { id: 'acc-wx', name: '微信钱包', kind: 'self', initialBalance: 0 },
    { id: 'acc-kong', name: '张三', kind: 'other', initialBalance: 0 }
  ],
  categories: [
    { id: 'tree-expense', parentId: null, name: '支出', order: 0, direction: 'out' },
    { id: 'cat-food', parentId: 'tree-expense', name: '食', order: 0 },
    { id: 'cat-lunch', parentId: 'cat-food', name: '午餐', order: 0 },
    { id: 'tree-item', parentId: null, name: '人情往来', order: 2, direction: 'item' },
    { id: 'cat-gift', parentId: 'tree-item', name: '礼物', order: 0 }
  ],
  txns: [
    { id: 't1', kind: 'expense', amount: 1200, categoryId: 'cat-lunch', postings: [{ accountId: 'acc-cash', delta: -1200 }], date: '2026-11-01', note: '午饭' },
    { id: 't2', kind: 'transfer', amount: 50000, postings: [{ accountId: 'acc-cash', delta: -50000 }, { accountId: 'acc-wx', delta: 50000 }], date: '2026-11-02', note: '存微信' },
    { id: 't3', kind: 'favor', counted: true, amount: 3000, categoryId: 'cat-gift', postings: [{ accountId: 'acc-wx', delta: -3000 }, { accountId: 'acc-kong', delta: 3000 }], counterpartyId: 'acc-kong', date: '2026-11-03', note: '生日礼物' },
    { id: 't4', kind: 'favor', counted: false, amount: 2000, categoryId: 'cat-gift', postings: [{ accountId: 'acc-wx', delta: -2000 }, { accountId: 'acc-kong', delta: 2000 }], counterpartyId: 'acc-kong', date: '2026-11-04', note: '随手礼' },
    { id: 't5', kind: 'favor', counted: false, dir: 'in', amount: 8000, categoryId: 'cat-gift', postings: [], counterpartyId: 'acc-kong', date: '2026-11-05', note: '一箱苹果' }
  ],
  settings: {}
};

window.eval('window.__data = ' + JSON.stringify(data));

// ---- 完整格式（xlsx）----
const full = window.eval('buildExportRows(window.__data, "xlsx")');
check(full[0].length === 11, '完整格式 11 列（多一列对方账户）', full[0].join('/'));
check(full[0][8] === '计入流水', '第 9 列是「计入流水」', full[0][8]);
check(full.some(r => r[1] === '人情'), '人情导成「类型=人情」');
check(!full.some(r => r[1] === '物品'), '不再有「物品」类型');
check(full.filter(r => r[1] === '人情').length === 3, '钱和物都是「人情」', full.filter(r => r[1] === '人情').length);
const favRow = full.find(r => r[1] === '人情' && r[8] === '否');
check(!!favRow, '不计入流水的人情标成「否」');

const backFull = window.eval('convertBillRows(' + JSON.stringify(full) + ')');
check(backFull.txns.filter(t => t.kind === 'favor').length === 3, '完整格式：3 笔人情回来了', backFull.txns.filter(t => t.kind === 'favor').length);
check(backFull.txns.filter(t => t.kind === 'favor' && !t.postings.length).length === 2, '完整格式：2 笔没动钱的人情回来了', backFull.txns.filter(t => t.kind === 'favor' && !t.postings.length).length);
check(backFull.txns.filter(t => t.kind === 'transfer').length === 1, '完整格式：转账还是转账', backFull.txns.filter(t => t.kind === 'transfer').length);
const favorCounted = backFull.txns.filter(t => t.kind === 'favor').map(t => t.counted).sort();
check(favorCounted.join(',') === 'false,false,true', '完整格式：计入/不计入都保住了', favorCounted.join(','));
const gift = backFull.txns.find(t => t.kind === 'favor' && !t.postings.length);
check(gift && gift.counterpartyId && backFull.accounts.find(a => a.id === gift.counterpartyId).name === '张三',
  '完整格式：送礼人保住了', gift && gift.counterpartyId);

// ---- 通用格式（csv）----
const csv = window.eval('buildExportRows(window.__data, "csv")');
check(csv[0].length === 9, 'CSV 还是 9 列', csv[0].join('/'));
check(!csv.some(r => r[1] === '人情' || r[1] === '物品'), 'CSV 里没有人情/物品类型');
const backCsv = window.eval('convertBillRows(' + JSON.stringify(csv) + ')');
check(backCsv.txns.filter(t => t.kind === 'transfer').length === 3, 'CSV 导回来：人情变转账、对方保留', backCsv.txns.filter(t => t.kind === 'transfer').length);
check(backCsv.txns.some(t => t.kind === 'income' && String(t.note).includes('张三 送的')), 'CSV 导回来：礼物变收入、谁送的进备注');

// ---- 没有分类的行不许造出「未分类」 ----
const bare = [
  ['日期', '类型', '金额', '类别', '二级分类', '账户', '转出账户', '转入账户', '计入流水', '备注'],
  ['2026-11-01', '人情', '80.00', '', '', '', '', '张三', '否', '没分类的人情'],
  ['2026-11-02', '支出', '12.00', '', '', '现金', '', '', '否', '没分类的校准']
];
const backBare = window.eval('convertBillRows(' + JSON.stringify(bare) + ')');
check(!backBare.categories.some(c => c.name === '未分类'), '空分类不再产生「未分类」',
  backBare.categories.map(c => c.name).join(','));
check(backBare.txns.every(t => !t.categoryId), '空分类的流水 categoryId 为空', backBare.txns.length);

console.log('');
console.log(failed === 0 ? '全部通过' : failed + ' 项没过');
process.exit(failed === 0 ? 0 : 1);
