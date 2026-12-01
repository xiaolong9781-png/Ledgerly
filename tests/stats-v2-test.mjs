// 统计页 v2：矩形树图 + 折叠 + 分项块
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const html = readFileSync('www/index.html', 'utf8');

const cat = (id, name, parentId, direction) => ({ id, name, parentId, order: 0, direction });
const dataset = {
  version: 2,
  settings: { location: 'off' },
  accounts: [{ id: 'a-wx', name: '微信', initialBalance: 0, order: 0, archived: false, kind: 'self' }],
  categories: [
    cat('t-out', '支出', null, 'out'),
    cat('c-food', '食', 't-out'),
    cat('c-food-1', '午餐', 'c-food'),
    cat('c-food-2', '买菜', 'c-food'),
    cat('c-cloth', '衣', 't-out'),
    cat('c-cloth-1', '袜子', 'c-cloth'),
    cat('t-in', '收入', null, 'in'),
    cat('c-salary', '工资', 't-in')
  ],
  txns: [
    { id: '1', kind: 'expense', amount: 5000, categoryId: 'c-food-1', postings: [{ accountId: 'a-wx', delta: -5000 }], date: '2026-11-02', createdAt: 1 },
    { id: '2', kind: 'expense', amount: 3000, categoryId: 'c-food-2', postings: [{ accountId: 'a-wx', delta: -3000 }], date: '2026-11-03', createdAt: 2 },
    { id: '3', kind: 'expense', amount: 2000, categoryId: 'c-cloth-1', postings: [{ accountId: 'a-wx', delta: -2000 }], date: '2026-11-04', createdAt: 3 },
    { id: '4', kind: 'income', amount: 100000, categoryId: 'c-salary', postings: [{ accountId: 'a-wx', delta: 100000 }], date: '2026-11-05', createdAt: 4 }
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

const wait = (ms) => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (ok, label, detail) => {
  console.log((ok ? '✅ ' : '❌ ') + label + (detail !== undefined ? '  → ' + detail : ''));
  if (!ok) failed++;
};
const doc = window.document;
const q = (expr) => JSON.parse(window.eval(`JSON.stringify(${expr})`));

await wait(400);
window.eval("currentTab = 'stats'; ledgerMonth = '2026-11'; render();");
await wait(200);

// 1. 页面结构：两个图块（矩形树图 + 本月分项）
const blocks = [...doc.querySelectorAll('.st-block')];
check(blocks.length === 2, '统计页有两个图块', blocks.map(b => b.dataset.block).join('/'));
check(blocks[0].dataset.block === 'treemap', '第一个是矩形树图', blocks[0].dataset.block);
check(blocks[1].dataset.block === 'summary', '第二个是本月分项', blocks[1].dataset.block);

// 2. 矩形树图：两个一级块（食 80、衣 20），三个二级块
const tops = [...doc.querySelectorAll('.tm-top')];
check(tops.length === 2, '一级分类两块', tops.map(t => t.querySelector('.tm-cap i').textContent).join('/'));
const leaves = [...doc.querySelectorAll('.tm-leaf')];
check(leaves.length === 3, '二级分类三块（午餐/买菜/袜子）', leaves.length);

const foodCap = tops.map(t => t.querySelector('.tm-cap'));
const foodText = foodCap.map(c => c.querySelector('i').textContent + '=' + c.querySelector('em').textContent);
check(foodText.includes('食=¥80.00') && foodText.includes('衣=¥20.00'), '一级块上写了名字和金额', foodText.join(' '));

// 面积比例：食应该占 80%
const foodTop = tops.find(t => t.querySelector('.tm-cap i').textContent === '食');
check(Math.abs(parseFloat(foodTop.style.width) - 80) < 2, '食占宽约 80%', foodTop.style.width);

// 3. 折叠：点标题后收起，状态记在 settings.stats.collapsed
blocks[0].querySelector('.st-head').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(120);
const after = [...doc.querySelectorAll('.st-block')];
check(after[0].classList.contains('collapsed'), '点标题后收起来了');
check(q('loadData().settings.stats.collapsed').includes('treemap'), '折叠状态存进了 settings.stats', JSON.stringify(q('loadData().settings.stats.collapsed')));
check(doc.querySelectorAll('.tm-top').length === 0, '收起后不再渲染里面的方块');

// 4. 再点一次展开
after[0].querySelector('.st-head').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(120);
check(!doc.querySelector('.st-block').classList.contains('collapsed'), '再点一次展开');
check(doc.querySelectorAll('.tm-top').length === 2, '展开后又画出来了');

// 5. 本月分项里的老四块还在
const oldBlocks = [...doc.querySelectorAll('.stat-block')];
check(oldBlocks.length >= 2, '分项里有支出/收入块', oldBlocks.length);

console.log('');
console.log(failed === 0 ? '全部通过' : failed + ' 项没过');
process.exit(failed === 0 ? 0 : 1);
