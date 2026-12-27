#!/usr/bin/env node
/* ==========================================================================
   SERVE  -  a tiny web server to look at the shop on your own computer.

   Run it from the shop folder:      node tools/serve.mjs
   On another port:                  node tools/serve.mjs 3000
   Then open the address it prints (http://127.0.0.1:8080/).
   To stop it: press Ctrl+C in this window, or close the window.

   It only answers to this computer (127.0.0.1), only reads files inside the
   shop folder, and never changes anything. It is for trying the shop out,
   not for putting it on the internet (see docs/GOING-LIVE.md for that).
   ========================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = '127.0.0.1';
const arg = process.argv.slice(2).find((a) => /^\d+$/.test(a));
const PORT = Number(arg || process.env.PORT || 8080);
const QUIET = process.argv.includes('--quiet');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.avif': 'image/avif', '.ico': 'image/x-icon', '.bmp': 'image/bmp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.pdf': 'application/pdf'
};

/* Turns the address into a file inside the shop folder, or null when it points outside it. */
function fileFor(urlPath) {
  let clean;
  try { clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0]); } catch (e) { return null; }
  if (clean.indexOf('\0') >= 0) return null;
  const parts = clean.split(/[\\/]+/).filter(Boolean);
  if (parts.some((p) => p === '..' || p === '.' || p.charAt(0) === '.' || p.indexOf(':') >= 0)) return null;      // no ../, no hidden files, no C:
  const full = path.join(ROOT, ...parts);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  return full;
}

function send(res, status, headers, body, headOnly) {
  res.writeHead(status, Object.assign({ 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }, headers));
  if (headOnly || body === null) res.end(); else res.end(body);
}

function notFound(res, headOnly) {
  fs.readFile(path.join(ROOT, '404.html'), (err, page) => {
    if (err) send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Page not found', headOnly);
    else send(res, 404, { 'Content-Type': TYPES['.html'], 'Content-Length': page.length }, page, headOnly);
  });
}

const server = http.createServer((req, res) => {
  const headOnly = req.method === 'HEAD';
  const done = (status) => { if (!QUIET) console.log(status + '  ' + req.method + ' ' + req.url); };

  if (req.method !== 'GET' && !headOnly) {
    send(res, 405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' }, 'This server only shows files.');
    return done(405);
  }
  let file = fileFor(req.url || '/');
  if (!file) { send(res, 403, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not allowed', headOnly); return done(403); }

  fs.stat(file, (err, stat) => {
    if (!err && stat.isDirectory()) {
      const pathname = (req.url || '/').split('?')[0];
      if (!pathname.endsWith('/')) {                          // /admin -> /admin/ so the links inside keep working
        const query = (req.url || '').indexOf('?') >= 0 ? req.url.slice(req.url.indexOf('?')) : '';
        send(res, 301, { Location: pathname + '/' + query }, null);
        return done(301);
      }
      file = path.join(file, 'index.html');
    }
    fs.stat(file, (err2, stat2) => {
      if (err2 || !stat2.isFile()) { notFound(res, headOnly); return done(404); }
      const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat2.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      if (headOnly) { res.end(); return done(200); }
      const stream = fs.createReadStream(file);
      stream.on('error', () => res.destroy());
      stream.pipe(res);
      done(200);
    });
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error('Port ' + PORT + ' is already in use (maybe the shop is already running in another window).');
    console.error('Try another one:  node tools/serve.mjs ' + (PORT + 1));
  } else {
    console.error('Could not start the server: ' + err.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  The shop is running. Open this address in your browser:');
  console.log('');
  console.log('      http://' + HOST + ':' + PORT + '/');
  console.log('');
  console.log('  Admin panel:  http://' + HOST + ':' + PORT + '/admin/');
  console.log('  Folder:       ' + ROOT);
  console.log('  To stop: press Ctrl+C, or close this window.');
  console.log('');
});
