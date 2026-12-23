// Serves the game to this computer only: npm run serve, then open http://localhost:8080
//
//   node tools/serve.js [port] [folder]
//
// Python's built-in server can refuse some of the game's many small files on Windows.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.argv[2]) || 8080;
const root = resolve(process.argv[3] || fileURLToPath(new URL('..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
};

async function answer(req, res) {
  const send = (status, body, type = 'text/plain; charset=utf-8') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(join(root, path));
    if (!file.startsWith(root + sep)) return send(403, 'Outside the game folder');
    send(200, await readFile(file), TYPES[extname(file).toLowerCase()] || 'application/octet-stream');
  } catch { send(404, 'Not found'); }
}

// "localhost" can mean either of these addresses, and browsers differ in which they try.
let open = 0, failed = 0;
for (const host of ['127.0.0.1', '::1']) {
  createServer(answer)
    .on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use. Close the other program, or try: node tools/serve.js ${port + 1}`);
        process.exit(1);
      }
      if (++failed === 2) { console.error(`Could not start: ${err.message}`); process.exit(1); }
    })
    .listen(port, host, () => { if (!open++) console.log(`Tinies: http://localhost:${port}  (Ctrl+C to stop)`); });
}
