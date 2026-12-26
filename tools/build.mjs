/* Construit le jeu : dist/pwa (site installable, publié sur GitHub Pages) et dist/ios (copie embarquée dans le projet Xcode).
   Usage : node tools/build.mjs [--dev]. Avec --dev, le code reste lisible et les cartes de source sont jointes. */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

process.chdir(new URL('..', import.meta.url).pathname);
const V = JSON.parse(readFileSync('package.json', 'utf8')).version,
  dev = process.argv.includes('--dev');
const COPIED = ['fonts', 'icons', 'licenses', 'jeu'],
  LIBS = ['three'];
const list = (d, b = '') =>
  readdirSync(d)
    .flatMap((f) => (statSync(join(d, f)).isDirectory() ? list(join(d, f), b + f + '/') : [b + f]))
    .sort();
const SITE = 'https://mobennaceur.github.io/MindTravel/'; // l'aperçu d'un lien partagé demande des adresses complètes
const DESC = "L'Oubli a tout changé en pierre grise. Cours, frappe et rends ses couleurs à Carthage et à Pompéi.";

/** `v` suit le contenu du programme : une page neuve ne peut pas reprendre un vieux programme gardé dix minutes par le navigateur. */
const html = (kind, v = '') => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self'">
<title>Mind Travel</title>
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#1c7ad8">
<meta name="color-scheme" content="light">
${
  kind === 'pwa'
    ? `<link rel="manifest" href="manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Mind Travel">
<link rel="apple-touch-icon" sizes="180x180" href="icons/icon-180.png">
<link rel="icon" href="icons/icon-192.png">
<meta property="og:title" content="Mind Travel">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}icons/apercu.jpg">
<meta name="twitter:card" content="summary_large_image">
`
    : ''
}<link rel="preload" href="fonts/caprasimo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="jeu/modeles.bin" as="fetch" crossorigin>
<link rel="stylesheet" href="app.css${v}">
</head>
<body>
<canvas id="jeu" aria-label="Mind Travel" tabindex="-1"></canvas>
<div id="ui"></div>
<div id="attente" aria-hidden="true"><img src="jeu/logo.webp" alt="" width="720" height="370"><i></i></div>
<div id="panne" role="alert" hidden><p>Le jeu n'a pas pu démarrer. Relance-le. Si cela recommence, mets ton appareil à jour.<br><span lang="en">The game could not start. Try again. If it keeps happening, update your device.</span></p><small></small><button class="bouton">Relancer / Restart</button></div>
<noscript>Mind Travel a besoin de JavaScript. Mind Travel needs JavaScript.</noscript>
<script src="secours.js${v}"></script>
<script type="module" src="app.js${v}"></script>
</body>
</html>
`;

for (const kind of ['pwa', 'ios']) {
  const out = 'dist/' + kind;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  await build({
    entryPoints: { app: 'src/main.ts' },
    outdir: out,
    bundle: true,
    format: 'esm',
    minify: !dev,
    sourcemap: dev ? 'inline' : false,
    target: ['safari16.4', 'chrome110'],
    charset: 'utf8',
    legalComments: 'none',
    define: {
      'process.env.NODE_ENV': dev ? '"development"' : '"production"',
      __VERSION__: JSON.stringify(V),
      __KIND__: JSON.stringify(kind),
    },
    logLevel: 'warning',
  });
  await build({
    entryPoints: { app: 'src/ui/style.css' },
    outdir: out,
    bundle: true,
    minify: !dev,
    external: ['*.woff2', '*.webp'],
    target: ['safari16.4', 'chrome110'],
    charset: 'utf8',
    logLevel: 'warning',
  });
  for (const d of COPIED) if (existsSync('static/' + d)) cpSync('static/' + d, `${out}/${d}`, { recursive: true });
  const paquets = LIBS.map((n) => {
    const d = `node_modules/${n}/`,
      f = readdirSync(d).find((x) => /^licen[sc]e/i.test(x)),
      p = JSON.parse(readFileSync(d + 'package.json', 'utf8'));
    return `== ${n} ${p.version}\n\n${f ? readFileSync(d + f, 'utf8') : p.license}\n`;
  });
  // un seul fichier, lu par la page « Crédits et licences »
  const textes = readdirSync('static/licenses').map(
    (f) => `== ${f.replace('.txt', '')}\n\n${readFileSync('static/licenses/' + f, 'utf8')}\n`,
  );
  writeFileSync(`${out}/licenses/tout.txt`, [...textes, ...paquets].join('\n'));
  cpSync('src/pwa/secours.js', `${out}/secours.js`);
  const code = createHash('sha256');
  for (const f of ['app.js', 'app.css', 'secours.js']) code.update(readFileSync(`${out}/${f}`));
  const v = kind === 'pwa' ? '?v=' + code.digest('hex').slice(0, 8) : '';
  writeFileSync(`${out}/index.html`, html(kind, v));
  if (kind !== 'pwa') continue;
  writeFileSync(
    `${out}/manifest.webmanifest`,
    JSON.stringify(
      {
        id: './',
        name: 'Mind Travel',
        short_name: 'Mind Travel',
        description: DESC,
        lang: 'fr',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'portrait',
        background_color: '#1c5fb8',
        theme_color: '#1c5fb8',
        categories: ['games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      null,
      1,
    ),
  );
  const files = list(out).filter((f) => !/^licenses\/(?!tout)/.test(f)),
    h = createHash('sha256');
  for (const f of files) h.update(f).update(readFileSync(join(out, f)));
  writeFileSync(
    `${out}/sw.js`,
    readFileSync('src/pwa/sw.js', 'utf8')
      .replace('__KEY__', `mind-travel-${V}-${h.digest('hex').slice(0, 10)}`)
      .replace('__V__', v)
      .replace('__FILES__', JSON.stringify(['./', ...files.filter((f) => f !== 'index.html')])),
  );
}
const kb = (f) => Math.round(statSync(f).size / 1024),
  all = list('dist/pwa'),
  js = all.filter((f) => f.endsWith('.js')).reduce((s, f) => s + kb('dist/pwa/' + f), 0),
  tot = all.reduce((s, f) => s + statSync('dist/pwa/' + f).size, 0) / 1024;
console.log(`Mind Travel ${V} : ${all.length} fichiers, code ${js} Ko, total ${Math.round(tot)} Ko`);
