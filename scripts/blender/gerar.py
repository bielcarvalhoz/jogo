"""Gera public/models/campus/predios.glb.gz e scripts/campus/modelos.json a partir de predios.py.
Uso: python3 -m pip install bpy && python3 scripts/blender/gerar.py [--blend saida.blend] [--glb saida.glb] [--so b3,b5]"""
import gzip, json, os, struct, sys, time
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI); RAIZ = os.path.join(AQUI, '..', '..')
import bpy
from malha import assar_oclusao, area
import predios

T0 = time.time(); arg = lambda n: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else None
malhas = predios.todos()
if arg('--so'): malhas = [m for m in malhas if m.nome in arg('--so').split(',')]
assar_oclusao(malhas)

lin = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
ESC = 1 / 64   # posições em 1/64 m a partir do centro de cada prédio
nos, meshes, acc, views, bins, off = [], [], [], [], [], 0
def view(b, alvo, passo=None):
    global off
    while len(b) % 4: b += b'\0'
    views.append(dict(buffer=0, byteOffset=off, byteLength=len(b), target=alvo, **({'byteStride': passo} if passo else {}))); bins.append(b); off += len(b); return len(views) - 1
for m in malhas:
    lo = [min(p[k] for p in m.v) for k in range(3)]; hi = [max(p[k] for p in m.v) for k in range(3)]; c = [round((lo[k] + hi[k]) / 2, 2) for k in range(3)]
    q = [[round((p[k] - c[k]) / ESC) for k in range(3)] for p in m.v]; n = len(q)
    vp = view(b''.join(struct.pack('<hhhh', *p, 0) for p in q), 34962, 8)
    vn = view(b''.join(struct.pack('<bbbb', *[round(k * 127) for k in v], 0) for v in m.n), 34962, 4)
    vc = view(b''.join(struct.pack('<HHHH', *[round(lin(k) * 65535) for k in v], 65535) for v in m.c), 34962, 8)
    ix = [i for t in m.f for i in t]; fmt, tp = ('<%dH', 5123) if n < 65536 else ('<%dI', 5125); vi = view(struct.pack(fmt % len(ix), *ix), 34963); a = len(acc)
    acc += [dict(bufferView=vp, componentType=5122, count=n, type='VEC3', min=[min(p[k] for p in q) for k in range(3)], max=[max(p[k] for p in q) for k in range(3)]),
            dict(bufferView=vn, componentType=5120, normalized=True, count=n, type='VEC3'), dict(bufferView=vc, componentType=5123, normalized=True, count=n, type='VEC4'),
            dict(bufferView=vi, componentType=tp, count=len(ix), type='SCALAR')]
    meshes.append(dict(name=m.nome, primitives=[dict(attributes=dict(POSITION=a, NORMAL=a + 1, COLOR_0=a + 2), indices=a + 3, material=0)]))
    nos.append(dict(name=m.nome, mesh=len(meshes) - 1, translation=c, scale=[ESC] * 3))
g = dict(asset=dict(version='2.0', generator='scripts/blender/gerar.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(nos))))],
         nodes=nos, meshes=meshes, materials=[dict(name='predios', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.8))], accessors=acc, bufferViews=views, buffers=[dict(byteLength=off)])
j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = b''.join(bins)
saida = os.path.join(RAIZ, 'public/models/campus'); os.makedirs(saida, exist_ok=True)
# comprimido no arquivo: a hospedagem não comprime .glb (o jogo abre com DecompressionStream)
glb = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b
with open(os.path.join(saida, 'predios.glb.gz'), 'wb') as f: f.write(gzip.compress(glb, 9, mtime=0))
if arg('--glb'): open(arg('--glb'), 'wb').write(glb)
# volumes para colisão, servidor e contornos: [[x, z], ...] em metros locais e o topo em altitude
if not arg('--so'):
    R = lambda r: [[round(x, 2), round(z, 2)] for x, z in (r if area(r) > 0 else r[::-1])]
    # planta: contorno no chão; ausente = a planta oficial continua valendo
    J = {}
    for m in malhas:
        J[m.nome] = {} if m.planta is False else dict(planta=[R(m.planta or m.solidos[0][0])] + ([R(m.furo)[::-1]] if hasattr(m, 'furo') else []))
        J[m.nome]['solidos'] = [dict(anel=R(t[0]), topo=round(t[1], 2), borda=(t[2] if len(t) > 2 else 0)) for t in m.solidos]
    with open(os.path.join(RAIZ, 'scripts/campus/modelos.json'), 'w') as f: f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in J.items()) + '\n}\n')
print(f'{len(malhas)} prédios, {sum(len(m.v) for m in malhas)} vértices, {sum(len(m.f) for m in malhas)} triângulos, {(28 + len(j) + len(b)) / 1e6:.2f} MB, {time.time() - T0:.0f} s')
print(' '.join(f'{m.nome}:{len(m.f)}' for m in sorted(malhas, key=lambda m: -len(m.f))))
if arg('--blend'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat = bpy.data.materials.new('predios'); mat.use_nodes = True; nt = mat.node_tree; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Cor'; nt.links.new(at.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    for m in malhas:
        me = bpy.data.meshes.new(m.nome); me.from_pydata([(x, -z, y - 725) for x, y, z in m.v], [], m.f); ca = me.color_attributes.new('Cor', 'BYTE_COLOR', 'POINT')
        for i, c in enumerate(m.c): ca.data[i].color_srgb = (*c, 1)
        me.materials.append(mat); bpy.context.collection.objects.link(bpy.data.objects.new(m.nome, me))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(arg('--blend')))
