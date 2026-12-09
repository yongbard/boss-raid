"""사람 모양 3D 모델에 뼈대를 넣고 대기·걷기·활쏘기를 만들어 8방향 × 프레임으로 찍는다 (Blender 안에서 돎). 시험용(spike).

blender.exe -b -P src/tools/rig_anim.py -- {TripoSR 폴더} {원화} out_dir [--elev 35] [--size 512] [--preview 1] [--bow x,y;x,y;...]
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

argv = sys.argv[sys.argv.index('--') + 1:]
tsr, art, out = Path(argv[0]).resolve(), Path(argv[1]).resolve(), Path(argv[2]).resolve()  # Blender 는 상대 경로를 드라이브 루트 기준으로 읽음
opt = dict(zip(argv[3::2], argv[4::2]))
elev, size, preview = float(opt.get('--elev', 35)), int(opt.get('--size', 512)), opt.get('--preview') == '1'
bow_px = [tuple(map(float, p.split(','))) for p in opt['--bow'].split(';')] if '--bow' in opt else []
ANIMS = {'idle': 6, 'walk': 12, 'attack': 6}  # 동작별 프레임 수

# ---- 모델: 정면 -Y, 키 2, 발 z = 0, 가운데 원점, 면 수 줄이기
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=str(tsr / 'mesh.obj'), up_axis='Z', forward_axis='Y')
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
obj.rotation_euler.z -= math.pi / 2  # TripoSR 정면 +X → -Y
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
co = np.array([v.co[:] for v in obj.data.vertices])
lo, hi = co.min(0), co.max(0)
s = 2 / (hi[2] - lo[2])
obj.data.transform(Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=1e-4)  # 텍스처 굽기로 UV 경계마다 갈라진 점을 합침 (자동 무게가 이어진 면을 봐야 함)
bpy.ops.object.mode_set(mode='OBJECT')
dec = obj.modifiers.new('dec', 'DECIMATE'); dec.ratio = min(1.0, 40000 / max(1, len(obj.data.polygons)))
bpy.ops.object.modifier_apply(modifier='dec')
bpy.ops.object.shade_smooth()
me = obj.data
co = np.array([v.co[:] for v in me.vertices]); nv = len(co)
nrm = np.array([v.normal[:] for v in me.vertices])
x, y, z = co[:, 0], co[:, 1], co[:, 2]
bx0, bx1, bz0, bz1 = x.min(), x.max(), z.min(), z.max()

# ---- 원화 ↔ 모델 정면: 두 테두리를 맞춘다 (원화 배경은 단색)
img_art = bpy.data.images.load(str(art))
W, H = img_art.size
px = np.empty(W * H * 4, np.float32); img_art.pixels.foreach_get(px); px = px.reshape(H, W, 4)[::-1]  # 위가 0 인 줄 순서로
bgc = px[2, 2, :3]
fg = np.abs(px[..., :3] - bgc).max(-1) > 0.08
rows, cols = np.nonzero(fg)
iy0, iy1, ix0, ix1 = rows.min(), rows.max(), cols.min(), cols.max()
def img_to_mesh(ix, iy):
    return bx0 + (ix - ix0) / (ix1 - ix0) * (bx1 - bx0), bz1 - (iy - iy0) / (iy1 - iy0) * (bz1 - bz0)
print('art bbox', ix0, ix1, iy0, iy1, 'mesh', bx0, bx1, bz0, bz1)

# 정면에서 보이는 점: 같은 (x, z) 칸에서 가장 앞(가장 작은 y)에 가까운 점
cell = 0.02
key = ((x - bx0) / cell).astype(int) * 10000 + ((z - bz0) / cell).astype(int)
front_y = {}
for k_, yy in zip(key, y):
    if yy < front_y.get(k_, 1e9): front_y[k_] = yy
visible = np.array([yy <= front_y[k_] + 0.06 for k_, yy in zip(key, y)])
facing = np.clip((-nrm[:, 1] - 0.15) / 0.45, 0, 1)  # 정면(-Y)을 볼수록 1
# 원화 가장자리에서는 배경색을 집으므로 전경을 8px 안쪽으로 깎은 곳에서만 원화를 쓴다
er = fg.copy()
for _ in range(8): er = er & np.roll(er, 1, 0) & np.roll(er, -1, 0) & np.roll(er, 1, 1) & np.roll(er, -1, 1)
pix_x = np.clip(((x - bx0) / (bx1 - bx0) * (ix1 - ix0) + ix0).astype(int), 0, W - 1)
pix_y = np.clip(((bz1 - z) / (bz1 - bz0) * (iy1 - iy0) + iy0).astype(int), 0, H - 1)
frontw = facing * visible * er[pix_y, pix_x]

# 정면 원화 UV (모든 꼭짓점을 정면으로 투영)
ai_uv = me.uv_layers[0].name
uv_front = me.uv_layers.new(name='front')
u = ((x - bx0) / (bx1 - bx0) * (ix1 - ix0) + ix0) / W
v = 1 - ((bz1 - z) / (bz1 - bz0) * (iy1 - iy0) + iy0) / H
loop_v = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', loop_v)
uv_front.data.foreach_set('uv', np.stack([u[loop_v], v[loop_v]], 1).ravel().astype(np.float32))
fw_attr = me.attributes.new('frontw', 'FLOAT', 'POINT'); fw_attr.data.foreach_set('value', frontw.astype(np.float32))

# ---- 재질: AI 색과 원화를 섞음 + 외곽선
img_ai = bpy.data.images.load(str(tsr / 'texture.png'))
mat = bpy.data.materials.new('body'); mat.use_nodes = True
nt = mat.node_tree; N, L = nt.nodes, nt.links
bsdf = N['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.85
bsdf.inputs['Specular IOR Level'].default_value = 0.15
def tex(img, uvname):
    t = N.new('ShaderNodeTexImage'); t.image = img
    m = N.new('ShaderNodeUVMap'); m.uv_map = uvname; L.new(m.outputs['UV'], t.inputs['Vector']); return t
t_ai, t_front = tex(img_ai, ai_uv), tex(img_art, 'front')
att = N.new('ShaderNodeAttribute'); att.attribute_name = 'frontw'
mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
L.new(att.outputs['Fac'], mix.inputs['Factor']); L.new(t_ai.outputs['Color'], mix.inputs['A']); L.new(t_front.outputs['Color'], mix.inputs['B'])
hsv = N.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = 1.15; hsv.inputs['Value'].default_value = 1.05
L.new(mix.outputs['Result'], hsv.inputs['Color']); L.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])
me.materials.clear(); me.materials.append(mat)
line = bpy.data.materials.new('outline'); line.use_nodes = True
line.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.04, 0.03, 0.025, 1)
line.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
line.use_backface_culling = True
me.materials.append(line)

# 활: 원화에서 찍은 선 근처의 정면에서 보이는 점
bow = np.zeros(nv, bool)
if bow_px:
    pts = np.array([img_to_mesh(*p) for p in bow_px])
    xz = np.stack([x, z], 1)
    d = np.full(nv, 1e9)
    for a, b in zip(pts[:-1], pts[1:]):
        ab = b - a; t_ = np.clip(((xz - a) @ ab) / (ab @ ab), 0, 1)
        d = np.minimum(d, np.linalg.norm(xz - (a + t_[:, None] * ab), axis=1))
    bow = (d < 0.045) & visible
print('bow verts', bow.sum())

# 활 점이 하나라도 있는 면을 따로 떼어 낸다 (몸과 이어진 면이 늘어나지 않게). 떼어 낸 활은 활 뼈에 단단히 붙임
bow_obj = None
if bow.any():
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    for poly in me.polygons: poly.select = bool(bow[list(poly.vertices)].any())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    bow_obj = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o is not obj][0]
    bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
    me = obj.data
    co = np.array([vv.co[:] for vv in me.vertices]); nv = len(co)
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    loop_v = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', loop_v)
    bow = np.zeros(nv, bool)
    print('bow separated:', len(bow_obj.data.vertices), 'verts, body', nv)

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
    s2 = bow_obj.modifiers.new('outline', 'SOLIDIFY')
    s2.thickness = 0.012; s2.offset = 1; s2.use_flip_normals = True; s2.use_rim = False; s2.material_offset = 1
sol = obj.modifiers.new('outline', 'SOLIDIFY')  # 뒤집힌 껍질 외곽선 (뼈대 다음)
sol.thickness = 0.014; sol.offset = 1; sol.use_flip_normals = True; sol.use_rim = False; sol.material_offset = 1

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

# ---- 장면·카메라
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'; sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = size
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.6
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.85, 0.88, 1.0, 1)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 4.0; sun.data.color = (1.0, 0.95, 0.85); sun.rotation_euler = (math.radians(40), 0, math.radians(-35))
rim = bpy.data.objects.new('rim', bpy.data.lights.new('rim', 'SUN')); sc.collection.objects.link(rim)
rim.data.energy = 2.0; rim.rotation_euler = (math.radians(-60), 0, math.radians(20))  # 뒤에서 오는 빛: 윤곽이 바닥과 떨어져 보이게
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.7
e = math.radians(elev)
cam.location = (0, -10 * math.cos(e), 1.0 + 10 * math.sin(e)); cam.rotation_euler = (math.pi / 2 - e, 0, 0)

pivot = bpy.data.objects.new('pivot', None); sc.collection.objects.link(pivot)
rig.parent = pivot
for name, n in ANIMS.items():
    (out / name).mkdir(parents=True, exist_ok=True)
    for i in range(n):
        pose(name, i / n)
        for d in ([2, 0, 6] if preview else range(8)):
            pivot.rotation_euler = (0, 0, math.pi / 2 - math.radians(d * 45))
            sc.render.filepath = str(out / name / f'{d}_{i}.png')
            bpy.ops.render.render(write_still=True)
# 바닥 중심(발 자리, 원점)이 그림의 어느 점에 찍히는지: 화면 가운데는 (0,0,1), 원점은 그 아래 cos(elev) 만큼
import json
gy = size / 2 + math.cos(e) * size / cam.data.ortho_scale
(out / 'camera.json').write_text(json.dumps({'size': size, 'groundX': size / 2, 'groundY': gy}))
print('rig_anim done', out)
