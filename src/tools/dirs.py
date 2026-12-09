"""render8.py 가 찍은 dir0 ~ 7.png → 게임용 시트 한 줄 + json. 시험용(spike).

python src/tools/dirs.py {찍은 폴더} --height 96 --out src/public/art/archer
8장을 같은 영역(모두 합친 테두리)으로 잘라 발 위치가 같게 하고, 키가 height 가 되게 줄인다
"""
import argparse, json
from pathlib import Path

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('--height', type=int, default=96); ap.add_argument('--out', required=True)
a = ap.parse_args()
ims = [Image.open(Path(a.src) / f'dir{d}.png').convert('RGBA') for d in range(8)]
boxes = [im.getbbox() for im in ims]
box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
k = a.height / (box[3] - box[1])
fw, fh = round((box[2] - box[0]) * k), a.height
sheet = Image.new('RGBA', (fw * 8, fh))
for d, im in enumerate(ims):
    sheet.paste(im.crop(box).resize((fw, fh), Image.LANCZOS), (fw * d, 0))
out = Path(a.out); out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(f'{out}.png')
Path(f'{out}.json').write_text(json.dumps({'frameWidth': fw, 'frameHeight': fh, 'cols': 8, 'dirs': 8, 'anims': {}}), encoding='utf-8')
print('프레임', fw, 'x', fh, '→', f'{out}.png')
