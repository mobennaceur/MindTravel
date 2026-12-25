"""Sert le jeu comme le fait GitHub Pages (dix minutes de cache). Une visite de /bascule remplace la première version par la seconde,
une visite de /coupe rend le jeu injoignable.
Usage : serveur.py port dossier [dossier suivant]"""

import http.server, os, sys, urllib.parse

port, versions = int(sys.argv[1]), sys.argv[2:]
TYPES = {'.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp'}


class Page(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}
    rang, coupe = 0, False

    def translate_path(self, path):
        p = path.split('?')[0].split('#')[0]
        return os.path.join(os.path.abspath(versions[Page.rang]), p.removeprefix('/MindTravel/').lstrip('/'))

    def send_head(self):
        if self.path.startswith('/bascule'):
            Page.rang = min(Page.rang + 1, len(versions) - 1)
            self.log_message('version %d', Page.rang + 1)
        elif self.path.startswith('/trace'):
            self.log_message('TRACE %s', urllib.parse.unquote(self.path.split('?', 1)[-1]))
        elif self.path.startswith('/coupe'):
            Page.coupe = True
        elif self.path.startswith('/MindTravel/'):
            if Page.coupe:
                self.send_error(503)
                return None
            del self.headers['If-Modified-Since']
            return super().send_head()
        self.send_response(200)
        self.send_header('Content-Type', 'text/plain')
        self.send_header('Content-Length', '2')
        self.end_headers()
        self.wfile.write(b'ok')

    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600')
        super().end_headers()


http.server.ThreadingHTTPServer(('', port), Page).serve_forever()
