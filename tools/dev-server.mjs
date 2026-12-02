/**
 * 开发服务器：给手机/电脑浏览器测试用，替代打包 APK。
 *
 *   1. 把 www/ 当静态目录对外提供，手机连同一 Wi-Fi 打开就能用
 *   2. 提供 /api/data 读写接口 —— 网页模式下账本存成电脑上的真文件，
 *      刷新不丢、可以预先灌入测试数据（APK 里没有这个接口，自动退回私有目录文件）
 *
 * 用法：node tools/dev-server.mjs [--port 8080]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW = path.join(ROOT, 'www');
const RELEASE = path.join(ROOT, 'release');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'dev-data.json');

const argv = process.argv.slice(2);
const portArg = argv.indexOf('--port');
const PORT = portArg >= 0 ? Number(argv[portArg + 1]) : 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > 20 * 1024 * 1024) { reject(new Error('请求体太大')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** 在 release/ 里找版本号最大的那个 ledgerly-vX.Y.apk */
function findLatestApk() {
  let best = null;

  for (const name of fs.existsSync(RELEASE) ? fs.readdirSync(RELEASE) : []) {
    const m = /^ledgerly-v([\d.]+)\.apk$/.exec(name);
    if (!m) continue;

    const parts = m[1].split('.').map(Number);
    if (!best || cmpVersion(parts, best.parts) > 0) {
      best = { name, version: m[1], parts };
    }
  }

  return best;
}

function cmpVersion(a, b) {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

const server = http.createServer(async (req, res) => {  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = decodeURIComponent(url.pathname);

  // ---------- 数据接口 ----------
  if (pathname === '/api/ping') {
    sendJson(res, 200, { ok: true, file: path.relative(ROOT, DATA_FILE) });
    return;
  }

  // 最新的安装包：给手机上的「检查更新」用
  if (pathname === '/api/latest') {
    const latest = findLatestApk();
    if (!latest) {
      sendJson(res, 200, { ok: false, version: '', apk: '' });
      return;
    }
    sendJson(res, 200, {
      ok: true,
      version: latest.version,
      apk: '/release/' + latest.name
    });
    return;
  }

  // 手机把日志传上来：按设备名+日期落成文本文件
  if (pathname === '/api/log' && req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  if (pathname === '/api/log' && req.method === 'POST') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    try {
      const body = await readBody(req);
      const payload = JSON.parse(body.toString('utf8') || '{}');
      const device = String(payload.device || 'device').replace(/[^\w\u4e00-\u9fa5-]/g, '_').slice(0, 40);
      const day = String(payload.day || new Date().toISOString().slice(0, 10));
      const dir = path.join(ROOT, 'logs');
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, device + '-' + day + '.log');
      // 去重：同一条（时间+会话+序号）只写一次，重复上传不会把文件撑大
      const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      const seen = new Set();
      for (const line of existing.split('\n')) {
        if (!line.trim()) continue;
        try { const o = JSON.parse(line); seen.add(o.t + '|' + o.s + '|' + o.n); } catch (e) { /* 旧行忽略 */ }
      }
      const fresh = (Array.isArray(payload.entries) ? payload.entries : [])
        .filter((x) => !seen.has(x.t + '|' + x.s + '|' + x.n));
      const lines = fresh.map((x) => JSON.stringify(x)).join('\n');
      if (lines) fs.appendFileSync(file, lines + '\n', 'utf8');

      sendJson(res, 200, { ok: true, file: path.relative(ROOT, file), count: Array.isArray(payload.entries) ? payload.entries.length : 1 });
    } catch (err) {
      sendJson(res, 200, { ok: false, error: String(err.message || err) });
    }
    return;
  }

  if (pathname === '/api/data') {
    if (req.method === 'GET') {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(raw);
      } catch (err) {
        sendJson(res, 200, { ok: true, data: null });
      }
      return;
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      try {
        const body = await readBody(req);
        const text = body.toString('utf8');
        JSON.parse(text); // 先校验是不是合法 JSON，别把坏数据写进去
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const tmp = DATA_FILE + '.tmp';
        fs.writeFileSync(tmp, text, 'utf8');
        fs.renameSync(tmp, DATA_FILE);
        console.log('[数据已保存] ' + new Date().toLocaleTimeString() + '  ' + text.length + ' 字节');
        sendJson(res, 200, { ok: true });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err && err.message) });
      }
      return;
    }

    sendJson(res, 405, { ok: false, error: '只支持 GET / PUT' });
    return;
  }

  // ---------- 静态文件 ----------
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: '只支持 GET' });
    return;
  }

  // 安装包：/release/xxx.apk 直接从 release 目录取
  const isRelease = pathname.startsWith('/release/');
  const baseDir = isRelease ? RELEASE : WWW;
  const rel = isRelease
    ? pathname.slice('/release'.length)
    : (pathname === '/' ? '/index.html' : pathname);

  const filePath = path.join(baseDir, rel);

  // 防目录穿越
  if (!filePath.startsWith(baseDir)) {
    sendJson(res, 403, { ok: false, error: '越界' });
    return;
  }

  fs.readFile(filePath, (err, buf) => {
    if (err) {
      if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('找不到：' + rel);
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family === 'IPv4' && !n.internal) ips.push(n.address);
    }
  }

  console.log('');
  console.log('  记账 · 开发服务器已启动');
  console.log('  电脑本机：  http://localhost:' + PORT + '/');
  for (const ip of ips) console.log('  手机同网：  http://' + ip + ':' + PORT + '/');
  console.log('  数据文件：  ' + DATA_FILE);
  console.log('  最新安装包：' + (findLatestApk() ? findLatestApk().name : '（release 里还没有）'));
  console.log('');
  console.log('  手机打不开？依次看：① 手机和电脑连的是不是同一个 Wi-Fi');
  console.log('  ② Windows 防火墙弹窗点了「允许」没有 ③ 路由器有没有开「AP 隔离」');
  console.log('');
});
