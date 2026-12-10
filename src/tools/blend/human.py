"""사람 모양 3D 모델에 뼈대를 넣고 대기·걷기·활쏘기를 만들어 8방향 × 프레임으로 찍는다 (Blender 안에서 돎). 공통 부분은 common.py

blender.exe -b -t 10 -P src/tools/blend/human.py -- {TripoSR 폴더} {원화} out_dir [--elev 35] [--size 512] [--preview 1] [--bow x,y;x,y;...]
- TripoSR 폴더: mesh.obj + texture.png (--bake-texture). obj 는 Z 가 위, 정면이 +X
- 원화: 정면 A자 원화. 앞을 보는 면에는 원화를 그대로 입히고(선명), 옆·뒤는 AI 가 구운 색
- --bow: 원화에서 활을 따라 찍은 점들(원화 픽셀). 그 근처의 가장 앞쪽 면을 활로 떼어 늘 세워 둔다
나오는 것: out_dir/{idle|walk|attack}/{방향}_{프레임}.png. 방향 번호는 게임 각도 / 45 (0 = 오른쪽, 2 = 아래, 6 = 위)
--preview 1 이면 방향 2(정면)·0(옆)·6(뒤)만 찍는다 (자세 확인용)
"""
import math, sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
import common

tsr, art, out, opt = common.args()
elev, size, preview = float(opt.get('--elev', 35)), int(opt.get('--size', 512)), opt.get('--preview') == '1'
bow_px = [tuple(map(float, p.split(','))) for p in opt['--bow'].split(';')] if '--bow' in opt else []
ANIMS = {'idle': 6, 'walk': 12, 'attack': 6}  # 동작별 프레임 수

m = common.load(tsr, art)
bow_obj = common.split_prop(m, bow_px)
obj, me, co, nv, x, y, z, loop_v = m.obj, m.me, m.co, m.nv, m.x, m.y, m.z, m.loop_v
img_ai, ai_uv = m.img_ai, m.ai_uv
bow = np.zeros(nv, bool)


# AI 색 (망토 찾기용): 꼭짓점마다 AI 텍스처 색
TW, TH = img_ai.size
tp = np.empty(TW * TH * 4, np.float32); img_ai.pixels.foreach_get(tp); tp = tp.reshape(TH, TW, 4)
uv_ai = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[ai_uv].data.foreach_get('uv', uv_ai); uv_ai = uv_ai.reshape(-1, 2)
vuv = np.zeros((nv, 2)); vuv[loop_v] = uv_ai
col = tp[np.clip((vuv[:, 1] * TH).astype(int), 0, TH - 1), np.clip((vuv[:, 0] * TW).astype(int), 0, TW - 1), :3]
green = (col[:, 1] > col[:, 0] + 0.02) & (col[:, 1] > col[:, 2] + 0.02)
cloak = green & (z < 1.38) & (z > 0.25) & (y > -0.02)
cape = green & (z >= 1.38)  # 어깨 망토·두건: 팔을 들 때 따라 늘어나지 않게
print('cloak verts', cloak.sum(), '/', nv)

# ---- 손·발 위치 (모양에서)
def mean(mask, fallback):
    return Vector(co[mask].mean(0)) if mask.sum() > 20 else Vector(fallback)
body = ~bow
foot_r = mean(body & (z < 0.12) & (x < 0), (-0.22, 0, 0.05)); foot_l = mean(body & (z < 0.12) & (x > 0), (0.22, 0, 0.05))
hand_r = mean(body & (x < -0.45) & (z > 0.75) & (z < 1.15), (-0.55, 0, 0.95))
hand_l = mean(body & (x > 0.32) & (x < 0.52) & (z > 0.9) & (z < 1.25), (0.45, 0, 1.07))
print('landmarks foot', foot_r[:], foot_l[:], 'hand', hand_r[:], hand_l[:])

# ---- 뼈대
arm_data = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm_data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
def bone(name, head, tail, parent=None, connect=False):
    b = arm_data.edit_bones.new(name); b.head, b.tail = Vector(head), Vector(tail); b.roll = 0
    if parent: b.parent = arm_data.edit_bones[parent]; b.use_connect = connect
    return b
bone('hips', (0, -0.05, 1.0), (0, -0.05, 1.2))
bone('spine', (0, -0.05, 1.2), (0, -0.05, 1.45), 'hips', True)
bone('chest', (0, -0.05, 1.45), (0, -0.05, 1.6), 'spine', True)
bone('head', (0, -0.05, 1.6), (0, -0.05, 2.0), 'chest', True)
bone('cloak', (0, 0.12, 1.38), (0, 0.22, 0.45), 'spine')
for side, sx, hand in (('L', 1, hand_l), ('R', -1, hand_r)):
    sh = Vector((0.2 * sx, -0.05, 1.52)); el = (sh + Vector((hand.x, -0.05, hand.z))) / 2
    bone(f'upper_arm.{side}', sh, el, 'chest')
    bone(f'forearm.{side}', el, (hand.x, -0.05, hand.z), f'upper_arm.{side}', True)
    foot = foot_l if side == 'L' else foot_r
    hip = Vector((0.12 * sx, -0.05, 0.95)); knee = Vector(((hip.x + foot.x) / 2, -0.08, 0.52))
    bone(f'thigh.{side}', hip, knee, 'hips')
    bone(f'shin.{side}', knee, (foot.x, -0.05, 0.08), f'thigh.{side}', True)
bb = bone('bow', hand_l, hand_l + Vector((0, 0, 0.3)), 'forearm.L'); bb.use_inherit_rotation = False  # 활은 늘 세움
bpy.ops.object.mode_set(mode='OBJECT')

# ---- 살 붙이기: 자동 무게 뒤, 망토·활은 직접
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
empty = sum(1 for vv in me.vertices if not vv.groups)
print('weights: verts without group', empty, '/', nv)
if empty > nv * 0.05:  # 자동 무게 실패: 가까운 뼈 둘에 거리 반비례로
    for g in list(obj.vertex_groups): obj.vertex_groups.remove(g)
    segs = [(b.name, np.array(b.head_local[:]), np.array(b.tail_local[:])) for b in arm_data.bones if b.name not in ('cloak', 'bow')]
    dist = np.stack([np.linalg.norm(co - (h + np.clip(((co - h) @ (t_ - h)) / ((t_ - h) @ (t_ - h)), 0, 1)[:, None] * (t_ - h)), axis=1) for _, h, t_ in segs], 1)
    groups = [obj.vertex_groups.new(name=n) for n, _, _ in segs]
    order = np.argsort(dist, 1)
    for i in range(nv):
        a_, b_ = order[i, 0], order[i, 1]; da, db = dist[i, a_] + 1e-4, dist[i, b_] + 1e-4
        wa = (1 / da) / (1 / da + 1 / db)
        if db > da * 2: wa = 1.0  # 두 번째가 훨씬 멀면 하나만
        groups[a_].add([i], float(wa), 'REPLACE')
        if wa < 1: groups[b_].add([i], float(1 - wa), 'REPLACE')
    print('weights: fallback nearest two bones')
vg = {g.name: g for g in obj.vertex_groups}
for n in ('cloak', 'bow'):
    if n not in vg: vg[n] = obj.vertex_groups.new(name=n)
all_groups = list(vg.values())
for i in np.nonzero(cloak & ~bow)[0]:
    i = int(i); c = float(np.clip((1.38 - z[i]) / 0.7, 0, 1))
    for g in all_groups: g.remove([i])
    vg['cloak'].add([i], c, 'REPLACE'); vg['spine'].add([i], 1 - c + 1e-3, 'REPLACE')
for i in np.nonzero(cape & ~bow)[0]:
    i = int(i)
    for g in all_groups: g.remove([i])
    vg['head' if z[i] >= 1.62 else 'chest'].add([i], 1.0, 'REPLACE')
if bow_obj:
    bow_obj.parent = rig; bow_obj.parent_type = 'BONE'; bow_obj.parent_bone = 'bow'
    bb_ = arm_data.bones['bow']; bow_obj.matrix_parent_inverse = (rig.matrix_world @ bb_.matrix_local @ Matrix.Translation((0, bb_.length, 0))).inverted()  # 뼈 끝·방향 기준이라 되돌려 제자리에
    common.outline(bow_obj, 0.012)
common.outline(obj, 0.014)

# ---- 동작 (뼈 X축 회전: 아래를 향한 팔·다리·망토 뼈는 -X 가 앞, +X 가 뒤)
pb = rig.pose.bones
for b in pb: b.rotation_mode = 'XYZ'
def pose(name, p):
    for b in pb: b.rotation_euler = (0, 0, 0)
    rig.location = (0, 0, 0)
    w = math.sin(2 * math.pi * p)
    if name == 'idle':  # 숨쉬기, 망토 살짝
        pb['chest'].rotation_euler.x = math.radians(2.5 * w); pb['head'].rotation_euler.x = math.radians(-2 * w)
        for sd in 'LR': pb[f'upper_arm.{sd}'].rotation_euler.x = math.radians(2 * w)
        pb['cloak'].rotation_euler.x = math.radians(3 + 2 * w)
        rig.location.z = -0.008 * (1 - w) / 2
    elif name == 'walk':  # 달리기: 다리를 크게 엇갈리고 팔은 반대로, 앞으로 숙이고 크게 오르내리며 망토가 뒤로 날림
        for sd, ph in (('L', 0), ('R', math.pi)):
            ww = math.sin(2 * math.pi * p + ph)
            pb[f'thigh.{sd}'].rotation_euler.x = math.radians(38 * ww)
            pb[f'shin.{sd}'].rotation_euler.x = math.radians(-62 * max(0.0, -math.cos(2 * math.pi * p + ph)))
            pb[f'upper_arm.{sd}'].rotation_euler.x = math.radians(-34 * ww)
            pb[f'forearm.{sd}'].rotation_euler.x = math.radians(-30 - 15 * max(0.0, ww))
        rig.location.z = 0.06 * abs(math.cos(2 * math.pi * p)) - 0.03
        pb['spine'].rotation_euler.x = math.radians(14)
        pb['hips'].rotation_euler.z = math.radians(10 * w)
        pb['chest'].rotation_euler.z = math.radians(-12 * w)
        pb['cloak'].rotation_euler.x = math.radians(26 + 8 * math.sin(4 * math.pi * p))
    elif name == 'attack':  # 몸을 틀어 겨누고 활 든 왼팔을 반쯤 들고, 오른손으로 당겼다 놓기 (팔을 크게 들면 몸과 이어진 면이 늘어남)
        k = min(1.0, p * 2.5)
        release = max(0.0, (p - 0.66) / 0.34)
        pb['spine'].rotation_euler.z = math.radians(-12 * k)
        pb['chest'].rotation_euler.z = math.radians(-10 * k)
        pb['upper_arm.L'].rotation_euler.x = math.radians(-50 * k)
        pb['forearm.L'].rotation_euler.x = math.radians(-20 * k)
        pb['upper_arm.R'].rotation_euler.x = math.radians(-22 * k)
        pb['forearm.R'].rotation_euler.x = math.radians(-75 * k * (1 - 0.6 * release))
        # 활은 돌리지 않는다: 얇은 활이 조각나 있어 돌리면 떨어져 보임
        pb['cloak'].rotation_euler.x = math.radians(5 + 6 * release)

common.render(m, rig, pose, ANIMS, out, size, elev, preview)
print('human done', out)
