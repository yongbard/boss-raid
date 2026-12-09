"""사람 모양 3D 모델에 뼈대를 넣고 대기·걷기·활쏘기를 만들어 8방향 × 프레임으로 찍는다 (Blender 안에서 돎). 시험용(spike).

blender.exe -b -P src/tools/rig_anim.py -- model.obj out_dir [--up Z --turn -90] [--elev 35] [--size 384] [--preview 1]
모델은 정면 A자 자세라고 본다 (정면 -Y, 위 +Z, 캐릭터 왼쪽 +X). 손·발은 모양에서 찾고 나머지 관절은 보통 몸 비율로.
나오는 것: out_dir/{idle|walk|attack}/{방향}_{프레임}.png. 방향 번호는 render8.py 와 같음 (0 = 오른쪽, 2 = 아래, 6 = 위)
--preview 1 이면 방향 2(정면)·0(옆)만 찍는다 (자세 확인용)
"""
import math, sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
model, out = Path(argv[0]).resolve(), Path(argv[1]).resolve()  # Blender 는 상대 경로를 드라이브 루트 기준으로 읽음
opt = dict(zip(argv[2::2], argv[3::2]))
up, turn = opt.get('--up', 'Y'), float(opt.get('--turn', 0))
elev, size, preview = float(opt.get('--elev', 35)), int(opt.get('--size', 384)), opt.get('--preview') == '1'

ANIMS = {'idle': 4, 'walk': 8, 'attack': 4}  # 동작별 프레임 수 (한 바퀴를 이만큼 찍음)

# ---- 모델: 정면 -Y, 키 2, 발 z = 0, 가운데 원점, 면 수 줄이기
bpy.ops.wm.read_factory_settings(use_empty=True)
if model.suffix == '.obj': bpy.ops.wm.obj_import(filepath=str(model), up_axis=up, forward_axis='Y' if up == 'Z' else 'NEGATIVE_Z')
else: bpy.ops.import_scene.gltf(filepath=str(model))
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
obj.rotation_euler.z += math.radians(turn)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
co = np.array([v.co[:] for v in obj.data.vertices])
lo, hi = co.min(0), co.max(0)
s = 2 / (hi[2] - lo[2])
obj.data.transform(__import__('mathutils').Matrix.Diagonal((s, s, s, 1)) @ __import__('mathutils').Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
dec = obj.modifiers.new('dec', 'DECIMATE'); dec.ratio = min(1.0, 30000 / max(1, len(obj.data.polygons)))
bpy.ops.object.modifier_apply(modifier='dec')
co = np.array([v.co[:] for v in obj.data.vertices])

def mean(mask, fallback):
    return Vector(co[mask].mean(0)) if mask.sum() > 20 else Vector(fallback)

x, z = co[:, 0], co[:, 2]
foot_r = mean((z < 0.12) & (x < 0), (-0.22, 0, 0.05)); foot_l = mean((z < 0.12) & (x > 0), (0.22, 0, 0.05))
hand_r = mean((x < -0.45) & (z > 0.75) & (z < 1.15), (-0.55, 0, 0.95))  # 오른손: 몸 밖으로 늘어진 쪽
hand_l = mean((x > 0.32) & (x < 0.52) & (z > 0.9) & (z < 1.25), (0.45, 0, 1.07))  # 왼손: 활 쥔 곳
print('landmarks', 'foot', foot_r[:], foot_l[:], 'hand', hand_r[:], hand_l[:])

# ---- 뼈대 (원화 비율: 어깨 1.55, 엉덩이 1.0, 무릎 0.55, 목 1.62)
arm_data = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm_data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
def bone(name, head, tail, parent=None, connect=False):
    b = arm_data.edit_bones.new(name); b.head, b.tail = Vector(head), Vector(tail); b.roll = 0
    if parent: b.parent = arm_data.edit_bones[parent]; b.use_connect = connect
    return b
pelvis = Vector((0, -0.05, 1.0))
bone('hips', pelvis, (0, -0.05, 1.2))
bone('spine', (0, -0.05, 1.2), (0, -0.05, 1.45), 'hips', True)
bone('chest', (0, -0.05, 1.45), (0, -0.05, 1.6), 'spine', True)
bone('head', (0, -0.05, 1.6), (0, -0.05, 2.0), 'chest', True)
for side, sx, hand in (('L', 1, hand_l), ('R', -1, hand_r)):
    sh = Vector((0.2 * sx, -0.05, 1.52)); el = (sh + Vector((hand.x, -0.05, hand.z))) / 2
    bone(f'upper_arm.{side}', sh, el, 'chest')
    bone(f'forearm.{side}', el, (hand.x, -0.05, hand.z), f'upper_arm.{side}', True)
    foot = foot_l if side == 'L' else foot_r
    hip = Vector((0.12 * sx, -0.05, 0.95)); knee = Vector(((hip.x + foot.x) / 2, -0.08, 0.52))
    bone(f'thigh.{side}', hip, knee, 'hips')
    bone(f'shin.{side}', knee, (foot.x, -0.05, 0.08), f'thigh.{side}', True)
bpy.ops.object.mode_set(mode='OBJECT')

# ---- 살 붙이기: 자동 무게(bone heat). 안 되면 가장 가까운 뼈로
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
empty = sum(1 for v in obj.data.vertices if not v.groups)
print('weights: verts without group', empty, '/', len(obj.data.vertices))
if empty > len(obj.data.vertices) * 0.2:  # 자동 무게 실패 → 가장 가까운 뼈 하나에 1
    for g in list(obj.vertex_groups): obj.vertex_groups.remove(g)
    segs = [(b.name, Vector(b.head_local), Vector(b.tail_local)) for b in arm_data.bones]
    groups = {n: obj.vertex_groups.new(name=n) for n, _, _ in segs}
    def dist(p, a, b):
        ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared)); return (a + ab * t - p).length
    for v in obj.data.vertices:
        n = min(segs, key=lambda sg: dist(v.co, sg[1], sg[2]))[0]
        groups[n].add([v.index], 1.0, 'REPLACE')
    print('weights: fallback nearest bone')

# 정점 색을 재질로 (TripoSR)
if obj.data.color_attributes and not obj.data.materials:
    m = bpy.data.materials.new('vcol'); m.use_nodes = True
    attr = m.node_tree.nodes.new('ShaderNodeVertexColor'); attr.layer_name = obj.data.color_attributes[0].name
    bsdf = m.node_tree.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.9
    m.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    obj.data.materials.append(m)

# ---- 동작: 프레임 p (0 ~ 1 한 바퀴)마다 뼈 회전(도). 다리·팔의 앞뒤 흔들기는 뼈 X축
pb = rig.pose.bones
for b in pb: b.rotation_mode = 'XYZ'
def pose(name, p):
    for b in pb: b.rotation_euler = (0, 0, 0)
    rig.location = (0, 0, 0)
    w = math.sin(2 * math.pi * p)
    if name == 'idle':  # 숨쉬기
        pb['chest'].rotation_euler.x = math.radians(3 * w); pb['head'].rotation_euler.x = math.radians(-2 * w)
        for sd in 'LR': pb[f'upper_arm.{sd}'].rotation_euler.x = math.radians(2 * w)
    elif name == 'walk':  # 다리 엇갈려 흔들고 팔은 반대로, 디딜 때 몸이 오르내림
        for sd, ph in (('L', 0), ('R', math.pi)):
            ww = math.sin(2 * math.pi * p + ph)
            pb[f'thigh.{sd}'].rotation_euler.x = math.radians(28 * ww)
            pb[f'shin.{sd}'].rotation_euler.x = math.radians(-35 * max(0.0, -math.cos(2 * math.pi * p + ph)))
            pb[f'upper_arm.{sd}'].rotation_euler.x = math.radians(-20 * ww)
        rig.location.z = 0.03 * abs(math.cos(2 * math.pi * p))
        pb['spine'].rotation_euler.x = math.radians(4)
    elif name == 'attack':  # 활 든 왼팔을 앞으로 들고 오른팔로 당겼다 놓기
        k = min(1.0, p * 2.2)  # 앞쪽 절반에 자세를 잡고 뒤쪽은 쏜 뒤
        pb['upper_arm.L'].rotation_euler.x = math.radians(-80 * k)  # 팔 뼈는 -X 가 앞
        pb['upper_arm.L'].rotation_euler.z = math.radians(-15 * k)
        pb['upper_arm.R'].rotation_euler.x = math.radians(-75 * k)
        pb['upper_arm.R'].rotation_euler.z = math.radians(15 * k)
        pb['forearm.R'].rotation_euler.x = math.radians(-100 * k * (1 - 0.6 * max(0.0, p - 0.6) / 0.4))
        pb['spine'].rotation_euler.z = math.radians(-12 * k)

# ---- 장면·카메라 (render8.py 와 같음)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'; sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = size
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.4
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 4.5; sun.rotation_euler = (math.radians(45), 0, math.radians(-35))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.6
e = math.radians(elev)
cam.location = (0, -10 * math.cos(e), 1.0 + 10 * math.sin(e)); cam.rotation_euler = (math.pi / 2 - e, 0, 0)

pivot = bpy.data.objects.new('pivot', None); sc.collection.objects.link(pivot)
rig.parent = pivot
for name, n in ANIMS.items():
    (out / name).mkdir(parents=True, exist_ok=True)
    for i in range(n):
        pose(name, i / n)
        for d in ([2, 0] if preview else range(8)):
            pivot.rotation_euler = (0, 0, math.pi / 2 - math.radians(d * 45))
            sc.render.filepath = str(out / name / f'{d}_{i}.png')
            bpy.ops.render.render(write_still=True)
print('rig_anim done', out)
