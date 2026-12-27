import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
// The built app on this computer only, for the interface tests.
const root = resolve('dist/app'), types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost'), path = resolve(root, `.${pathname === '/' ? '/index.html' : decodeURIComponent(pathname)}`);
  if (pathname.includes('$WEBAPIS')) { response.writeHead(204).end(); return; } if (!path.startsWith(root + sep)) { response.writeHead(403).end(); return; }
  try { const data = await readFile(path); response.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data); } catch { response.writeHead(404).end(); }
}).listen(4183, '127.0.0.1');
