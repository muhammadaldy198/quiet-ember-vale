// Tiny static server so Embervale can be played locally: node serve.ts
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = join(dirname(fileURLToPath(import.meta.url)), 'game');
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
};
const server = createServer((req, res) => {
  const path = normalize(join(gameDir, decodeURIComponent((req.url || '/').split('?')[0])));
  const file = path === gameDir || (existsSync(path) && statSync(path).isDirectory())
    ? join(gameDir, 'index.html') : path;
  if (!file.startsWith(gameDir) || !existsSync(file)) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
server.listen(8080, () => console.log('Embervale at http://localhost:8080'));
