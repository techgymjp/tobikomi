"""室内プールをBlenderで作り、光を計算して画像に焼き込む。
使い方: MPFB=... python hall.py 出力先 [plate|env|pano|deck|set|all] [サンプル数]"""
import sys, os, json, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np
from human import *
out, what, spp = sys.argv[1], sys.argv[2], int(sys.argv[3]); scale = float(sys.argv[4]) if len(sys.argv) > 4 else 1
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; col = S.collection
rng = np.random.default_rng(11)
lin = lambda h: tuple((int(h[i:i + 2], 16) / 255.) ** 2.2 for i in (1, 3, 5)) + (1,)
B = lambda x, y, z: (x, -z, y)              # ゲームの座標からBlenderの座標へ

def mat(name, c='#808080', rough=.6, metal=0, emit=0, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(c); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if emit: p.inputs['Emission Color'].default_value = lin(c); p.inputs['Emission Strength'].default_value = emit
    return m
def noisy(m, c1, c2, sc, detail=6, stretch=(1, 1, 1)):
    t = m.node_tree; n = t.nodes; g = n.new('ShaderNodeNewGeometry'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = sc; x.inputs['Detail'].default_value = detail
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = lin(c1); r.color_ramp.elements[1].color = lin(c2)
    t.links.new(g.outputs['Position'], mp.inputs[0]); t.links.new(mp.outputs[0], x.inputs['Vector']); t.links.new(x.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], n['Principled BSDF'].inputs['Base Color']); return m
def grit(m, c1, c2, sc, c3, fine, amt):
    # 大きな汚れのむらに、細かい粒を重ねる
    noisy(m, c1, c2, sc, 12); t = m.node_tree; n = t.nodes; p = n['Principled BSDF']; src = p.inputs['Base Color'].links[0].from_socket; g = n.new('ShaderNodeNewGeometry'); x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = fine; x.inputs['Detail'].default_value = 3
    r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .52; r.inputs[2].default_value = .68; r.inputs[4].default_value = amt; mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; t.links.new(g.outputs['Position'], x.inputs['Vector']); t.links.new(x.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], mx.inputs[0]); t.links.new(src, mx.inputs[6]); mx.inputs[7].default_value = lin(c3); t.links.new(mx.outputs[2], p.inputs['Base Color']); return m
def tiled(m, c1, c2, grout, size):
    t = m.node_tree; n = t.nodes; g = n.new('ShaderNodeNewGeometry'); b = n.new('ShaderNodeTexBrick'); b.offset = 0; b.inputs['Scale'].default_value = 1; b.inputs['Brick Width'].default_value = size; b.inputs['Row Height'].default_value = size; b.inputs['Mortar Size'].default_value = .006
    b.inputs['Color1'].default_value = lin(c1); b.inputs['Color2'].default_value = lin(c2); b.inputs['Mortar'].default_value = lin(grout); t.links.new(g.outputs['Position'], b.inputs['Vector']); t.links.new(b.outputs['Color'], n['Principled BSDF'].inputs['Base Color']); return m
def mesh(name, v, f, m, bevel=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(x) for x in v], [], [tuple(int(i) for i in q) for q in f]); me.update(); o = bpy.data.objects.new(name, me); col.objects.link(o)
    for a in (m if isinstance(m, list) else [m]): me.materials.append(a)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
def box(x0, x1, y0, y1, z0, z1, m, bevel=0, name='box'):
    v = [B(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    o = mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def pipe(p, q, r, m, n=10):
    p, q = np.array(B(*p)), np.array(B(*q)); d = q - p; L = np.linalg.norm(d); d /= L; a = np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(d, a)
    ring = [a * math.cos(t) * r + b * math.sin(t) * r for t in np.arange(n) * 2 * math.pi / n]; o = mesh('pipe', [p + c for c in ring] + [q + c for c in ring], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], m)
    for f in o.data.polygons: f.use_smooth = len(f.vertices) == 4
    return o

steel, white, dark = mat('steel', '#b4bcc1', .35), mat('white', '#e8ecee', .45), mat('dark', '#1a222b', .7)
conc = noisy(mat('conc', rough=.75), '#a3a7a8', '#c2c5c4', 1.3, 10); wallm = noisy(mat('wall', rough=.8), '#26435c', '#2d4d68', .5)
seat = mat('seat', '#1d5c93', .35); step = noisy(mat('step', rough=.85), '#6d7378', '#858b8f', 2)

# ── 観客席 ──
def crowd():
    M = 'macrodetails/'; people = []
    for i in range(20):
        g = ['female', 'male'][i % 2]; age = ['young', 'young', 'old'][i % 3]; race = ['caucasian', 'asian', 'african', 'asian', 'caucasian'][i % 5]; wt = ['averageweight', 'maxweight', 'averageweight', 'minweight'][i % 4]
        v, J = shape({f'{M}{race}-{g}-{age}': 1, f'{M}universal-{g}-{age}-averagemuscle-averageweight': .6, f'{M}universal-{g}-{age}-averagemuscle-{wt}': .4}, 1.62 + .12 * (i % 2) + .05 * rng.random()); P = pivots(J)
        T = tris('body'); nr = normals(v, T); W = W0; bi = BONES.index
        cloth = np.clip(W[:, [bi(b) for b in BONES if b[:5] in ('pelvi', 'spine', 'clavi', 'upper', 'thigh', 'calf_')]].sum(1) * 2 - .7, 0, 1) * (v[:, 1] < J['neck'][1] - .02); v = v + nr * (cloth * .014)[:, None]; hm = hairmask(v, J, W[:, 5], None); v = v + nr * (hm * (.022 if g == 'male' else .035))[:, None]
        # 座った姿勢
        def rz(a): a = math.radians(a); c, s = math.cos(a), math.sin(a); return np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
        def ry(a): a = math.radians(a); c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
        def rx(a): a = math.radians(a); c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
        lean = rng.uniform(-4, 26); clapping = i % 5 == 1; phone = i % 7 == 3; up = -58 if phone else -34 if clapping else rng.uniform(-22, 2); fore = -128 if phone else -84 if clapping else rng.uniform(-66, -40); inn = 34 if phone else 46 if clapping else rng.uniform(22, 48); R = {}; pos = {}; par = {}
        for b in BONES:
            s = b[-2:]; sg = -1 if s == '_l' else 1
            par[b] = {'pelvis': None, 'spine_01': 'pelvis', 'spine_02': 'spine_01', 'spine_03': 'spine_02', 'neck_01': 'spine_03', 'head': 'neck_01', 'clavicle': 'spine_03', 'upperarm': 'clavicle' + s, 'lowerarm': 'upperarm' + s, 'hand': 'lowerarm' + s, 'fing': 'hand' + s, 'thigh': 'pelvis', 'calf': 'thigh' + s, 'foot': 'calf' + s, 'ball': 'foot' + s}.get(b, None) if b in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head') else {'clavicle': 'spine_03', 'upperarm': 'clavicle' + s, 'lowerarm': 'upperarm' + s, 'hand': 'lowerarm' + s, 'fing': 'hand' + s, 'thigh': 'pelvis', 'calf': 'thigh' + s, 'foot': 'calf' + s, 'ball': 'foot' + s}[b[:-2]]
            base = rz(lean * {'pelvis': .1, 'spine_01': .4, 'spine_02': .7}.get(b, 1))
            if b == 'head': base = rz(-6) @ ry(rng.uniform(-22, 22))
            if b.startswith('thigh'): base = rz(-84) @ ry(sg * -4)
            if b.startswith(('calf', 'foot', 'ball')): base = rz(6)
            if b.startswith('upperarm'): base = rz(up) @ rx(sg * 31)
            if b.startswith(('lowerarm', 'hand', 'fing')): base = ry(sg * inn) @ rz(fore) @ rx(sg * 34)
            R[b] = base; k = bi(b); pos[b] = P[k] if par[b] is None else pos[par[b]] + R[par[b]] @ (P[k] - P[bi(par[b])])
        q = np.zeros_like(v)
        for k, b in enumerate(BONES): q += W[:, k:k + 1] * ((v - P[k]) @ R[b].T + pos[b])
        hip = P[bi('thigh_l')]; q = q[:13380] - [hip[0] - .02, hip[1] - .11, 0]
        lower = W[:, [bi(b) for b in BONES if b[:5] in ('pelvi', 'thigh', 'calf_')]].sum(1); foot = W[:, [bi(b) for b in BONES if b[:4] in ('foot', 'ball')]].sum(1); bare = W[:, [bi(b) for b in BONES if b[:4] in ('hand', 'fing', 'lowe', 'head')]].sum(1)
        T = T[::1]; f = lambda a: a[T].mean(1); idx = np.zeros(len(T), int); idx[f(bare) > .5] = 1; idx[f(lower) > .5] = 2; idx[f(foot) > .5] = 3; idx[f(hm) > .22] = 4; idx[(f(v[:, 1:2])[:, 0] > J['neck'][1] - .015)*(f(hm) <= .22)] = 1
        people.append((np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1), T, idx, race))
    skin = dict(caucasian=['#d9a585', '#c98f6e'], asian=['#d3a078', '#c08a62'], african=['#5a3726', '#7a4e36']); shirts = ['#a9afb5', '#1f2c44', '#8b2f2a', '#c4bcab', '#3d6b8f', '#4d5a50', '#8d8f8a', '#26272b', '#5c6b7a', '#6a7f98', '#b7c4cf', '#7c2f44']; pants = ['#20252f', '#2f3f5a', '#54504a', '#17181b']; hair = ['#14100e', '#2a1c14', '#4a3220', '#0d0c0c', '#8c8780']
    cm = {}; cmat = lambda c, r=.8: cm.setdefault(c, mat('c' + c, c, r)); meshes = []
    for i, (v, T, idx, race) in enumerate(people):
        for k in range(4):
            o = mesh('p', v, T, [cmat(shirts[(i * 5 + k * 3) % 12]), cmat(skin[race][k % 2], .5), cmat(pants[(i + k) % 4]), cmat('#2a2a2c'), cmat(hair[(i * 3 + k) % 5 if (i + k) % 4 else 0], .5)]); o.data.polygons.foreach_set('material_index', idx.astype('i4')); o.data.polygons.foreach_set('use_smooth', np.ones(len(T), bool)); meshes.append(o.data); bpy.data.objects.remove(o)
    return meshes
ROW, RISE, N, X = .82, .46, 11, 25
def seats():
    v = []; f = []
    def bx(x0, x1, y0, y1, z0, z1):
        n = len(v); v.extend((x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)); f.extend(tuple(n + i for i in q) for q in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    bx(-.22, .22, -.02, .22, .4, .44); bx(-.22, .22, .2, .24, .42, .82); bx(-.03, .03, .06, .14, 0, .4)
    o = mesh('seat', v, f, seat); d = o.data; bpy.data.objects.remove(o); return d
def stands():
    P = crowd(); sd = seats()
    for r in range(N):
        by, bz = 17.55 + r * ROW, 1.35 + r * RISE; box(-X, X, -.2, bz, -(by + ROW), -by, step)
        for x in np.arange(-X, X, .56):
            if abs((x + 100) % 11 - 5.5) < .62:
                if r % 1 == 0: box(x, x + .56, bz, bz + .02, -(by + .06), -by, white) if abs((x + 100) % 11 - 5.5) < .3 else None
                continue
            o = bpy.data.objects.new('s', sd); o.location = (x, by + .42, bz); col.objects.link(o)
            if rng.random() < .87:
                o = bpy.data.objects.new('p', P[rng.integers(len(P))]); o.location = (x + rng.normal(0, .02), by + .4 + rng.normal(0, .02), bz + .34); o.rotation_euler = (0, 0, -math.pi / 2 + rng.normal(0, .12)); s = rng.uniform(.95, 1.04); o.scale = (s, s, s); col.objects.link(o)
    top = 1.35 + (N - 1) * RISE; back = 17.55 + N * ROW + 1.8
    box(-X, X, -.2, top, -back, -(17.55 + N * ROW), step)
    # 手前の壁と手すり
    band = noisy(mat('band', rough=.5), '#0f4f8c', '#1266a8', .35, 2, (1, 1, .3)); box(-X, X, .0, 1.28, -17.35, -17.02, band); box(-X, X, 1.28, 1.34, -17.4, -17.0, white)
    for x in np.arange(-X, X, 2.0): pipe((x, 1.3, -17.2), (x, 1.85, -17.2), .02, steel)
    pipe((-X, 1.85, -17.2), (X, 1.85, -17.2), .024, steel); pipe((-X, 1.58, -17.2), (X, 1.58, -17.2), .014, steel)
    # 審判の7人。プールのふちの、高い椅子に座る
    wht, navy = mat('polo', '#e9edf0', .8), mat('slacks', '#1b2433', .8)
    for i in range(7):
        x, z = -2.6 + i * 1.55, -16.2
        for a, b in ((-.27, -.24), (-.27, .24), (.27, -.24), (.27, .24)): pipe((x + a, .1, z + b), (x + a * .8, 1.02, z + b * .8), .02, steel, 6)
        for h in (.35, .68): pipe((x - .25, h, z + .25), (x + .25, h, z + .25), .016, steel, 6)
        box(x - .25, x + .25, 1.0, 1.05, z - .24, z + .24, dark, .01); box(x - .25, x + .25, 1.3, 1.75, z - .27, z - .24, dark, .01)
        o = bpy.data.objects.new('judge', P[[0, 9, 18, 28, 48, 60, 72][i]]); o.location = (x, -z + .04, .58); o.location.z = 1.05 - .44 + .34; o.rotation_euler = (0, 0, -math.pi / 2 + rng.normal(0, .06)); col.objects.link(o)
        for k, m_ in ((0, wht), (2, navy)): o.material_slots[k].link = 'OBJECT'; o.material_slots[k].material = m_
    # 奥の壁、窓、柱
    box(-X, X, top, 9.6, -back - .3, -back, wallm); box(-X, X, 15.6, 24, -back - .3, -back, wallm)
    sky = bpy.data.materials.new('sky'); sky.use_nodes = True; t = sky.node_tree; n = t.nodes; n.clear(); g = n.new('ShaderNodeNewGeometry'); sp = n.new('ShaderNodeSeparateXYZ'); mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 9.4; mr.inputs[2].default_value = 15.8; rp = n.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].color = lin('#f3b98a'); e[1].color = lin('#2f5f96'); k = e.new(.35); k.color = lin('#a9a9bd'); em = n.new('ShaderNodeEmission'); em.inputs[1].default_value = 1.15; o = n.new('ShaderNodeOutputMaterial')
    t.links.new(g.outputs[0], sp.inputs[0]); t.links.new(sp.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], rp.inputs[0]); 
    t.links.new(rp.outputs[0], em.inputs[0]); M_ = lambda op, a, b: (lambda q: (setattr(q, 'operation', op), [t.links.new(v, q.inputs[i]) if hasattr(v, 'links') or hasattr(v, 'is_linked') else setattr(q.inputs[i], 'default_value', v) for i, v in enumerate((a, b))], q.outputs[0])[-1])(n.new('ShaderNodeMath'))
    def tex(sc, scale, det, rough=.55):
        mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = sc; x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = rough; t.links.new(g.outputs[0], mp.inputs[0]); t.links.new(mp.outputs[0], x.inputs['Vector']); return x.outputs['Fac']
    def over(src, fac, c):
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; t.links.new(fac, mx.inputs[0]); t.links.new(src, mx.inputs[6]); mx.inputs[7].default_value = lin(c); return mx.outputs[2]
    ramp = lambda v, a, b, hi: (lambda q: (setattr(q, 'interpolation_type', 'SMOOTHSTEP'), t.links.new(v, q.inputs[0]), [setattr(q.inputs[i + 1], 'default_value', x) for i, x in enumerate((a, b, 0, hi))], q.outputs[0])[-1])(n.new('ShaderNodeMapRange'))
    z = sp.outputs[2]; c_ = rp.outputs[0]; c_ = over(c_, ramp(tex((.16, .16, .75), 1, 9), .47, .72, .75), '#46587c'); c_ = over(c_, ramp(tex((.2, .2, 1.3), 1.3, 8), .54, .74, .6), '#f2c6a4')
    tree = M_('ADD', M_('MULTIPLY', tex((1, 1, .0), .22, 3), 3.4), M_('MULTIPLY', tex((1, 1, .6), 1.6, 10, .7), .9)); tree = M_('SUBTRACT', M_('ADD', tree, 8.55), z); c_ = over(c_, ramp(tree, -.03, .05, 1), '#131b25')
    t.links.new(c_, em.inputs[0]); t.links.new(em.outputs[0], o.inputs[0]); box(-X, X, 9.4, 15.8, -back - .6, -back - .5, sky)
    for x in np.arange(-X, X + .1, 2.5): box(x - .06, x + .06, 9.6, 15.6, -back - .25, -back + .05, dark)
    for y in (9.6, 12.6, 15.6): box(-X, X, y - .06, y + .06, -back - .25, -back + .05, dark)
    for x in np.arange(-X + 2.5, X, 7.5): box(x - .35, x + .35, top, 24, -back + .1, -back + .7, conc, .04)
def roof():
    # 屋根、鉄骨、照明
    box(-X, X, 20, 20.2, -28.5, 14, mat('roof', '#38424c', .9)); tr = mat('truss', '#cfd6da', .5)
    for x in np.arange(-X + 1.2, X, 5):
        for y in (17.6, 19.4): pipe((x, y, -28), (x, y, 14), .09, tr)
        for i, z in enumerate(np.arange(-28, 14, 1.4)): pipe((x, 17.6 if i % 2 else 19.4, z), (x, 19.4 if i % 2 else 17.6, z + 1.4), .045, tr)
    lamp = mat('lamp', '#fff4e2', .5, 0, 100); dim = mat('dim', '#ffe9cf', .5, 0, 9)   # 客席の上は暗め、プールの上は明るめ
    for x in np.arange(-X + 3.7, X, 5):
        for z in np.arange(-24, 13, 4.6): box(x - .16, x + .16, 17.3, 17.36, z - 1.0, z + 1.0, lamp if z > -15 else dim); box(x - .22, x + .22, 17.37, 17.5, z - 1.05, z + 1.05, dark)
def pool():
    # 光の照り返しのための水面と、底
    w = mat('water', '#0f6fa6', .12); box(-3, X, -.3, -.12, -8, 14, w)
def deckobj():
    m = tiled(mat('deck', rough=.35), '#b9c3c6', '#a9b4b8', '#7d878b', .3); edge = tiled(mat('edge', rough=.3), '#1a68a8', '#1f74b8', '#c8d2d6', .15)
    box(-X, -3.25, -.6, .12, -17.02, 14, m); box(-3.25, X, -.6, .12, -17.02, -8.25, m); box(-3.25, -3, -.6, .125, -8.25, 14, edge); box(-3, X, -.6, .125, -8.25, -8, edge)
def tower():
    big, rest = [], []; top = grit(mat('grip', rough=.9), '#2a5f7f', '#3a7697', 1.1, '#17394e', 130, .5); conc2 = grit(mat('conc2', rough=.6), '#a9aeae', '#d4d7d5', 1.5, '#8e9392', 95, .22); red = mat('red', '#c4281c', .5)
    for y, x in [(10, 0), (7.5, -1.5), (5, -1.1), (3, -1.8)]:
        L = big if y == 10 else rest; L.append(box(-6.4, x, y - .26, y - .012, -1.35, 1.35, conc2, .03)); L.append(box(-6.36, x - .03, y - .014, y, -1.3, 1.3, top)); L.append(box(x - .09, x - .02, y, y + .004, -1.3, 1.3, white))
        L.append(box(-6.2, x - .5, y - .5, y - .26, -.95, -.6, conc2, .02)); L.append(box(-6.2, x - .5, y - .5, y - .26, .6, .95, conc2, .02))
        for z in (-1.27, 1.27):
            if z > 0 and y == 10: pass
            for h in (1.05, .7, .35): L.append(pipe((-6.3, y + h, z), (x - 1.0, y + h, z), .021 if h > 1 else .013, steel, 8))
            for px in np.arange(-6.3, x - .99, (x - 1 + 6.3) / 4): L.append(pipe((px, y, z), (px, y + 1.05, z), .019, steel, 8))
    for z in (-.8, .8): rest.append(box(-5.6, -4.5, -.1, 9.5, z - .22, z + .22, conc2, .04))
    # 後ろの階段
    st = mat('stair', '#8d979c', .5)
    for k, (a, b) in enumerate([(0, 3), (3, 5), (5, 7.5), (7.5, 10)]):
        s = 1 if k % 2 else -1; n = int((b - a) / .2)
        for i in range(n): u = i / n; z = s * (-1.1 + 2.2 * u); rest.append(box(-7.6, -6.5, a + (b - a) * u + .1, a + (b - a) * u + .14, z - .13, z + .13, st))
        for x in (-7.62, -6.48): rest.append(pipe((x, a + .1, s * -1.2), (x, b + .1, s * 1.2), .05, st, 6)); rest.append(pipe((x, a + 1.05, s * -1.2), (x, b + 1.05, s * 1.2), .022, steel, 6))
    for z in (-1.35, 1.35):
        for x in (-7.62, -6.48): rest.append(pipe((x, 0, z), (x, 11, z), .06, st, 6))
    return big, rest

stands(); roof(); pool(); deckobj(); BIG, REST = tower()
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = lin('#5d7f9f'); W.node_tree.nodes['Background'].inputs[1].default_value = .12
S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.max_bounces = 6; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .12; S.render.image_settings.file_format = 'PNG'
def hide(objs, h=True):
    for o in objs: o.hide_render = h
def lens(name, r):
    # レンズのぼけと光のにじみを、明るさを丸める前の値で計算する。明るい灯りが、写真のように丸くにじむ
    from scipy.signal import fftconvolve; from scipy.ndimage import gaussian_filter
    im = bpy.data.images.load(f'{out}/{name}.exr'); w, h = im.size; a = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(a); a = np.minimum(a.reshape(h, w, 4), 40); r = r * w; n = int(r) + 1; y, x = np.mgrid[-n:n + 1, -n:n + 1]; k = np.clip(r + .5 - np.hypot(x, y), 0, 1); k /= k.sum(); pad = 80
    for c_ in range(3):
        q = np.pad(a[..., c_], pad, mode='edge'); q = fftconvolve(q, k, mode='same'); hi = np.minimum(np.maximum(q - 1, 0), 12); q = q + gaussian_filter(hi, 9) * .05 + gaussian_filter(hi, 34) * .05; a[..., c_] = np.maximum(q, 0)[pad:-pad, pad:-pad]
    o = bpy.data.images.new(name + 'b', w, h, float_buffer=True); o.colorspace_settings.name = im.colorspace_settings.name; o.pixels.foreach_set(a.ravel()); S.render.image_settings.file_format = 'PNG'; o.save_render(f'{out}/{name}.png', scene=S)
def shot(name, w, h, loc, typ='PERSP', rot=(math.pi / 2, 0, 0), exr=False, **k):
    S.render.image_settings.file_format = 'OPEN_EXR' if exr else 'PNG'
    cd = bpy.data.cameras.new(name); cd.type = typ
    for a, b in k.items(): setattr(cd, a, b)
    o = bpy.data.objects.new(name, cd); o.location = loc; o.rotation_euler = rot; col.objects.link(o); S.camera = o; S.render.resolution_x = int(w * scale); S.render.resolution_y = int(h * scale); S.render.filepath = f'{out}/{name}.' + ('exr' if exr else 'png'); bpy.ops.render.render(write_still=True)
if what in ('plate', 'all'):
    # 観客席側の1枚。横44m・縦22mの板に貼る。目の位置は水面近くの高さ
    hide(BIG + REST); D_ = 25.; eye = (1.5, 3.2); shot('plate', 2048, 1024, B(eye[0], eye[1], D_ - 17), sensor_width=36, lens=36 * D_ / 44, shift_x=(0 - eye[0]) / 44, shift_y=(11 - eye[1]) / 44, clip_end=200, exr=True); lens('plate', .0022); hide(BIG + REST, False)
if what in ('env', 'all'):
    hide(BIG + REST); shot('env', 512, 256, B(2, 5, 1.5), 'PANO', exr=True, panorama_type='EQUIRECTANGULAR')
    im = bpy.data.images.load(f'{out}/env.exr'); a = np.array(im.pixels[:]).reshape(im.size[1], im.size[0], 4)[::-1, :, :3]; a = a[:a.shape[0] // 2 * 2].reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, 3).mean((1, 3)); Image.fromarray((np.clip(a / 24, 0, 1) ** .25 * 255).astype('u1')).save(f'{out}/env_hdr.png')   # 明るさを4乗根で8bitに詰める; hide(BIG + REST, False)
if what == 'pano':
    # 本人の目線で見回す会場。横からの画面には映らない、両端と手前の壁も作る。箱の内側に貼って使う
    sky = bpy.data.materials['sky']; band = bpy.data.materials['band']
    for x, s in ((-X, -1), (X, 1)):
        a, b = sorted((x, x + s * .3)); box(a, b, -.5, 9.6, -28.5, 14.3, wallm); box(a, b, 15.6, 21, -28.5, 14.3, wallm); box(a, b, 0, 1.3, -17, 14.3, wallm); g = sorted((x + s * .5, x + s * .6)); box(*g, 9.4, 15.8, -28.5, 14.3, sky)
        for z in np.arange(-28, 14.1, 3): box(a, b, 9.6, 15.6, z - .08, z + .08, dark)
        for y in (9.6, 12.6, 15.6): box(a, b, y - .07, y + .07, -28.5, 14.3, dark)
        q = sorted((x - s * .06, x)); box(*q, 2.2, 4.4, -16, 13, band)
    box(-X, X, -.5, 7.2, 14, 14.3, wallm); box(-X, X, 13.2, 21, 14, 14.3, wallm); box(-X, X, 7, 13.4, 14.5, 14.6, sky); box(-X, X, .9, 2.6, 13.94, 14, band)
    for x in np.arange(-X, X + .1, 2.5): box(x - .07, x + .07, 7.2, 13.2, 14, 14.2, dark)
    for y in (7.2, 10.2, 13.2): box(-X, X, y - .07, y + .07, 13.95, 14.2, dark)
    box(-3, X, -.6, .12, 11, 14, tiled(mat('deck3', rough=.35), '#b9c3c6', '#a9b4b8', '#7d878b', .3)); hide(BIG + REST)
    shot('pano', 3072, 1536, B(3, 6, 0), 'PANO', rot=(math.pi / 2, 0, -math.pi / 2), panorama_type='EQUIRECTANGULAR')
if what in ('deck', 'all'):
    ceil = [o for o in col.objects if o.location.length == 0 and o.data and len(o.data.vertices) and min(v.co.z for v in o.data.vertices) > 15]
    for o in ceil: o.visible_camera = False
    hide([o for o in REST if o.name.startswith('pipe')], False); o_ = BIG + REST
    for o in o_: o.visible_camera = False
    shot('deck', 2048, 838, (0, 8, 40), 'ORTHO', (0, 0, 0), ortho_scale=44, clip_end=100)
    for o in o_ + ceil: o.visible_camera = True
if what in ('set', 'all'):
    meta, blob = {}, b''
    for name, objs, size in (('big', BIG, 2048), ('rest', REST, 1024)):
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
        im = bpy.data.images.new(name, int(size * scale), int(size * scale), float_buffer=False)
        for m in o.data.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
        S.render.bake.use_pass_glossy = False if False else True; S.render.bake.margin = 6; S.render.bake.view_from = 'ACTIVE_CAMERA' if S.camera else 'ABOVE_SURFACE'
        bpy.ops.object.bake(type='COMBINED', pass_filter={'EMIT', 'DIRECT', 'INDIRECT', 'DIFFUSE'})
        im.filepath_raw = f'{out}/{name}.png'; im.file_format = 'PNG'; im.save()
        me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data; vs = {}; P_, U_, I_ = [], [], []
        for t in me.loop_triangles:
            for l in t.loops:
                q = me.vertices[me.loops[l].vertex_index].co; a = uv[l].uv; k = (round(q.x, 4), round(q.z, 4), round(-q.y, 4), round(a.x, 4), round(a.y, 4))
                if k not in vs: vs[k] = len(vs); P_.append(k[:3]); U_.append(k[3:])
                I_.append(vs[k])
        s = {'n': len(P_), 'i': len(I_), 'at': len(blob)}; blob += np.array(P_, '<f4').tobytes() + np.array(U_, '<f4').tobytes() + np.array(I_, '<u4').tobytes(); meta[name] = s; print(name, s)
    open(out + '/set.bin', 'wb').write(blob); json.dump(meta, open(out + '/set.json', 'w'))
print('OK')
