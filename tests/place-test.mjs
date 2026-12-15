// 位置功能自测：开关打开时记账自动带上当前坐标；没有任何选地点的界面
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const html = readFileSync('www/index.html', 'utf8');

const dataset = {
  version: 2,
  settings: { location: 'auto' },
  accounts: [
    { id: 'a-wx', name: '微信', initialBalance: 100000, order: 0, archived: false, kind: 'self' }
  ],
  categories: [
    { id: 't-out', parentId: null, name: '支出', order: 0, direction: 'out' },
    { id: 'c-food', parentId: 't-out', name: '食', order: 0 }
  ],
  txns: []
};

const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'http://localhost/',
  beforeParse(window) {
    window.localStorage.setItem('ledgerly.snapshot', JSON.stringify(dataset));
    window.alert = () => {};
    window.confirm = () => true;
    Object.defineProperty(window.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok) => setTimeout(() => ok({
          coords: { latitude: 30.5, longitude: 120.5, accuracy: 12 }
        }), 5)
      }
    });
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
const q = (expr) => JSON.parse(window.eval(`JSON.stringify(${expr})`));

await wait(400);

// 1. 界面上不该再有选地点的按钮 / 弹窗
check(window.eval("document.getElementById('entry-place')") === null, '记账面板没有「位置」按钮');
check(window.eval("document.getElementById('place')") === null, '没有地点选择弹窗');

// 2. 开着开关记账：自动带上当前坐标
window.eval("selectedCategoryId = 'c-food'; openSheet();");
await wait(250);
window.eval("document.querySelector('#entry-rows .favor-amount').value = '12.50'; saveSheet();");
await wait(150);

let txn = q('loadData().txns')[0];
check(!!txn && !!txn.geo, '流水自动带上坐标', JSON.stringify(txn && txn.geo));
check(txn && txn.geo.lat === 30.5 && txn.geo.lng === 120.5, '坐标就是当前位置', txn && txn.geo.lat + ',' + txn.geo.lng);
check(txn && txn.placeId === undefined && txn.recordGeo === undefined, '没有残留的 placeId / recordGeo');

// 3. 关掉开关：再记一笔就不带坐标
window.eval("currentTab = 'system'; render();");
await wait(80);
window.eval("document.querySelector('.sys-row span').parentElement.click();");
await wait(80);
check(q('loadData().settings.location') === 'off', '系统页开关能关掉', q('loadData().settings.location'));

window.eval("currentTab = 'home'; selectedCategoryId = 'c-food'; openSheet();");
await wait(150);
window.eval("document.querySelector('#entry-rows .favor-amount').value = '5'; saveSheet();");
await wait(150);

const list = q('loadData().txns');
check(list.length === 2 && !list[1].geo, '关掉开关后不再记坐标', JSON.stringify(list[1] && list[1].geo));

// 4. 查询能按坐标聚成位置
const byPlace = q(`pivot({ dim: 'place', metric: 'out' })`);
const cell = byPlace.rows.find(r => r.key1 === '30.5,120.5');
const none = byPlace.rows.find(r => r.key1 === 'none');
check(cell && cell.value === 1250, '按位置查询：那个坐标格是 12.5 元', cell && cell.value);
check(none && none.value === 500, '没坐标的那笔归到「未记录位置」', none && none.value);

const points = q(`placePoints({})`);
check(points.length === 1 && points[0].lat === 30.5, 'placePoints 出了一个点', JSON.stringify(points));

console.log('');
console.log(failed === 0 ? '全部通过' : failed + ' 项没过');
process.exit(failed === 0 ? 0 : 1);
