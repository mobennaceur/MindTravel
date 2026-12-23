/* Lit la console de l'iPhone simulé et en fait un compte rendu. node test/ios/rapport.mjs console.log sortie.json */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
const log = readFileSync(process.argv[2], 'utf8'),
  R = [];
let end = false;
const seen = new Set();
for (const l of log.split('\n')) {
  const m = /MT::(mesure|fin)::(.*?)\s*$/.exec(l.replace(/\r/g, ''));
  if (!m) continue;
  if (m[1] === 'fin') {
    end = true;
    continue;
  }
  if (seen.has(m[2])) continue;
  seen.add(m[2]);
  try {
    R.push(JSON.parse(m[2]));
  } catch {
    R.push({ what: 'ligne illisible', ok: false, value: m[2].slice(0, 200) });
  }
}
if (!end) R.push({ what: "le parcours va jusqu'au bout", ok: false });
writeFileSync(process.argv[3], JSON.stringify(R, null, 1));
const bad = R.filter((r) => !r.ok).length,
  text = R.map(
    (r) =>
      (r.ok ? 'ok     ' : 'ÉCHEC  ') +
      r.what +
      (r.value == null ? '' : ' : ' + (typeof r.value === 'string' ? r.value : JSON.stringify(r.value))),
  ).join('\n');
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```\n' + text + '\n```\n');
if (process.env.GITHUB_ACTIONS)
  console.log(
    `::${bad ? 'error' : 'notice'} title=iPhone simulé::` +
      text.replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A'),
  );
process.exit(bad ? 1 : 0);
