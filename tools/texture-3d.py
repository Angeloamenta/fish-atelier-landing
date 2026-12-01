"""Impacchetta le texture della busta 3D in assets/js/texture-3d.js come data URI.

Perché: aprendo index.html con doppio clic (file://) il browser non lascia caricare
immagini in WebGL da file; i data URI invece sì. Si rigenera dopo aver cambiato
le immagini in assets/img/hero/3d/ (python3 tools/texture-3d.py).
"""
import base64, glob, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
textures = {}
for path in sorted(glob.glob(os.path.join(ROOT, 'assets/img/hero/3d/*.webp'))):
    name = os.path.splitext(os.path.basename(path))[0]
    textures[name] = 'data:image/webp;base64,' + base64.b64encode(open(path, 'rb').read()).decode()
out = os.path.join(ROOT, 'assets/js/texture-3d.js')
with open(out, 'w') as f:
    f.write('/* generato da tools/texture-3d.py: texture delle buste 3D della hero */\n')
    f.write('window.FA_TEXTURE_3D = ' + json.dumps(textures, separators=(',', ':')) + ';\n')
print(out, round(os.path.getsize(out) / 1024), 'KB', len(textures), 'texture')
