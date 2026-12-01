// 金标准比对：把当前代码的答案和快照比，差一分钱都要报出来
// 用法：node tests/golden/check.mjs --data tests/golden/dataset-synthetic.json --golden tests/golden/golden-synthetic.json
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};

const dataPath = arg('--data');
const goldenPath = arg('--golden');
if (!dataPath || !goldenPath) {
  console.error('用法：node tests/golden/check.mjs --data <账本.json> --golden <快照.json>');
  process.exit(2);
}

// 现场跑一遍快照，再和基准比
const tmp = join(mkdtempSync(join(tmpdir(), 'golden-')), 'now.json');
execFileSync(process.execPath, ['tests/golden/capture.mjs', '--data', dataPath, '--out', tmp], { stdio: 'inherit' });

const golden = JSON.parse(readFileSync(goldenPath, 'utf8'));
const now = JSON.parse(readFileSync(tmp, 'utf8'));

const diffs = [];
const walk = (a, b, path) => {
  if (diffs.length > 200) return;
  const ta = a === null ? 'null' : Array.isArray(a) ? 'array' : typeof a;
  const tb = b === null ? 'null' : Array.isArray(b) ? 'array' : typeof b;
  if (ta !== tb) { diffs.push(`${path}: 类型变了（基准 ${ta} / 现在 ${tb}）`); return; }

  if (ta === 'array') {
    if (a.length !== b.length) diffs.push(`${path}: 条数变了（基准 ${a.length} / 现在 ${b.length}）`);
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) walk(a[i], b[i], `${path}[${i}]`);
    return;
  }

  if (ta === 'object') {
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) walk(a ? a[k] : undefined, b ? b[k] : undefined, path ? `${path}.${k}` : k);
    return;
  }

  if (a !== b) diffs.push(`${path}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);
};

// meta 里的时间、版本号、以及「可选月份的上限（=当前月）」不算差异
const stripMeta = (o) => ({
  ...o,
  meta: { ...o.meta, capturedAt: null, appVersion: null },
  monthRange: { ...o.monthRange, max: null }
});
walk(stripMeta(golden), stripMeta(now), '');

if (diffs.length === 0) {
  console.log('\n✅ 跟金标准完全一致');
  process.exit(0);
}

console.log(`\n❌ 有 ${diffs.length} 处不一致：`);
for (const d of diffs.slice(0, 40)) console.log('  ' + d);
if (diffs.length > 40) console.log(`  ……还有 ${diffs.length - 40} 处`);
process.exit(1);
