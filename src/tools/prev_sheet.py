"""--preview 로 찍은 프레임을 한 장으로 (자세 확인용). 줄 = 동작 × 방향(2·0·6), 칸 = 프레임

python src/tools/prev_sheet.py {찍은 폴더} {나올 png}
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

src, S = Path(sys.argv[1]), 128
rows = [(a.name, d) for a in sorted(src.iterdir()) if a.is_dir() for d in (2, 0, 6) if (a / f'{d}_0.png').exists()]
n = max(len(list((src / a).glob('2_*.png'))) for a, _ in rows)
sheet = Image.new('RGB', (S * n + 60, S * len(rows)), (90, 110, 90)); dr = ImageDraw.Draw(sheet)
for r, (a, d) in enumerate(rows):
    dr.text((2, r * S + 4), f'{a}\n{d}', fill='white')
    for i in range(n):
        f = src / a / f'{d}_{i}.png'
        if f.exists(): im = Image.open(f).convert('RGBA').resize((S, S)); sheet.paste(im, (60 + i * S, r * S), im)
sheet.save(sys.argv[2])
