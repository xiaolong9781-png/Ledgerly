// 地点流程自测：自动定位建地点、手动选地点、保存时把地点写进流水
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const html = readFileSync('www/index.html', 'utf8');

const dataset = {
  version: 2,
  settings: { location: 'auto' },
  accounts: [
    { id: 'a-wx', name: '微信', initialBalance: 100000, order: 0, archived: false, kind: 'self' },
    { id: 'a-mom', name: '老妈', initialBalance: 0, order: 1, archived: false, kind: 'other' }
  ],
  categories: [
    { id: 't-out', parentId: null, name: '支出', order: 0, direction: 'out' },
    { id: 'c-food', parentId: 't-out', name: '食', order: 0 },
    { id: 't-favor', parentId: null, name: '人情往来', order: 1, direction: 'item' },
    { id: 'c-gift', parentId: 't-favor', name: '送礼', order: 0 }
  ],
  places: [],
  txns: []
};

const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'http://localhost/',
  beforeParse(window) {
    window.localStorage.setItem('ledgerly.v1', JSON.stringify(dataset));
    window.alert = () => {};
    window.confirm = () => true;
    window.__prompts = [];
    window.prompt = () => (window.__prompts.length ? window.__prompts.shift() : null);
    // 假定位：固定坐标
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

// 1. 打开记账面板，自动定位应该建出一个带坐标的地点
window.eval("selectedCategoryId = 'c-food'; openSheet();");
await wait(300);

const places = q('loadData().places');
check(places.length === 1, '自动定位建了一个地点', JSON.stringify(places.map(p => p.name)));
check(places[0] && places[0].lat === 30.5, '地点带坐标', places[0] && places[0].lat);
check(window.eval("document.getElementById('entry-place').textContent").includes('地点 1'),
  '面板上的按钮显示地点名', window.eval("document.getElementById('entry-place').textContent"));

// 2. 保存这一笔，地点和「记账时位置」都要写进去
window.eval("document.querySelector('#entry-rows .favor-amount').value = '12.50'; saveSheet();");
await wait(120);

const saved = q('loadData().txns')[0];
check(saved && saved.placeId === places[0].id, '流水记住了地点', saved && saved.placeId);
check(saved && saved.recordGeo && saved.recordGeo.lat === 30.5, '流水留了记账时坐标', JSON.stringify(saved && saved.recordGeo));
check(q('loadData().places')[0].usedCount === 1, '地点使用次数 +1', q('loadData().places')[0].usedCount);

// 3. 手动打开地点选择器，能看到历史地点
window.eval("openPlacePicker('sheet');");
await wait(60);
check(window.eval("document.querySelectorAll('#place-body .picker-row').length") === 1,
  '选择器里列出了 1 个地点', window.eval("document.querySelectorAll('#place-body .picker-row').length"));

// 4. 「不记录」能清掉选择
window.eval("document.getElementById('place-clear').click();");
await wait(40);
check(window.eval("document.getElementById('entry-place').textContent").includes('位置'),
  '点「不记录」后按钮回到「📍 位置」', window.eval("document.getElementById('entry-place').textContent"));

// 5. 系统页开关能切
window.eval("currentTab = 'system'; render();");
await wait(80);
const before = q('loadData().settings.location');
window.eval("document.querySelector('.sys-row span').parentElement.click()");
await wait(80);
const after = q('loadData().settings.location');
check(before === 'auto' && after === 'off', '系统页的定位开关能关掉', before + ' → ' + after);

// 6. 手填新建（补记用：只给名字，不带坐标）
window.eval("openPlacePicker('sheet'); window.__prompts = ['沃尔玛超市']; document.getElementById('place-new').click();");
await wait(80);
const afterNew = q('loadData().places');
const market = afterNew.find(p => p.name === '沃尔玛超市');
check(!!market, '手填新建出了一个地点', JSON.stringify(afterNew.map(p => p.name)));
check(market && market.lat === null, '手填的地点没有坐标（补记不会把当前位置算进去）', market && market.lat);
check(window.eval("document.getElementById('entry-place').textContent").includes('沃尔玛超市'),
  '按钮显示新地点', window.eval("document.getElementById('entry-place').textContent"));

// 7. 改名 + 备注
window.eval("openPlacePicker('sheet'); window.__prompts = ['超市', '市中心店']; document.getElementById('place-rename').click();");
await wait(80);
const renamed = q('loadData().places').find(p => p.id === 'p-none' || p.name === '超市');
check(renamed && renamed.name === '超市' && renamed.detail === '市中心店',
  '改名和备注都生效', JSON.stringify(renamed && { name: renamed.name, detail: renamed.detail }));

// 8. 把没坐标的地点绑定到当前位置
window.eval("openPlacePicker('sheet');");
await wait(40);
window.eval("document.getElementById('place-bind').click();");
await wait(150);
const bound = q('loadData().places').find(p => p.name === '超市');
check(bound && bound.lat === 30.5, '绑定后有了坐标', bound && bound.lat);

console.log('');
console.log(failed === 0 ? '全部通过' : failed + ' 项没过');
process.exit(failed === 0 ? 0 : 1);
