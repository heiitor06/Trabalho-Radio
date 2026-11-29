"""Junta os quadros gravados por gravar-videos.mjs em WebP animados (precisa do Pillow).
Uso: python scripts/montar-animacoes.py <pasta com as subpastas *-quadros>"""
import json
import sys
from pathlib import Path

from PIL import Image

base = Path(sys.argv[1])
for folder in sorted(base.glob('*-quadros')):
    files = sorted(folder.glob('*.jpg'))
    times = json.loads((folder / 'tempos.json').read_text())
    frames = [Image.open(f).convert('RGB').resize((1100, 618), Image.LANCZOS) for f in files]
    out = base / (folder.name.removesuffix('-quadros') + '.webp')
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=[max(40, int(t)) for t in times], loop=0, quality=72, method=4)
    print(out.name, len(frames), 'quadros', round(sum(times) / 1000, 1), 's', round(out.stat().st_size / 1e6, 1), 'MB')
