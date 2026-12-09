"""찍은 프레임을 방향별 줄로 모아 크게 보기 (확인용): python src/tools/check.py {폴더} {출력.png} [방향들, 기본 2,0,6]"""
import sys
from pathlib import Path
from PIL import Image
src, dst = Path(sys.argv[1]), sys.argv[2]
dirs = [int(v) for v in (sys.argv[3] if len(sys.argv) > 3 else '2,0,6').split(',')]
pick = [('idle', 0), ('walk', 0), ('walk', 3), ('walk', 6), ('walk', 9), ('attack', 1), ('attack', 3), ('attack', 5)]
n = Image.open(src / 'idle' / f'{dirs[0]}_0.png').width
c = (int(n * 0.2), int(n * 0.02), int(n * 0.8), int(n * 0.98)); cw, ch = c[2] - c[0], c[3] - c[1]
s = Image.new('RGBA', (cw * len(pick), ch * len(dirs)), (40, 74, 50, 255))
for r, d in enumerate(dirs):
    for k, (a, i) in enumerate(pick):
        p = src / a / f'{d}_{i}.png'
        if p.exists(): s.alpha_composite(Image.open(p).crop(c), (cw * k, ch * r))
s.convert('RGB').resize((s.width // 2, s.height // 2), Image.LANCZOS).save(dst)
