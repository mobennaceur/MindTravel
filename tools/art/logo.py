"""Le logo : des lettres d'émail posées tesselle par tesselle. Écrit static/jeu/logo.webp et rend l'image pour l'icône et l'aperçu."""
import base64, io, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright
RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
JS = r"""
async (police) => {
  const f = new FontFace('Titre', `url(data:font/woff2;base64,${police})`); await f.load(); document.fonts.add(f);
  const W = 1440, H = 740, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const alea = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const mele = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), hexa = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lettres = [];
  const ligne = (mot, taille, y, arc, tons) => {
    g.font = `${taille}px Titre`;
    const l = [...mot].map((x) => g.measureText(x).width * 0.985), T = l.reduce((a, b) => a + b, 0);
    let x = -T / 2;
    [...mot].forEach((q, i) => {
      const m = x + l[i] / 2, u = m / (T / 2);
      lettres.push({ q, taille, x: W / 2 + m, y: y + arc * u * u, r: u * arc * 0.0021, tons });
      x += l[i];
    });
  };
  ligne('MIND', 272, 282, 24, ['#8ffbe6', '#17c3b2', '#0a7f8c']);
  ligne('TRAVEL', 300, 588, 30, ['#fff08a', '#ffb01c', '#f0560c']);
  const trace = (f) => { for (const l of lettres) { g.save(); g.translate(l.x, l.y); g.rotate(l.r); g.font = `${l.taille}px Titre`; g.textAlign = 'center'; f(l); g.restore(); } };
  g.lineJoin = 'round';
  // l'épaisseur
  g.strokeStyle = g.fillStyle = '#24103d';
  for (let k = 26; k >= 0; k -= 2) { g.save(); g.translate(0, k); g.lineWidth = 62; trace((l) => g.strokeText(l.q, 0, 0)); g.restore(); }
  g.strokeStyle = '#fff3dc'; g.lineWidth = 40; trace((l) => g.strokeText(l.q, 0, 0));
  g.strokeStyle = '#24103d'; g.lineWidth = 22; trace((l) => g.strokeText(l.q, 0, 0));
  for (const l of lettres) {
    // la tranche de la lettre, puis ses tesselles
    const o = document.createElement('canvas'); o.width = W; o.height = H; const k = o.getContext('2d');
    k.translate(l.x, l.y); k.rotate(l.r); k.font = `${l.taille}px Titre`; k.textAlign = 'center';
    const T = 21, [a, b, d] = l.tons.map(hexa), R = l.taille;
    k.fillStyle = '#5a2450'; k.fillText(l.q, 0, 0);
    k.globalCompositeOperation = 'source-atop';
    for (let j = -Math.ceil(R / T); j < 6; j++) for (let i = -10; i < 11; i++) {
      const v = Math.min(1, Math.max(0, (j * T + R * 0.76) / (R * 0.8))), n = alea(i + l.x, j), q = v < 0.5 ? mele(a, b, v * 2) : mele(b, d, v * 2 - 1), e = 0.93 + n * 0.15;
      k.fillStyle = `rgb(${q.map((x) => Math.min(255, x * e)).join(',')})`;
      const jx = (alea(i, j + 9) - 0.5) * 2.4, jy = (alea(i + 5, j) - 0.5) * 2.4;
      k.beginPath(); k.roundRect(i * T + 1 + jx, j * T + 1 + jy, T - 2, T - 2, 3.5); k.fill();
      k.fillStyle = 'rgba(255,255,255,.3)'; k.fillRect(i * T + 3 + jx, j * T + 2 + jy, T - 6, 3);
      k.fillStyle = 'rgba(60,10,50,.13)'; k.fillRect(i * T + 3 + jx, j * T + T - 5 + jy, T - 6, 3);
    }
    // un reflet qui traverse
    k.fillStyle = 'rgba(255,255,255,.2)'; k.beginPath(); k.moveTo(-R, -R * 0.44); k.quadraticCurveTo(0, -R * 0.60, R, -R * 0.44); k.lineTo(R, -R); k.lineTo(-R, -R); k.fill();
    g.drawImage(o, 0, 0);
    g.save(); g.translate(l.x, l.y); g.rotate(l.r); g.font = `${l.taille}px Titre`; g.textAlign = 'center'; g.strokeStyle = '#24103d'; g.lineWidth = 7; g.strokeText(l.q, 0, 0); g.restore();
  }
  // des tesselles qui s'envolent
  for (const [x, y, s, r, h] of [[262, 132, 46, 0.4, '#ff8a1c'], [196, 210, 30, -0.3, '#ffd23f'], [1168, 122, 50, -0.5, '#e8423a'], [1252, 214, 32, 0.5, '#2f6fe8'], [1128, 60, 26, 0.2, '#ffd23f'], [318, 56, 26, -0.6, '#2f6fe8']]) {
    g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = '#24103d'; g.beginPath(); g.roundRect(-s / 2 - 8, -s / 2 - 8, s + 16, s + 24, 12); g.fill();
    g.fillStyle = h; g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-s / 2 + 5, -s / 2 + 5, s - 10, 5); g.restore();
  }
  return c.toDataURL('image/png');
}
"""


def logo():
    p = base64.b64encode(open(os.path.join(RACINE, 'static/fonts/caprasimo.woff2'), 'rb').read()).decode()
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        q = b.new_page()
        u = q.evaluate(JS, p)
        b.close()
    return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA')


if __name__ == '__main__':
    i = logo()
    i.resize((1080, 555), Image.LANCZOS).save(os.path.join(RACINE, 'static/jeu/logo.webp'), quality=90, method=6)
    i.save('/tmp/logo.png')
    print(os.path.getsize(os.path.join(RACINE, 'static/jeu/logo.webp')) // 1024, 'Ko')
