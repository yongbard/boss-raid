"""AI 가 그린 스프라이트 시트(단색 배경, 행 = 동작, 열 = 프레임) → 게임용 픽셀 시트. 시험용(spike).

python src/tools/sheet.py data/art/archer/sheet.png --rows idle,walk,attack --out src/public/art/archer
나오는 것: {out}.png (프레임을 한 줄에 동작별로), {out}.json (프레임 크기·동작별 시작·개수), {out}_preview.png (4배 확대)
"""
import argparse, json
from pathlib import Path

import numpy as np
from PIL import Image


def key_out(img: np.ndarray, key: tuple[int, int, int], tol: float) -> np.ndarray:
    """배경색에 가까운 점은 투명. 가장자리에 남는 배경색 번짐(자홍 테두리)도 지운다"""
    rgb = img[..., :3].astype(np.float32)
    dist = np.linalg.norm(rgb - np.array(key, np.float32), axis=-1)
    alpha = np.where(dist < tol, 0, 255).astype(np.uint8)
    out = img.copy()
    if key == (255, 0, 255):  # 자홍: 빨강·파랑이 초록보다 한참 크면 번짐 → 지움. 조금 크면 그만큼 빼서 원래 색으로
        spill = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
        alpha[spill > 90] = 0
        s = np.clip(spill, 0, None)[..., None]
        out[..., [0, 2]] = (rgb[..., [0, 2]] - s).clip(0, 255).astype(np.uint8)
    out[..., 3] = np.minimum(img[..., 3], alpha)
    return out


def runs(mask_1d: np.ndarray, min_gap: int) -> list[tuple[int, int]]:
    """True 가 이어진 구간들. min_gap 보다 짧은 빈틈은 이어 붙인다"""
    spans, start, gap = [], None, 0
    for i, v in enumerate(mask_1d):
        if v:
            if start is None: start = i
            gap = 0
        elif start is not None:
            gap += 1
            if gap > min_gap:
                spans.append((start, i - gap + 1)); start, gap = None, 0
    if start is not None: spans.append((start, len(mask_1d) - gap))
    return spans


def biggest(spans: list[tuple[int, int]], n: int) -> list[tuple[int, int]]:
    """n 개보다 많으면 큰 것 n 개(위치 순서), 적으면 그대로"""
    keep = sorted(sorted(spans, key=lambda s: s[1] - s[0], reverse=True)[:n])
    return keep


def mode_downscale(frame: np.ndarray, k: float, h_out: int, w_out: int) -> np.ndarray:
    """칸(k×k)마다 가장 많은 색을 고른다. 평균과 달리 1px 외곽선이 흐려지지 않음"""
    out = np.zeros((h_out, w_out, 4), np.uint8)
    for y in range(h_out):
        for x in range(w_out):
            blk = frame[int(y * k):max(int((y + 1) * k), int(y * k) + 1), int(x * k):max(int((x + 1) * k), int(x * k) + 1)]
            px = blk.reshape(-1, 4)
            solid = px[px[:, 3] > 0]
            if len(solid) * 2 < len(px): continue  # 절반 넘게 투명이면 투명
            q = (solid[:, :3] // 16).astype(np.int32)  # 비슷한 색끼리 묶어서 셈
            codes = q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]
            top = np.bincount(codes).argmax()
            out[y, x, :3] = solid[codes == top][:, :3].mean(0)
            out[y, x, 3] = 255
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet'); ap.add_argument('--rows', required=True); ap.add_argument('--cols', type=int, default=4)
    ap.add_argument('--key', default='255,0,255'); ap.add_argument('--tol', type=float, default=120)
    ap.add_argument('--height', type=int, default=72, help='캐릭터 키(게임 픽셀)')
    ap.add_argument('--colors', type=int, default=32)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    names = a.rows.split(',')
    key = tuple(int(v) for v in a.key.split(','))
    img = key_out(np.array(Image.open(a.sheet).convert('RGBA')), key, a.tol)
    solid = img[..., 3] > 0
    gap = max(2, img.shape[0] // 200)
    row_spans = biggest(runs(solid.any(1), gap), len(names))
    print('행', len(row_spans), row_spans)
    frames: list[list[np.ndarray]] = []
    for (y0, y1) in row_spans:
        band = img[y0:y1]
        col_spans = biggest(runs((band[..., 3] > 0).any(0), gap), a.cols)
        print('  열', len(col_spans), col_spans)
        frames.append([band[:, x0:x1] for (x0, x1) in col_spans])
    # 프레임마다 내용만 잘라 발(아래)·가운데(무게중심)를 맞춘다
    cut = []
    for row in frames:
        cr = []
        for f in row:
            ys, xs = np.nonzero(f[..., 3])
            f = f[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            cx = np.nonzero(f[..., 3])[1].mean()
            cr.append((f, cx))
        cut.append(cr)
    # 보통 키(공격 때 활이 튀어나와도) → height 가 되게 줄이는 배율. 원본 배율로 칸을 만들어 발·가운데를 맞춘 뒤 줄인다
    k = float(np.median([f.shape[0] for r in cut for f, _ in r])) / a.height
    half = max(max(cx, f.shape[1] - cx) for r in cut for f, cx in r)
    H = max(f.shape[0] for r in cut for f, _ in r)
    cw, ch = int(np.ceil(2 * half / k)) + 2, int(np.ceil(H / k)) + 1
    small = []
    for r in cut:
        sr = []
        for f, cx in r:
            canvas = np.zeros((int(ch * k) + 1, int(cw * k) + 1, 4), np.uint8)
            ox, oy = int(canvas.shape[1] / 2 - cx), canvas.shape[0] - f.shape[0]
            canvas[oy:oy + f.shape[0], ox:ox + f.shape[1]] = f
            sr.append(mode_downscale(canvas, k, ch, cw))
        small.append(sr)
    # 모든 프레임이 같은 팔레트를 쓰게 한 번에 색 줄이기
    n = max(len(r) for r in small)
    sheet = np.zeros((ch * len(small), cw * n, 4), np.uint8)
    for i, r in enumerate(small):
        for j, f in enumerate(r): sheet[i * ch:(i + 1) * ch, j * cw:(j + 1) * cw] = f
    rgb = Image.fromarray(sheet[..., :3]).quantize(a.colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    sheet[..., :3] = np.array(rgb)
    out = Path(a.out); out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet).save(f'{out}.png')
    Image.fromarray(sheet).resize((sheet.shape[1] * 4, sheet.shape[0] * 4), Image.NEAREST).save(f'{out}_preview.png')
    meta = {'frameWidth': cw, 'frameHeight': ch, 'cols': n,
            'anims': {name: {'row': i, 'frames': len(small[i])} for i, name in enumerate(names[:len(small)])}}
    Path(f'{out}.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    print('배율', round(k, 2), '프레임', cw, 'x', ch, '→', f'{out}.png')


if __name__ == '__main__':
    main()
