/* Les essais rapides : le code est assemblé puis confié au testeur de Node. */
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
process.chdir(new URL('..', import.meta.url).pathname);
await build({
  entryPoints: ['test/jeu.test.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: 'build/essais/jeu.test.mjs',
  external: ['node:*'],
  logLevel: 'error',
});
process.exit(spawnSync(process.execPath, ['--test', 'build/essais/jeu.test.mjs'], { stdio: 'inherit' }).status ?? 1);
