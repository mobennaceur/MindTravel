"""De tout petits jeux de rôle : une ancienne page, une nouvelle, et plusieurs façons de passer de l'une à l'autre dans le vrai Safari.
Chaque lettre est une façon de faire, à sa propre adresse. Les pages et les gardiens racontent ce qu'ils font sur /trace."""

import http.server, sys, time, urllib.parse

T0 = time.time()
etat = {}
FACONS = {
    'a': 'saute, réclame, renvoie toutes les pages (version 4.0.5)',
    'b': 'saute, réclame, insiste quatre fois (essai)',
    'c': 'saute, réclame, puis renvoie une fois la page visible, une seconde après',
    'd': 'attend ; le bouton de la page demande la suite',
    'e': 'attend cinq secondes, saute sans réclamer ni renvoyer',
    'f': 'comme a, avec un vieil onglet caché',
    'g': 'comme c, avec un vieil onglet caché',
    'h': 'comme d, avec un vieil onglet caché',
    'i': 'saute, réclame, ne renvoie rien',
}
LOURD = ['d%d.bin' % i for i in range(12)]


def page(v, quoi):
    return """<!doctype html><html lang=fr><head><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1">
<title>%s %s</title></head><body style="font:28px system-ui;padding:60px 20px;background:%s"><p id=t>...</p><script src=app.js></script></body></html>""" % (
        quoi, v, '#fdd' if quoi == 'ancien' else '#dfd')


def app(v, quoi):
    return """const V = '%s', QUOI = '%s', id = Math.random().toString(36).slice(2, 6);
const dit = (m) => fetch('/trace?' + encodeURIComponent(V + ' page ' + QUOI + ' ' + id + location.search + ' ' + m)).catch(() => {});
let n = 0, reload = false;
dit('commence, gardien ' + (navigator.serviceWorker.controller?.state ?? 'aucun'));
Promise.all([...Array(12)].map((_, i) => fetch('d' + i + '.bin').then((r) => r.arrayBuffer()))).then((l) => dit('fichiers lus ' + l.length + ' ' + new Uint8Array(l[0])[0]));
setInterval(() => { document.getElementById('t').textContent = QUOI + ' ' + V + ' ' + ++n; if (n %% 5 === 0) dit('vit ' + n + ' ' + document.visibilityState); }, 1000);
navigator.serviceWorker.addEventListener('controllerchange', () => { dit('change de gardien, recharge ' + reload); if (reload) location.reload(); });
navigator.serviceWorker.register('sw.js').then((r) => {
  const watch = (w) => {
    if (!w) return;
    const ok = () => {
      dit('nouveau gardien ' + w.state + ', en attente ' + !!r.waiting);
      if (w.state === 'installed' && navigator.serviceWorker.controller && r.waiting && 'dh'.includes(V))
        setTimeout(() => { dit('bouton touché, en attente ' + !!r.waiting); reload = true; r.waiting?.postMessage('go'); }, 3000);
    };
    w.addEventListener('statechange', ok);
    ok();
  };
  watch(r.installing ?? r.waiting);
  r.addEventListener('updatefound', () => watch(r.installing));
  // première visite : une fois la copie faite, le site passe à la nouvelle version, et la même page est redemandée
  if (QUOI === 'ancien' && location.search === '?1')
    (async () => {
      while (!navigator.serviceWorker.controller) await new Promise((f) => setTimeout(f, 300));
      await new Promise((f) => setTimeout(f, 2500));
      await fetch('/bascule?' + V);
      location.replace('./?2');
    })();
}, (e) => dit('gardien refusé ' + e));
""" % (v, quoi)


def gardien(v, quoi):
    ancien = quoi == 'ancien'
    return """const V = '%s', KEY = 'relais-%s-%s', FILES = %s;
const dit = (m) => %s ? 0 : fetch('/trace?' + encodeURIComponent(V + ' gardien %s ' + m)).catch(() => {});
self.addEventListener('install', (e) => e.waitUntil(caches.open(KEY).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => dit('copie faite')).then(() => {
  if (%s) return;
  if ('abcfgi'.includes(V)) return self.skipWaiting();
  if (V === 'e') setTimeout(() => { dit('saute'); self.skipWaiting(); }, 5000);
})));
const pages = () => self.clients.matchAll({ type: 'window' });
const va = (c) => { dit('renvoie ' + c.id.slice(0, 4) + ' ' + c.visibilityState); return c.navigate(c.url).then((r) => dit('renvoyée ' + (r ? r.id.slice(0, 4) : r)), (x) => dit('refus ' + x)); };
const attend = (ms) => new Promise((f) => setTimeout(f, ms));
const remplace = async () => {
  if ('af'.includes(V)) for (const c of await pages()) va(c);
  if (V === 'b') { const l = (await pages()).map((c) => c.id); for (const ms of [0, 1500, 3500, 7000]) { await attend(ms); for (const c of await pages()) if (l.includes(c.id)) va(c); } }
  if ('cg'.includes(V)) { await attend(1000); for (const c of await pages()) if (c.visibilityState === 'visible') va(c); }
};
self.addEventListener('activate', (e) => { dit('prend le relais'); e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('relais-' + V) && x !== KEY).map((x) => caches.delete(x)))).then(() => (%s || V !== 'e') && self.clients.claim()).then(() => { if (!%s) void remplace(); })); });
self.addEventListener('message', (e) => { if (e.data === 'go') { dit('reçoit go'); self.skipWaiting(); } });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { if (!%s) dit('sert la page ' + u.search); e.respondWith(caches.match('./', { ignoreSearch: true }).then((h) => h || fetch(e.request))); return; }
  if (u.pathname === '/trace' || u.pathname === '/bascule') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((h) => h || fetch(e.request)));
});
if (!%s) setInterval(() => dit('vit'), 4000);
""" % (v, v, quoi, ['./', 'app.js'] + LOURD, str(ancien).lower(), quoi, *[str(ancien).lower()] * 5)


class Page(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def note(self, m):
        print('%7.1f %s' % (time.time() - T0, m), flush=True)

    def rend(self, corps, type_='text/plain', age=600):
        corps = corps.encode() if isinstance(corps, str) else corps
        self.send_response(200)
        self.send_header('Content-Type', type_ + ('; charset=utf-8' if type_.startswith('text') else ''))
        self.send_header('Content-Length', str(len(corps)))
        self.send_header('Cache-Control', 'max-age=%d' % age if age else 'no-store')
        self.end_headers()
        try:
            self.wfile.write(corps)
        except BrokenPipeError:
            pass

    def do_GET(self):
        p, _, q = self.path.partition('?')
        if p == '/trace':
            self.note(urllib.parse.unquote(q))
            return self.rend('ok', age=0)
        if p == '/bascule':
            etat[q] = 'nouveau'
            self.note('%s SITE nouvelle version en ligne' % q)
            return self.rend('ok', age=0)
        l = p.strip('/').split('/')
        v = l[0]
        if v not in FACONS:
            return self.rend('rien')
        quoi, f = etat.get(v, 'ancien'), l[1] if len(l) > 1 else ''
        if not f:
            self.note('%s RESEAU sert la page %s ?%s' % (v, quoi, q))
            return self.rend(page(v, quoi), 'text/html')
        if f == 'app.js':
            return self.rend(app(v, quoi), 'text/javascript')
        if f == 'sw.js':
            return self.rend(gardien(v, quoi), 'text/javascript')
        return self.rend(bytes([1 if quoi == 'ancien' else 2]) * 120000, 'application/octet-stream')


if __name__ == '__main__':
    http.server.ThreadingHTTPServer(('', int(sys.argv[1])), Page).serve_forever()
