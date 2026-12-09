"""찍은 그림 → 게임용 시트 + json. 시험용(spike).

python src/tools/dirs.py {찍은 폴더} --height 96 --out src/public/art/archer
- render8.py 결과(dir0 ~ 7.png): 한 줄 8칸, json anims 비움
- rig_anim.py 결과({동작}/{방향}_{프레임}.png): 줄 = 동작 × 방향 8, 칸 = 프레임. json anims[동작] = { row: 첫 줄, frames }
모든 그림을 같은 영역(전부 합친 테두리)으로 잘라 발 위치가 같게 하고, 키가 height 가 되게 줄인다
"""
import argparse, json
from pathlib import Path

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('--height', type=int, default=96); ap.add_argument('--out', required=True)
a = ap.parse_args()
src = Path(a.src)
anims = [p.name for p in sorted(src.iterdir()) if p.is_dir()]
if anims:  # 동작별 프레임
    order = [n for n in ('idle', 'walk', 'attack') if n in anims] + [n for n in anims if n not in ('idle', 'walk', 'attack')]
    nf = {n: len(list((src / n).glob('0_*.png'))) for n in order}
    rows = [[Image.open(src / n / f'{d}_{i}.png').convert('RGBA') for i in range(nf[n])] for n in order for d in range(8)]
else:
    order, nf = [], {}
    rows = [[Image.open(src / f'dir{d}.png').convert('RGBA') for d in range(8)]]
boxes = [im.getbbox() for r in rows for im in r]
box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
k = a.height / (box[3] - box[1])
fw, fh = round((box[2] - box[0]) * k), a.height
cols = max(len(r) for r in rows)
sheet = Image.new('RGBA', (fw * cols, fh * len(rows)))
for y, r in enumerate(rows):
    for x, im in enumerate(r): sheet.paste(im.crop(box).resize((fw, fh), Image.LANCZOS), (fw * x, fh * y))
out = Path(a.out); out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(f'{out}.png')
meta = {'frameWidth': fw, 'frameHeight': fh, 'cols': cols, 'dirs': 8, 'anims': {n: {'row': i * 8, 'frames': nf[n]} for i, n in enumerate(order)}}
cam = src / 'camera.json'  # rig_anim.py 가 남김: 발 자리(바닥 중심)를 그림 기준점으로
if cam.exists():
    c = json.loads(cam.read_text())
    meta['originX'] = round((c['groundX'] - box[0]) * k / fw, 4); meta['originY'] = round((c['groundY'] - box[1]) * k / fh, 4)
Path(f'{out}.json').write_text(json.dumps(meta), encoding='utf-8')
print('프레임', fw, 'x', fh, '줄', len(rows), '칸', cols, '→', f'{out}.png')
