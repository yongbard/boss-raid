"""탄 그림(2D 원화 한 장) → 배경을 투명하게 하고 잘라 줄인 게임용 그림(webp). 게임이 날아가는 쪽으로 돌린다 (원화는 오른쪽을 향함)

python src/tools/shot2d.py {원화} {나올 webp} --width 64 [--crop x0,y0,x1,y1] [--glow]
- 기본: 배경(왼쪽 위 점 색)과 다른 만큼 불투명
- --glow: 검은 배경의 빛 그림. 밝기를 불투명도로 쓰고 색은 그만큼 나눠 되살림 (어느 바닥에서도 빛처럼)
- --crop: 원화에서 쓸 영역 (Gemini 반짝이 표시 같은 것을 빼려고)
"""
import argparse

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--width', type=int, required=True)
ap.add_argument('--crop'); ap.add_argument('--glow', action='store_true')
a = ap.parse_args()
im = Image.open(a.src).convert('RGB')
if a.crop: im = im.crop(tuple(int(v) for v in a.crop.split(',')))
c = np.asarray(im).astype(np.float32) / 255
if a.glow:
    al = c.max(-1)
    rgb = c / np.maximum(al, 1e-3)[..., None]
else:
    al = np.clip(np.abs(c - c[2, 2]).max(-1) / 0.25, 0, 1)
    rgb = c
al = np.where(al < 0.1, 0, al)  # 배경의 흐린 얼룩은 버림
out = Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).astype(np.uint8), 'RGBA')
out = out.crop(out.getbbox())
out = out.resize((a.width, max(1, round(out.height * a.width / out.width))), Image.LANCZOS)
assert out.getbbox(), '빈 그림'
out.save(a.out)
print(a.out, out.size)
