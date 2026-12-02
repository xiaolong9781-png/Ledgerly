// 打包前把 www/index.html 压缩后写进 Android 资源目录。
// 只改打包产物，www/index.html 原文件不动；调试仍然用原文件。
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { minify } from 'html-minifier-terser';

const SRC = 'www/index.html';
const OUT = 'android/app/src/main/assets/public/index.html';

const before = readFileSync(SRC, 'utf8');
const after = await minify(before, {
  collapseWhitespace: true,
  conservativeCollapse: true,
  removeComments: true,
  removeRedundantAttributes: false,
  minifyCSS: true,
  minifyJS: { mangle: true, compress: true },
  ignoreCustomFragments: [/<%[\s\S]*?%>/, /<\?[\s\S]*?\?>/]
});

writeFileSync(OUT, after, 'utf8');
const b = statSync(SRC).size;
const a = statSync(OUT).size;
console.log('原始 %d KB → 压缩 %d KB（%d%%）', Math.round(b / 1024), Math.round(a / 1024), Math.round((1 - a / b) * 100));
