/* Petit serveur pour essayer le jeu en local : node tools/serve.mjs [dossier] [port]. */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
};
export function serve(dir = 'dist/pwa', port = 4173) {
  const s = createServer((q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url ?? '/', 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    let f = join(dir, p);
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) {
      r.writeHead(404).end('404');
      return;
    }
    r.writeHead(200, {
      'content-type': TYPES[extname(f)] ?? 'application/octet-stream',
      'content-length': statSync(f).size,
      'cache-control': 'no-cache',
    });
    createReadStream(f).pipe(r);
  });
  return new Promise((ok) => s.listen(port, () => ok(s)));
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const s = await serve(process.argv[2], Number(process.argv[3] ?? 4173));
  console.log(`http://localhost:${s.address().port}`);
}
