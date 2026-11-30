// pivot / placePoints / txnRows 的算法自测（不碰界面）
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const html = readFileSync('www/index.html', 'utf8');

const cat = (id, name, parentId, direction) => ({ id, name, parentId, order: 0, direction });
const dataset = {
  version: 2,
  settings: { location: 'auto' },
  accounts: [
    { id: 'a-wx', name: '微信', initialBalance: 0, order: 0, archived: false, kind: 'self' },
    { id: 'a-cash', name: '现金', initialBalance: 0, order: 1, archived: false, kind: 'self' },
    { id: 'a-mom', name: '老妈', initialBalance: 0, order: 2, archived: false, kind: 'other' }
  ],
  categories: [
    cat('t-out', '支出', null, 'out'),
    cat('c-food', '食', 't-out'),
    cat('c-food-1', '午餐', 'c-food'),
    cat('c-food-2', '买菜', 'c-food'),
    cat('t-in', '收入', null, 'in'),
    cat('c-salary', '工资', 't-in'),
    cat('t-favor', '人情往来', null, 'item'),
    cat('c-favor', '送礼', 't-favor')
  ],
  places: [
    { id: 'p-a', name: '公司楼下', detail: '便利店', lat: 30.1, lng: 120.1, radius: 150, usedCount: 3 },
    { id: 'p-b', name: '家', detail: '', lat: 30.2, lng: 120.2, radius: 150, usedCount: 1 }
  ],
  txns: [
    { id: 't1', kind: 'expense', amount: 2500, categoryId: 'c-food-1', placeId: 'p-a', postings: [{ accountId: 'a-wx', delta: -2500 }], date: '2026-11-02', createdAt: 1 },
    { id: 't2', kind: 'expense', amount: 10000, categoryId: 'c-food-2', placeId: 'p-b', postings: [{ accountId: 'a-cash', delta: -10000 }], date: '2026-11-03', createdAt: 2 },
    { id: 't3', kind: 'income', amount: 800000, categoryId: 'c-salary', postings: [{ accountId: 'a-wx', delta: 800000 }], date: '2026-11-05', createdAt: 3 },
    { id: 't4', kind: 'favor', counted: true, amount: 50000, categoryId: 'c-favor', placeId: 'p-a', counterpartyId: 'a-mom', postings: [{ accountId: 'a-wx', delta: -50000 }, { accountId: 'a-mom', delta: 50000 }], date: '2026-11-06', createdAt: 4 },
    { id: 't5', kind: 'gift', amount: 300000, categoryId: 'c-favor', placeId: 'p-b', counterpartyId: 'a-mom', postings: [], date: '2026-11-07', createdAt: 5 },
    { id: 't6', kind: 'transfer', amount: 20000, postings: [{ accountId: 'a-wx', delta: -20000 }, { accountId: 'a-cash', delta: 20000 }], date: '2026-11-08', createdAt: 6 },
    { id: 't7', kind: 'expense', amount: 99900, categoryId: 'c-food', placeId: 'p-a', postings: [{ accountId: 'a-wx', delta: -99900 }], date: '2026-10-09', createdAt: 7 }
  ]
};

const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'http://localhost/',
  beforeParse(window) {
    window.localStorage.setItem('ledgerly.v1', JSON.stringify(dataset));
    window.alert = () => {};
    window.confirm = () => true;
  }
});
const { window } = dom;
window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

await new Promise(r => setTimeout(r, 400));

let failed = 0;
const check = (ok, label, detail) => {
  console.log((ok ? '✅ ' : '❌ ') + label + (detail !== undefined ? '  → ' + detail : ''));
  if (!ok) failed++;
};
const q = (expr) => JSON.parse(window.eval(`JSON.stringify(${expr})`));

// 1. 按分类（二级）：食 = 25 + 100 = 125；送礼 = 500
const byCat = q(`pivot({ dim: 'category', level: 2, metric: 'out', from: '2026-11-01', to: '2026-11-30' }).rows`);
const food = byCat.find(r => r.label1 === '食');
const favor = byCat.find(r => r.label1 === '送礼');
check(food && food.value === 12500, '按二级分类汇总：食 125 元', food && food.value);
check(favor && favor.value === 50000, '人情往来计入「送礼」500 元', favor && favor.value);

// 2. 按一级分类：食/送礼 都在支出树下 → 都归「支出」
const byTop = q(`pivot({ dim: 'category', level: 1, metric: 'out', from: '2026-11-01', to: '2026-11-30' }).rows`);
const topOut = (byTop.find(r => r.label1 === '支出') || {}).value;
const topFavor = (byTop.find(r => r.label1 === '人情往来') || {}).value;
check(topOut === 12500 && topFavor === 50000,
  '按一级分类：支出 125、人情往来 500', JSON.stringify(byTop.map(r => r.label1 + '=' + r.value)));

// 3. 按地点
const byPlace = q(`pivot({ dim: 'place', metric: 'out', from: '2026-11-01', to: '2026-11-30' }).rows`);
const pa = byPlace.find(r => r.label1 === '便利店');
const pb = byPlace.find(r => r.label1 === '家');
check(pa && pa.value === 52500, '公司楼下（便利店）支出 525 元', pa && pa.value);
check(pb && pb.value === 10000, '家 支出 100 元', pb && pb.value);

// 4. 未记录地点的归到「未记录地点」
const noPlace = q(`pivot({ dim: 'place', metric: 'out', from: '2026-11-05', to: '2026-11-05' }).rows`);
check(noPlace.length === 0, '那天只有收入，支出查询为空', JSON.stringify(noPlace));

// 5. 按账户（只算我的账户）
const byAcc = q(`pivot({ dim: 'account', metric: 'out', from: '2026-11-01', to: '2026-11-30' }).rows`);
const wx = byAcc.find(r => r.label1 === '微信');
const cash = byAcc.find(r => r.label1 === '现金');
check(wx && wx.value === 52500, '微信支出 525 元（25 + 500，11 月）', wx && wx.value);
check(cash && cash.value === 10000, '现金支出 100 元', cash && cash.value);

// 6. 收入
const byIn = q(`pivot({ dim: 'category', level: 2, metric: 'in', from: '2026-11-01', to: '2026-11-30' }).rows`);
check(byIn.length === 1 && byIn[0].label1 === '工资' && byIn[0].value === 800000,
  '收入只有工资 8000 元', JSON.stringify(byIn.map(r => r.label1 + '=' + r.value)));

// 7. 交叉表：月份 × 一级分类（支出）
const cross = q(`pivot({ dim: 'month', dim2: 'category', level: 1, metric: 'out', from: '2026-10-01', to: '2026-11-30' }).rows`);
const octOut = cross.find(r => r.key1 === '2026-10' && r.label2 === '支出');
const novOut = cross.find(r => r.key1 === '2026-11' && r.label2 === '支出');
const novFavor = cross.find(r => r.key1 === '2026-11' && r.label2 === '人情往来');
check(octOut && octOut.value === 99900 && novOut && novOut.value === 12500 && novFavor && novFavor.value === 50000,
  '月份 × 分类交叉：10 月支出 999、11 月支出 125、11 月人情 500', JSON.stringify(cross.map(r => r.key1 + '/' + r.label2 + '=' + r.value)));

// 8. 笔数
const cnt = q(`pivot({ dim: 'month', metric: 'count', from: '2026-11-01', to: '2026-11-30' })`);
check(cnt.total === 4, '11 月计入收支的有 4 笔（礼物和转账不算）', cnt.total);

// 9. 地点坐标
const points = q(`placePoints({ from: '2026-11-01', to: '2026-11-30' })`);
check(points.length === 2 && points[0].lat === 30.1, '地点坐标出来了', JSON.stringify(points.map(p => p.name + ':' + p.lat)));

// 10. 单笔明细
const rows = q(`txnRows({ from: '2026-11-01', to: '2026-11-30' })`);
check(rows.length === 6, '明细 6 笔', rows.length);
check(rows.filter(r => r.net < 0).length === 3, '净支出 3 笔', rows.filter(r => r.net < 0).length);

console.log('');
console.log(failed === 0 ? '全部通过' : failed + ' 项没过');
process.exit(failed === 0 ? 0 : 1);
