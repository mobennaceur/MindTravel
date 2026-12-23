// Construit le banc d'essai dans build/lab. Usage : node tools/lab.mjs
import { build } from 'esbuild';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
mkdirSync('build/lab', { recursive: true });
await build({
  entryPoints: ['src/dev/lab.ts'],
  bundle: true,
  format: 'esm',
  outfile: 'build/lab/lab.js',
  charset: 'utf8',
  sourcemap: 'inline',
  jsx: 'automatic',
  jsxImportSource: 'preact',
  logLevel: 'error',
  loader: { '.json': 'json' },
});
cpSync('static', 'build/lab', { recursive: true });
writeFileSync(
  'build/lab/index.html',
  '<!DOCTYPE html><meta charset="utf-8"><body><script type="module" src="lab.js"></script>',
);
console.log('lab ok');
