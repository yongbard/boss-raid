"""찍은 프레임 모아 보기 (확인용): python src/tools/strip.py {폴더} {방향} {출력.png}"""
import sys
from pathlib import Path
from PIL import Image
src, d, dst = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
fs = [p for a in ('idle', 'walk', 'attack') for p in sorted((src / a).glob(f'{d}_*.png'), key=lambda p: int(p.stem.split('_')[1]))]
ims = [Image.open(p) for p in fs]; n = ims[0].width
s = Image.new('RGBA', (n * len(ims), n), (40, 74, 50, 255))
for i, im in enumerate(ims): s.alpha_composite(im, (n * i, 0))
s.save(dst); print(len(ims), 'frames')
