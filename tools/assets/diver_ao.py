"""体のくぼみの暗さ（AO）をBlenderで計算し、凹凸・つやと合わせて data/body.jpg にまとめる。赤=凹凸、緑=つや、青=くぼみ"""
import sys, bpy, numpy as np
from PIL import Image
from scipy.ndimage import zoom
out, data = sys.argv[1:3]; tail = '-' + sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] != 'a' else ''; m = np.load(out + '/mesh.npz'); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
v = m['v']; me = bpy.data.meshes.new('b'); me.from_pydata([(a, -c, b) for a, b, c in v], [], m['t'].tolist()); uv = me.uv_layers.new(); uv.data.foreach_set('uv', m['uv'][m['t'].ravel()].ravel().astype('f4')); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new('b', me); S.collection.objects.link(o)
mt = bpy.data.materials.new('m'); mt.use_nodes = True; me.materials.append(mt); im = bpy.data.images.new('ao', 1024, 1024); n = mt.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; mt.node_tree.nodes.active = n
S.world = bpy.data.worlds.new('w'); S.world.light_settings.distance = .22; S.render.engine = 'CYCLES'; S.cycles.samples = 48; bpy.context.view_layer.objects.active = o; o.select_set(True); S.render.bake.margin = 8; bpy.ops.object.bake(type='AO')
ao = np.array(im.pixels[:]).reshape(1024, 1024, 4)[::-1, :, 0]; q = np.load(out + '/aux.npz'); half = lambda a: a.reshape(1024, 2, 1024, 2).mean((1, 3))
ao = np.maximum(ao, half(q['f']))   # 目とおだんごは暗くしない
ao = ao * (1 - .95 * half(q['m']))         # 口の中は光らせない
Image.fromarray((np.clip(np.stack([half(q['h']), half(q['r']), ao], -1), 0, 1) * 255).astype('u1')).save(data + f'/body{tail}.jpg', quality=88, subsampling=0)
Image.open(out + '/skin.png').save(data + f'/skin{tail}.jpg', quality=84, progressive=True); print('OK')
