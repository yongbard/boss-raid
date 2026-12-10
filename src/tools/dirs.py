"""찍은 그림(blend/*.py 결과) → 게임용 시트(동작마다 한 장) + json.

python src/tools/dirs.py {찍은 폴더} (--height 112 | --r 70) --out src/public/art/archer
- 입력: {동작}/{방향}_{프레임}.png, camera.json
- 나옴: {out}_{동작}.webp (줄 = 방향 0 ~ 7, 칸 = 프레임), {out}.json { frameWidth, frameHeight, dirs, anims: { 동작: { frames } }, originX, originY }
- 모든 그림을 같은 영역(전부 합친 테두리)으로 잘라 발 위치가 같게 한다. 줄이는 배율은 --height(대기 동작의 키) 또는 --r(몸 반지름이 게임 r 픽셀)
"""
import argparse, json
from pathlib import Path

from PIL import Image

MAX_TEX = 4096  # 폰 그래픽이 받는 텍스처 한 변의 최대

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('--out', required=True)
size = ap.add_mutually_exclusive_group(required=True)
size.add_argument('--height', type=int); size.add_argument('--r', type=float)
a = ap.parse_args()
src = Path(a.src)
names = [p.name for p in sorted(src.iterdir()) if p.is_dir()]
order = [n for n in ('idle', 'walk', 'attack') if n in names] + [n for n in names if n not in ('idle', 'walk', 'attack')]
nf = {n: len(list((src / n).glob('0_*.png'))) for n in order}
frames = {n: [[Image.open(src / n / f'{d}_{i}.png').convert('RGBA') for i in range(nf[n])] for d in range(8)] for n in order}
boxes = [im.getbbox() for n in order for r in frames[n] for im in r]
box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
cam = json.loads((src / 'camera.json').read_text())
idle = [im.getbbox() for r in frames[order[0]] for im in r]  # 키는 대기 동작으로 (칼을 들거나 쓰러지는 동작이 테두리를 키워도 크기가 같게)
k = a.r / (cam['radius'] * cam['ppu']) if a.r else a.height / (max(b[3] for b in idle) - min(b[1] for b in idle))
fw, fh = round((box[2] - box[0]) * k), round((box[3] - box[1]) * k)
out = Path(a.out); out.parent.mkdir(parents=True, exist_ok=True)
for n in order:
    sheet = Image.new('RGBA', (fw * nf[n], fh * 8))
    assert max(sheet.size) <= MAX_TEX, f'{n} 시트 {sheet.size} 가 {MAX_TEX} 를 넘음'
    for d, r in enumerate(frames[n]):
        for i, im in enumerate(r): sheet.paste(im.crop(box).resize((fw, fh), Image.LANCZOS), (fw * i, fh * d))
    sheet.save(f'{out}_{n}.webp', quality=85, method=6)  # png 의 1/4 크기, 눈으로 차이 없음 (폰에서 처음 불러오기)
meta = {'frameWidth': fw, 'frameHeight': fh, 'dirs': 8, 'anims': {n: {'frames': nf[n]} for n in order},
        # 발 자리(바닥 중심)를 그림 기준점으로
        'originX': round((cam['groundX'] - box[0]) / (box[2] - box[0]), 4), 'originY': round((cam['groundY'] - box[1]) / (box[3] - box[1]), 4)}
Path(f'{out}.json').write_text(json.dumps(meta), encoding='utf-8')
print('프레임', fw, 'x', fh, '동작', {n: nf[n] for n in order}, '→', f'{out}_*.webp')
