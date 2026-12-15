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
    window.localStorage.setItem('ledgerly.snapshot', JSON.stringify(dataset));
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

// 1. 页面结构：五个图块（矩形树图 + 桑基图 + 热力/点阵 + 堆叠面积 + 本月分项）
const blocks = [...doc.querySelectorAll('.st-block')];
check(blocks.length === 6, '统计页有六个图块', blocks.map(b => b.dataset.block).join('/'));
check(blocks[0].dataset.block === 'summary', '第一个是本月分项', blocks[0].dataset.block);
check(blocks[1].dataset.block === 'balance', '第二个是人情对等', blocks[1].dataset.block);
check(blocks[2].dataset.block === 'treemap', '第三个是矩形树图', blocks[2].dataset.block);
check(blocks[3].dataset.block === 'sankey', '第四个是桑基图', blocks[3].dataset.block);
check(blocks[4].dataset.block === 'heat', '第五个是热力/点阵', blocks[4].dataset.block);
check(blocks[5].dataset.block === 'stacked', '第六个是堆叠面积', blocks[5].dataset.block);

// 2.1 桑基图：左边收入/期初余额，右边大类
const sk = doc.querySelector('.st-block[data-block="sankey"] .st-sankey');
check(!!sk, '桑基图画出 SVG');
check(sk && sk.querySelectorAll('path').length >= 2, '桑基图有从收入/余额到支出的流量带', sk && sk.querySelectorAll('path').length);
check(sk && sk.querySelectorAll('rect').length >= 3, '桑基图有左侧来源和右侧大类节点', sk && sk.querySelectorAll('rect').length);

// 2. 矩形树图：两个大块（食 80、衣 20），三个小块；面积不被标题条占用
const tops = [...doc.querySelectorAll('.tm-top')];
check(tops.length === 2, '两个大类块', tops.length);
const leaves = [...doc.querySelectorAll('.tm-leaf')];
check(leaves.length === 3, '三个二级小块（午餐/买菜/袜子）', leaves.length);

const legend = [...doc.querySelectorAll('.st-block[data-block="treemap"] .tm-legend-item')].map(e => e.textContent.replace(/\s+/g, ' ').trim());
check(legend.length === 2 && legend.some(t => t.indexOf('食') === 0) && legend.some(t => t.indexOf('衣') === 0),
  '大类名字在下面的图例里', legend.join(' / '));

// 面积比例：食应该占 80%（整块面积，没有被标题条偷掉）
const foodTop = tops.find(t => parseFloat(t.style.width) > 70);
check(foodTop && Math.abs(parseFloat(foodTop.style.width) - 80) < 2, '食占宽约 80%', foodTop && foodTop.style.width);

// 3. 折叠：点标题后收起，状态记在 settings.stats.collapsed
blocks[2].querySelector('.st-head').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(120);
const after = [...doc.querySelectorAll('.st-block')];
check(after[2].classList.contains('collapsed'), '点标题后收起来了');
check(q('loadData().settings.stats.collapsed').includes('treemap'), '折叠状态存进了 settings.stats', JSON.stringify(q('loadData().settings.stats.collapsed')));
check(doc.querySelectorAll('.tm-top').length === 0, '收起后不再渲染里面的方块');

// 4. 再点一次展开
after[2].querySelector('.st-head').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(120);
check(!doc.querySelectorAll('.st-block')[2].classList.contains('collapsed'), '再点一次展开');
check(doc.querySelectorAll('.tm-top').length === 2, '展开后又画出来了');

// 5. 本月分项里的老四块还在
const oldBlocks = [...doc.querySelectorAll('.stat-block')];
check(oldBlocks.length >= 2, '分项里有支出/收入块', oldBlocks.length);

// 6. 热力/点阵：默认「方块 + 按类别」
check(doc.querySelectorAll('.st-block[data-block="heat"] .ht-ctrl').length === 1, '热力块有两个开关');
check(doc.querySelectorAll('.st-block[data-block="heat"] .ht-grid').length === 1, '默认是类别模式（网格）');
const heatCells = doc.querySelectorAll('.ht-grid .ht-cell').length;
check(heatCells === 3 * 2, '类别模式只画有数据的 3 天 × 2 个大类 = 6 格', heatCells);
check(doc.querySelectorAll('.ht-barcell').length === 2, '顶部有 2 个柱状（每个大类一根）', doc.querySelectorAll('.ht-barcell').length);

// 7. 切到日历模式
const calBtn = [...doc.querySelectorAll('.st-block[data-block="heat"] .ht-seg button')].find(b => b.textContent === '日历');
calBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(150);
check(doc.querySelectorAll('.ht-cal').length === 1, '切到日历模式');
check(doc.querySelectorAll('.ht-cal-cell').length === 30, '日历有 30 个日期格', doc.querySelectorAll('.ht-cal-cell').length);

// 8. 切成圆点
const dotBtn = [...doc.querySelectorAll('.st-block[data-block="heat"] .ht-seg button')].find(b => b.textContent === '圆点');
dotBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(150);
check(doc.querySelector('.ht-cal.ht-dot, .ht-cal.ht-dot') !== null || doc.querySelector('.ht-dot') !== null, '切成圆点后带 ht-dot 样式');
check(q('loadData().settings.stats.heat.shape') === 'dot', '形状存进 settings.stats.heat', JSON.stringify(q('loadData().settings.stats.heat')));

// 9. 堆叠面积：默认按账户；切到按大类
check(doc.querySelectorAll('.st-area').length === 1, '堆叠面积画出了 SVG');
const stackPaths = doc.querySelectorAll('.st-area path').length;
check(stackPaths >= 1, '至少有一层面积（顶线不画，只在图例里）', stackPaths);
const stackLegend = [...doc.querySelectorAll('.st-block[data-block="stacked"] .tm-legend-item')]
  .map(e => e.textContent.replace(/\s+/g, ' ').trim());
check(stackLegend.length >= 1, '堆叠面积有图例', stackLegend.join(' / '));

const catBtn = [...doc.querySelectorAll('.st-block[data-block="stacked"] .ht-seg button')]
  .find(b => b.textContent === '按大类');
catBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(150);
check(q('loadData().settings.stats.stack.mode') === 'category', '切到按大类并存进设置', JSON.stringify(q('loadData().settings.stats.stack')));
const catLegend = [...doc.querySelectorAll('.st-block[data-block="stacked"] .tm-legend-item')]
  .map(e => e.textContent.replace(/\s+/g, ' ').trim());
check(catLegend.some(t => t.indexOf('食') === 0) && catLegend.some(t => t.indexOf('衣') === 0),
  '大类模式图例是食 / 衣', catLegend.join(' / '));

// 10. 等比缩放：把容器宽度假装成 520（桌面），整页应放大到 520/390
const listEl = doc.getElementById('list');
Object.defineProperty(listEl, 'clientWidth', { configurable: true, get: () => 520 });
window.eval("currentTab = 'stats'; ledgerMonth = '2026-11'; render();");
await wait(200);
const s = parseFloat(listEl.style.getPropertyValue('--s'));
check(Math.abs(s - 520 / 390) < 0.01, '桌面宽度下缩放比 = 520/390', s);
const stackSvg = doc.querySelector('.st-area');
const expectH = Math.min(200 * s, window.innerHeight * 0.32);
check(stackSvg && Math.abs(parseFloat(stackSvg.getAttribute('viewBox').split(' ')[3]) - expectH) < 1,
  '堆叠面积高度跟着放大', stackSvg && stackSvg.getAttribute('viewBox'));

// 11. 默认月份：当前月没数据时自动落到最近有数据的月份，并同步给首页
window.eval("ledgerMonth = null; currentTab = 'stats'; render();");
await wait(200);
const monthLabel = doc.querySelector('.month-label').textContent;
check(monthLabel.indexOf('11 月') > 0, '没数据时自动跳到最近有数据的月份', monthLabel);
check(q('ledgerMonth') === '2026-11', '月份同步给首页', q('ledgerMonth'));
check(doc.querySelectorAll('.month-bar button').length === 2, '统计页有左右翻月按钮', doc.querySelectorAll('.month-bar button').length);

console.log('');
console.log(failed === 0 ? '全部通过' : failed + ' 项没过');
process.exit(failed === 0 ? 0 : 1);
