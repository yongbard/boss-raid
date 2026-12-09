"""3D 모델 → 8방향 그림 (Blender 안에서 돎). 시험용(spike).

blender.exe -b -P src/tools/render8.py -- model.obj out_dir [--elev 35] [--size 256] [--up Z --turn -90]
TripoSR 의 obj 는 Z 가 위, 정면이 +X 라서 --up Z --turn -90 (정면을 카메라 쪽 -Y 로)
비스듬히 위(elev 도)에서 내려다보는 정사영 카메라로, 모델을 45도씩 돌려 찍는다. 배경 투명.
방향 번호 d: 게임 각도 d × 45도 (0 = 오른쪽, 2 = 아래(카메라 쪽), 4 = 왼쪽, 6 = 위). 파일 dir{d}.png
"""
import math, sys
from pathlib import Path

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
model, out = Path(argv[0]).resolve(), Path(argv[1]).resolve()  # Blender 는 상대 경로를 드라이브 루트 기준으로 읽음
opt = dict(zip(argv[2::2], argv[3::2]))
elev, size = float(opt.get('--elev', 35)), int(opt.get('--size', 256))
up, turn = opt.get('--up', 'Y'), float(opt.get('--turn', 0))
out.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
if model.suffix == '.obj': bpy.ops.wm.obj_import(filepath=str(model), up_axis=up, forward_axis='Y' if up == 'Z' else 'NEGATIVE_Z')
else: bpy.ops.import_scene.gltf(filepath=str(model))
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
obj.rotation_euler.z += math.radians(turn)

# 키 2, 발이 z=0, 가운데가 원점
bpy.context.view_layer.update()
pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
lo, hi = Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
s = 2 / (hi.z - lo.z)
obj.scale *= s
obj.location -= Vector(((lo.x + hi.x) / 2 * s, (lo.y + hi.y) / 2 * s, lo.z * s))
pivot = bpy.data.objects.new('pivot', None); bpy.context.scene.collection.objects.link(pivot)
obj.parent = pivot

# 정점 색(TripoSR 기본)이 있으면 그것을 색으로, 아니면 가져온 재질 그대로
if obj.data.color_attributes and not obj.data.materials:
    m = bpy.data.materials.new('vcol'); m.use_nodes = True
    attr = m.node_tree.nodes.new('ShaderNodeVertexColor'); attr.layer_name = obj.data.color_attributes[0].name
    bsdf = m.node_tree.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.9
    m.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    obj.data.materials.append(m)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = size
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.4  # 고른 주변광
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 4.5; sun.rotation_euler = (math.radians(45), 0, math.radians(-35))  # 왼쪽 위 앞에서

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.6
e = math.radians(elev)
cam.location = (0, -10 * math.cos(e), 1.0 + 10 * math.sin(e))  # 카메라는 -Y(화면 아래) 쪽 위에서
cam.rotation_euler = (math.pi / 2 - e, 0, 0)

for d in range(8):
    theta = math.radians(d * 45)  # 게임 각도 (y 가 아래)
    pivot.rotation_euler = (0, 0, math.pi / 2 - theta)  # 모델 정면(-Y)을 그 방향으로
    sc.render.filepath = str(out / f'dir{d}.png')
    bpy.ops.render.render(write_still=True)
print('render8 done', out)
