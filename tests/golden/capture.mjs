// 金标准快照：把这个 App「现在的答案」原样抄下来（账户余额、每月合计、每行流水文字、统计分块、导出行）
// 用法：node tests/golden/capture.mjs --data tests/golden/dataset-synthetic.json --out tests/golden/golden-synthetic.json
import { JSDOM } from 'jsdom';
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};

const dataPath = arg('--data');
const outPath = arg('--out');
if (!dataPath || !outPath) {
  console.error('用法：node tests/golden/capture.mjs --data <账本.json> --out <快照.json>');
  process.exit(2);
}

const html = readFileSync('www/index.html', 'utf8');
const dataset = JSON.parse(readFileSync(dataPath, 'utf8'));

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  url: 'http://localhost/',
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
const clickTab = (doc, tab) => {
  const b = [...doc.querySelectorAll('.bottom-nav button')].find(x => x.dataset.tab === tab);
  if (b) b.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
};

const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

(async () => {
  await wait(320);

  const doc = window.document;
  const evalJSON = (expr) => JSON.parse(window.eval(`JSON.stringify(${expr})`));

  const accounts = evalJSON('loadData().accounts.map(a => ({ name: a.name, kind: a.kind || "self", archived: !!a.archived, balance: accountBalance(a, loadData().txns) }))');
  const monthRange = evalJSON('monthRange(loadData())');
  const categoryPaths = evalJSON('loadData().categories.map(c => ({ id: c.id, name: c.name, direction: c.direction || null, path: categoryPath(loadData(), c.id) }))');
  const exportRows = evalJSON('buildExportRows(loadData())');

  const months = [...new Set(dataset.txns.map(t => String(t.date || '').slice(0, 7)).filter(Boolean))].sort();
  const perMonth = {};

  for (const m of months) {
    window.eval(`ledgerMonth = ${JSON.stringify(m)}`);

    clickTab(doc, 'home');
    await wait(40);

    const monthSum = doc.querySelector('.month-sum');
    const ledger = {
      out: monthSum ? clean(monthSum.querySelector('.out b').textContent) : null,
      in: monthSum ? clean(monthSum.querySelector('.in b').textContent) : null,
      empty: !!doc.querySelector('.empty'),
      rows: [...doc.querySelectorAll('.txn')].map(row => ({
        cat: clean(row.querySelector('.cat').textContent),
        acc: clean(row.querySelector('.acc').textContent),
        amt: clean(row.querySelector('.amt').textContent),
        cls: row.querySelector('.amt').className
      }))
    };

    clickTab(doc, 'stats');
    await wait(40);

    const stats = [...doc.querySelectorAll('.stat-block')].map(b => ({
      title: clean(b.querySelector('.stat-title').textContent),
      rows: [...b.querySelectorAll('.stat-row')].map(r => clean(r.textContent))
    }));

    perMonth[m] = { ledger, stats };
  }

  const snapshot = {
    meta: {
      capturedAt: new Date().toISOString(),
      appVersion: window.eval('APP_VERSION'),
      dataset: dataPath.replace(/\\/g, '/').split('/').pop(),
      txnCount: dataset.txns.length,
      accountCount: dataset.accounts.length,
      categoryCount: dataset.categories.length
    },
    accounts,
    monthRange,
    categoryPaths,
    months: perMonth,
    exportRows
  };

  writeFileSync(outPath, JSON.stringify(snapshot, null, 2));
  console.log(`快照已写入 ${outPath}`);
  console.log(`  账户 ${accounts.length} 个、分类 ${categoryPaths.length} 个、月份 ${months.join(' / ')}`);
  console.log(`  导出 ${exportRows.length} 行（含表头）`);
  console.log(`  流水行合计 ${Object.values(perMonth).reduce((n, m) => n + m.ledger.rows.length, 0)} 行`);
  process.exit(0);
})();
