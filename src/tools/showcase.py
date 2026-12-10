"""게임 시트(src/public/art/{이름}.png·json)로 게임과 같은 규칙(방향·동작·그림자·발 기준점)의 보기용 GIF. 시험용(spike).

python src/tools/showcase.py src/public/art/archer data/art/archer/showcase.gif [--scale 2] [--r 70]
--r: 보스처럼 기준점(발 자리)을 판정 원 가운데에 두고 판정 원(반지름 r)을 그린다. 없으면 사람처럼 판정 원 아래쪽에 발
원을 따라 한 바퀴 걸으며(8방향이 차례로) → 멈춰 숨쉬기 → 위쪽 보스를 향해 세 번 쏘기
"""
import json, math, sys
from pathlib import Path

from PIL import Image, ImageDraw

src, dst = Path(sys.argv[1]), sys.argv[2]
scale = float(sys.argv[sys.argv.index('--scale') + 1]) if '--scale' in sys.argv else 2
hit = float(sys.argv[sys.argv.index('--r') + 1]) if '--r' in sys.argv else 0
m = json.loads(Path(f'{src}.json').read_text(encoding='utf-8'))
sheets = {n: Image.open(f'{src}_{n}.png').convert('RGBA') for n in m['anims']}
fw, fh = m['frameWidth'], m['frameHeight']
ox, oy = m['originX'] * fw, m['originY'] * fh
W, H, R = 520, 380, 20  # 화면(게임 좌표), 사람 반지름 PLAYER.r
ARENA = (42, 74, 50)

def frame(anim, d, f):
    f %= m['anims'][anim]['frames']
    return sheets[anim].crop((f * fw, d * fh, (f + 1) * fw, (d + 1) * fh))

def draw(px, py, anim, d, f, boss=None):
    im = Image.new('RGBA', (W, H), ARENA + (255,)); g = ImageDraw.Draw(im, 'RGBA')
    if boss: g.ellipse((boss[0] - 60, boss[1] - 60, boss[0] + 60, boss[1] + 60), fill=(139, 90, 43), outline=(58, 36, 16), width=4)
    fy = py if hit else py + R - 3  # 그림자·발 자리 (draw.ts 와 같음)
    sr = hit or R * 1.2; sh = Image.new('RGBA', (W, H)); ImageDraw.Draw(sh).ellipse((px - sr, fy - sr * 0.375, px + sr, fy + sr * 0.375), fill=(0, 0, 0, 82))
    im.alpha_composite(sh)  # 반투명 그림자는 겹쳐야 함 (그냥 그리면 덮어써서 새까매짐)
    im.alpha_composite(frame(anim, d, f), (round(px - ox), round(fy + (0 if hit else 3) - oy)))
    if hit: g.ellipse((px - hit, py - hit, px + hit, py + hit), outline=(255, 255, 0, 255), width=2)  # 판정 원
    return im.resize((int(W * scale), int(H * scale)), Image.LANCZOS).convert('RGB')

def dir_of(dx, dy): return round(math.atan2(dy, dx) / (math.pi / 4)) % 8

out, t = [], 0.0
DT = 1 / 20  # GIF 20fps
cx, cy, rad = W / 2, H / 2 + 20, 90
for k in range(120):  # 한 바퀴 6초, 걷기 10fps (draw.ts 와 같음)
    a = 2 * math.pi * k / 120; px, py = cx + rad * math.cos(a), cy + rad * math.sin(a) * 0.8
    d = dir_of(-math.sin(a), math.cos(a) * 0.8)
    out.append(draw(px, py, 'walk', d, int(t * 10))); t += DT
px, py = cx + rad, cy
for k in range(30): out.append(draw(px, py, 'idle', 2, int(t * 3))); t += DT
boss = (cx - 40, 60)
d = dir_of(boss[0] - px, boss[1] - py)
for shot in range(3):
    n = m['anims']['attack']['frames']
    for f in range(n): out.append(draw(px, py, 'attack', d, f, boss))
    for k in range(6): out.append(draw(px, py, 'idle', d, int(t * 3), boss)); t += DT
out[0].save(dst, save_all=True, append_images=out[1:], duration=int(DT * 1000), loop=0)
print(len(out), 'frames →', dst)
