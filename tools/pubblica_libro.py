"""Copia studio-libro/ in sito/libro/ come app installabile che funziona senza internet.
Dopo ogni modifica a studio-libro: python tools/pubblica_libro.py, poi commit e push."""
import hashlib, json, pathlib
from PIL import Image, ImageDraw, ImageFont

BASE = pathlib.Path(__file__).resolve().parent.parent
DA, A = BASE / 'studio-libro', BASE / 'sito' / 'libro'
A.mkdir(parents=True, exist_ok=True)

def testo(p): return p.read_text(encoding='utf8').replace('\r\n', '\n')
def scrivi(nome, t): (A / nome).write_bytes(t.encode('utf8'))
def cambia(t, a, b):
    assert t.count(a) == 1, a
    return t.replace(a, b)

html = testo(DA / 'index.html')
html = cambia(html, '<link rel="stylesheet" href="stile.css">', '''<link rel="stylesheet" href="stile.css">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icona-192.png">
<link rel="apple-touch-icon" href="icona-192.png">
<meta name="apple-mobile-web-app-title" content="Studio Python">
<meta name="theme-color" content="#0a0d1a">''')
html = cambia(html, 'Python: carico…</span>', 'Python: carico…</span>\n  <span id="offline" class="stato" role="status"></span>')
html = cambia(html, ' Uso privato.', ' <a href="LICENZA.txt">Licenza del codice</a>.')
html = cambia(html, '<script src="app.js"></script>', '<script src="app.js"></script>\n<script src="offline.js"></script>')
scrivi('index.html', html)
for n in ['stile.css', 'python.js', 'viz.js', 'lezioni-1.js', 'lezioni-2.js', 'lezioni-3.js', 'app.js']:
    scrivi(n, testo(DA / n))
for n in ['offline.js', 'manifest.webmanifest', 'LICENZA.txt']:
    scrivi(n, testo(DA / 'offline' / n))

for lato in (192, 512):
    f = A / f'icona-{lato}.png'
    if f.exists(): continue
    im = Image.new('RGB', (lato, lato), '#6ff3e1')
    d = ImageDraw.Draw(im)
    d.text((lato / 2, lato / 2), '>_', fill='#0a0d1a', anchor='mm', font=ImageFont.truetype('consolab.ttf', int(lato * .5)))
    im.save(f, optimize=True)

file = sorted(p.name for p in A.iterdir() if p.name not in ('sw.js', 'index.html'))
h = hashlib.sha256()
for n in ['index.html'] + file: h.update((A / n).read_bytes())
sw = testo(DA / 'offline' / 'sw.js')
h.update(sw.encode())
sw = cambia(sw, '__VERSIONE__', h.hexdigest()[:10])
scrivi('sw.js', cambia(sw, '__FILE__', json.dumps(['./', 'index.html'] + file)))
print('sito/libro pronto, versione', h.hexdigest()[:10])
