# Carves the hills in Blender. python tools/peaks/make.py <field folder from field.mjs> <public/peaks> [hills|ghats|stones|all] [picture folder]
# The path, the top and every slope a person can walk keep the heights of the game to the centimetre; only the faces nobody can stand on are
# broken into ledges, blocks and cracks. The fine carving is then baked into pictures and the shape is thinned out for each quality level.
import sys, os, json, struct, math
import numpy as np, bpy, bmesh
from PIL import Image, ImageFile; ImageFile.MAXBLOCK = 1 << 24
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
IN, OUT, WHAT, PIC = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else 'all'), (sys.argv[4] if len(sys.argv) > 4 else None)
os.makedirs(OUT, exist_ok=True)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
TAB = np.random.default_rng(5).random((64, 64, 64)).astype(np.float32)
def noise(p): return map_coordinates(TAB, (p % 64).T, order=1, mode='grid-wrap')
def fbm(p, o=4):
    s, a = 0, .5
    for i in range(o): s = s + a * noise(p); p = p * 2.03 + 7.1; a *= .5
    return s
def blocks(p, size, seed):  # split rock: how far a point is from the nearest joint, and a level for each block
    R = np.random.default_rng(seed); lo, hi = p.min(0) - size, p.max(0) + size; n = int(np.prod((hi - lo) / size)); q = R.random((n, 3)) * (hi - lo) + lo; t = cKDTree(q * [1, 1.5, 1]); d, i = t.query(p * [1, 1.5, 1], 2, workers=-1); return (d[:, 1] - d[:, 0]) / size, R.random(n)[i[:, 0]]
def clean(): bpy.ops.wm.read_factory_settings(use_empty=True)
# Blender is z-up: game (x, y, z) is Blender (x, -z, y).
def mesh(name, v, f):
    m = bpy.data.meshes.new(name); w = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); m.from_pydata(w.tolist(), [], f.tolist()); m.update(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool)); return o
def verts(o):
    m = o.data; v = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def tris(o): m = o.data; m.calc_loop_triangles(); t = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('vertices', t); return t.reshape(-1, 3)
def grid_faces(nx, nz, keep):
    i = np.arange((nz - 1) * nx).reshape(nz - 1, nx)[:, :-1].ravel(); q = np.stack([i, i + nx, i + nx + 1, i + 1], 1); return q[keep[q].all(1)]
def compact(v, f, *more):
    u, inv = np.unique(f, return_inverse=True); return (v[u], inv.reshape(f.shape), *[m[u] for m in more])
def thin(o, count, weight=None):
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); k = len(tris(c)); m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, count / k); m.use_collapse_triangulate = True
    if weight is not None:
        g = c.vertex_groups.new(name='w')
        for lv in range(11): g.add(np.nonzero(np.round(weight * 10) == lv)[0].tolist(), lv / 10, 'REPLACE')
        m.vertex_group = 'w'; m.invert_vertex_group = True; m.vertex_group_factor = .12
    bpy.context.view_layer.objects.active = c; c.select_set(True); bpy.ops.object.modifier_apply(modifier='d'); c.select_set(False); return c
# File: count of vertices and triangles, the box, then positions as 16-bit steps inside the box, then indices.
def save(path, v, t):
    lo, hi = v.min(0), v.max(0); q = np.round((v - lo) / (hi - lo) * 65535).astype('<u2'); assert len(v) < 65536
    with open(path, 'wb') as f: f.write(struct.pack('<2I6f', len(v), len(t), *lo, *(hi - lo))); f.write(q.tobytes()); f.write(t.astype('<u2').tobytes())
    print(os.path.basename(path), len(v), 'points', len(t), 'triangles', os.path.getsize(path) // 1024, 'KB', flush=True)
def planar(o, x0, z0, w, d):
    v = verts(o); uv = o.data.uv_layers.new(name='uv'); l = np.empty(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', l); p = v[l]; uv.data.foreach_set('uv', np.stack([(p[:, 0] - x0) / w, 1 - (p[:, 2] - z0) / d], 1).ravel())
def paint(o, name, c): a = o.data.color_attributes.new(name, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).ravel())
def material(name, attr=None, image=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial')
    if attr: e = t.nodes.new('ShaderNodeEmission'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = attr; t.links.new(a.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], out.inputs[0])
    else: b = t.nodes.new('ShaderNodeBsdfDiffuse'); t.links.new(b.outputs[0], out.inputs[0])
    if image: i = t.nodes.new('ShaderNodeTexImage'); i.image = image; t.nodes.active = i
    return m
def bake(hi, lo, kind, size, samples=1, attr=None, reach=1.2):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = False; img = bpy.data.images.new('b', size, size, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    hi.data.materials.clear(); hi.data.materials.append(material('h', attr)); lo.data.materials.clear(); lo.data.materials.append(material('l', None, img)); bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = 7
    kw = dict(normal_space='OBJECT', normal_r='POS_X', normal_g='POS_Z', normal_b='NEG_Y') if kind == 'NORMAL' else {}
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=reach, max_ray_distance=reach * 2.5, margin=6, **kw); a = np.array(img.pixels[:]).reshape(size, size, 4)[::-1, :, :3]; bpy.data.images.remove(img); return a
def shade(o, samples, dist):  # how much sky each point of the carving sees, kept on its points
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.world = s.world or bpy.data.worlds.new('w'); s.world.light_settings.distance = dist; o.data.materials.clear(); o.data.materials.append(material('a')); a = o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
def fill(n, *more): bad = np.linalg.norm(n * 2 - 1, axis=-1) < .6; bad |= n.sum(-1) < .05; i = distance_transform_edt(bad, return_distances=False, return_indices=True); return [a[i[0], i[1]] for a in (n, *more)]
def picture(path, a, q=88): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=q, subsampling=0, optimize=True); print(os.path.basename(path), os.path.getsize(path) // 1024, 'KB', flush=True)
def half(path, src, n, q=86): Image.open(src).resize((n, n), Image.LANCZOS).save(path, quality=q, subsampling=0, optimize=True)

def hill(p):
    clean(); A = np.fromfile(f"{IN}/{p['id']}.f32", '<f4').reshape(p['nz'], p['nx'], 4); K = 2; nx, nz = (p['nx'] - 1) * K + 1, (p['nz'] - 1) * K + 1; S = p['S'] / K
    J, I = np.meshgrid(np.arange(nz) / K, np.arange(nx) / K, indexing='ij'); up = lambda a, o=1: map_coordinates(a, [J, I], order=o, mode='nearest')
    H, D, W, Q = up(A[..., 0], 3), up(A[..., 1]), up(gaussian_filter(A[..., 2], 1.2)), up(A[..., 3]); X, Z = p['x0'] + np.arange(nx) * S, p['z0'] + np.arange(nz) * S; X, Z = np.meshgrid(X, Z)
    gz, gx = np.gradient(H, S); steep = np.hypot(gx, gz); N = np.stack([-gx, np.ones_like(H), -gz], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
    top = np.hypot(X - p['x'], Z - p['z']); free = ss(2.3, 4.2, D) * ss(p['flat'] + .6, p['flat'] + 2.4, top) * (1 - ss(.35, .9, W)) * ss(.98, .84, Q); w = (free * ss(.45, .95, steep)).ravel()
    P = np.stack([X, H, Z], -1).reshape(-1, 3); warp = np.stack([fbm(P * .16 + k * 9, 3) for k in range(3)], 1) - .45
    e1, l1 = blocks(P + warp * 3, 4.4, p['seed']); e2, l2 = blocks(P + warp * 2, 1.5, p['seed'] + 1); ly = P[:, 1] + warp[:, 1] * 6 + P[:, 0] * .12; st = (ly / 2.6) % 1; ledge = ss(0, .75, st) * ss(1, .86, st)
    d = (l1 - .35) * 1.5 * ss(.02, .16, e1) + (l2 - .5) * .42 * ss(.02, .2, e2) - .35 * (1 - ss(0, .12, e1)) + (ledge - .45) * .75 + (fbm(P * .9, 4) - .45) * .5
    small = (fbm(P * 2.3, 3) - .45) * .10 * (1 - w) * ss(1.2, 2.4, D).ravel(); V = P + N.reshape(-1, 3) * (d * w + small)[:, None]
    fall = None
    if p.get('fall') is not None:  # a gully for the waterfall, and the line the water takes down it
        a = math.radians(p['fall']); ca, sa = math.cos(a), math.sin(a); al = (P[:, 0] - p['x']) * ca + (P[:, 2] - p['z']) * sa; ac = np.abs(-(P[:, 0] - p['x']) * sa + (P[:, 2] - p['z']) * ca + 1.1 * np.sin(al * .34)); g = ss(3.4, .9, ac) * ss(4, 9, al); V[:, 1] -= g * 1.5 * ss(.3, .8, steep).ravel(); wall = g
        t = cKDTree(V[:, [0, 2]]); fall = []
        for s_ in np.arange(8, p['rx'] * 1.0, 1.1):
            o = -1.1 * math.sin(s_ * .34); cx, cz = p['x'] + ca * s_ - sa * o, p['z'] + sa * s_ + ca * o; fall.append([round(cx, 2), round(float(V[t.query_ball_point([cx, cz], .55), 1].max()), 2), round(cz, 2)])
            if fall[-1][1] < p['base'] + .5: break
    V[:, 1] -= ss(1.0, 1.05, Q).ravel() * .7; keep = (Q < 1.06).ravel(); F = grid_faces(nx, nz, keep)
    rock = np.clip(w * 1.15 + .25 * (fbm(P * .35, 3) - .45) * ss(.3, .7, steep).ravel(), 0, 1); rock = np.maximum(rock, .85 * (ss(p['flat'] + 1.6, p['flat'] - .8, top + 1.6 * (fbm(P * .6, 3).reshape(top.shape) - .45))).ravel()); path = ss(1.9, 1.15, D + (fbm(P * 1.1, 2).reshape(D.shape) - .4) * .7).ravel() * (1 - .9 * ss(p['flat'] - .5, p['flat'] - 2, top).ravel())
    wet = ss(.50, .62, fbm(np.stack([P[:, 0] * .5, P[:, 1] * .03, P[:, 2] * .5], 1), 3)) * w
    V, F, C, safe = compact(V, F, np.stack([rock, path, wet], 1), np.maximum(ss(3.2, 2.2, D), ss(p['flat'] + 2, p['flat'] + .5, top)).ravel()); hi = mesh('hi', V, F); paint(hi, 'mask', C); base = thin(hi, 90000); L = {}
    road = np.array([q[:3] for q in p['trail'][::2]])
    def off(o):  # how far the thinned path is from the real one, in centimetres
        from mathutils.bvhtree import BVHTree; b = BVHTree.FromPolygons(verts(o).tolist(), tris(o).tolist()); e = [abs(b.ray_cast((x + a, 90, z + c), (0, -1, 0))[0][1] - y) for x, z, y in road for a, c in ((0, 0),)]; return f'path off by {np.mean(e) * 100:.1f} cm, at most {max(e) * 100:.0f} cm'
    for k, n in (('hi', 22000), ('mid', 11000), ('lo', 5000)): L[k] = thin(base, n); save(f"{OUT}/{p['id']}-{k}.bin", verts(L[k]), tris(L[k])); print(k, off(L[k]))
    lo = L['mid']; x0, z0, wd, dp = p['x0'], p['z0'], (p['nx'] - 1) * p['S'], (p['nz'] - 1) * p['S']; planar(lo, x0, z0, wd, dp); n = bake(hi, lo, 'NORMAL', 1024); [setattr(o, 'hide_render', o not in (hi,)) for o in bpy.data.objects]; shade(hi, 32, 7); lo.hide_render = False; ao = bake(hi, lo, 'EMIT', 1024, 1, 'ao'); m = bake(hi, lo, 'EMIT', 512, 1, 'mask'); n, ao = fill(n, ao)
    f = f"{OUT}/{p['id']}"; picture(f + '-n.jpg', np.stack([n[..., 0], ao[..., 0], n[..., 2]], -1)); half(f + '-n-s.jpg', f + '-n.jpg', 512); picture(f + '-m.jpg', m); half(f + '-m-s.jpg', f + '-m.jpg', 256)
    json.dump({'x0': x0, 'z0': z0, 'w': wd, 'd': dp, 'fall': fall}, open(f + '.json', 'w'))
    if PIC: bpy.ops.wm.save_as_mainfile(filepath=f"{PIC}/{p['id']}.blend")

def ghats():  # the blue hills behind everything: nobody goes there, so they are only ever seen from far away
    clean(); S = 4; X, Z = np.meshgrid(np.arange(-620, 621, S), np.arange(-560, 561, S)); P = np.stack([X, np.zeros_like(X), Z], -1).reshape(-1, 3) * 1.0; dx, dz = np.maximum(np.abs(X) - 285, 0), np.maximum(np.abs(Z) - 225, 0); d = np.where((dx > 0) & (dz > 0), np.hypot(dx, dz), np.maximum(dx, dz)); a = np.arctan2(Z / .8, X)
    ring = np.stack([np.cos(a) * 2.1 + 9, np.sin(a) * 2.1 + 9, 0 * a], -1).reshape(-1, 3); tall = 88 + 110 * ss(.28, .68, fbm(ring, 3)).reshape(X.shape); q = P * .0085 + 20; q = q + (fbm(P * .006 + 3, 3)[:, None] - .45) * .9; r = np.zeros(len(P)); amp, pw = .55, 1
    for o in range(5): n = 1 - np.abs(noise(q) * 2 - 1); n = n * n * pw; r += n * amp; pw = np.clip(n * 1.6, 0, 1); q = q * 2.07 + 5.3; amp *= .5
    env = ss(8, 150, d) * (1 - .55 * ss(190, 330, d)); H = 4 + env * tall * (.30 + .95 * r.reshape(X.shape)); R = np.random.default_rng(9)
    for rnd in range(3):  # rain: drops run down, carry soil from where they are fast and leave it where they are slow
        n = 60000; x, z = R.random(n) * (H.shape[1] - 3) + 1, R.random(n) * (H.shape[0] - 3) + 1; vx = vz = np.zeros(n); sed = np.zeros(n); sp = np.ones(n); wt = np.ones(n); gzf, gxf = np.gradient(gaussian_filter(H, .6)); h0 = map_coordinates(H, [z, x], order=1)
        for k in range(46): gx, gz = map_coordinates(gxf, [z, x], order=1), map_coordinates(gzf, [z, x], order=1); vx, vz = vx * .35 - gx * .65, vz * .35 - gz * .65; l = np.hypot(vx, vz) + 1e-6; nx_, nz_ = np.clip(x + vx / l, 1, H.shape[1] - 2), np.clip(z + vz / l, 1, H.shape[0] - 2); h1 = map_coordinates(H, [nz_, nx_], order=1); dh = h1 - h0; cap = np.maximum(-dh, .02) * sp * wt * 1.6; put = np.where(dh > 0, np.minimum(dh, sed), (sed - cap) * np.where(sed > cap, .3, .22)); put = np.maximum(put, np.minimum(dh, 0)); put = np.clip(put, -.5, .5); H += np.clip(np.bincount(np.round(z).astype(int) * H.shape[1] + np.round(x).astype(int), put * .5, H.size), -.35, .35).reshape(H.shape); sed = np.maximum(0, sed - put); sp = np.sqrt(np.clip(sp * sp - dh * .5, 0, 9)); wt *= .975; x, z, h0 = nx_, nz_, h1
        H = gaussian_filter(H, .45)
    H = np.where(H > 70, 70 + 95 * np.tanh((H - 70) / 95), H); H = np.where(d <= 8, 4, H); gz, gx = np.gradient(H, S); steep = np.hypot(gx, gz); K = 2; sh = ((H.shape[0] - 1) * K + 1, (H.shape[1] - 1) * K + 1); J, I = np.meshgrid(np.arange(sh[0]) / K, np.arange(sh[1]) / K, indexing='ij'); U = lambda b, o=3: map_coordinates(b, [J, I], order=o); h, x, z, s2, dd = U(H), U(X * 1., 1), U(Z * 1., 1), U(steep, 1), U(d, 1); p3 = np.stack([x, h, z], -1).reshape(-1, 3)
    cliff = ss(1.0, 1.45, s2 + .7 * (fbm(p3 * .03, 3).reshape(h.shape) - .45)) * ss(38, 70, h); e, lv = blocks(p3 * [1, 0, 1] + 0, 7.5, 3); crown = np.sqrt(np.clip(e, 0, 1)).reshape(h.shape) * (1 - cliff); h2 = h + crown * (3.2 + 1.6 * lv.reshape(h.shape)) + cliff * 7 * (fbm(p3 * [.1, .22, .1], 4).reshape(h.shape) - .45)
    grass = ss(.55, .70, fbm(p3 * .012 + 4, 3).reshape(h.shape) + .15 * ss(60, 130, h)) * (1 - cliff); tint = lv.reshape(h.shape); G = np.stack([.030 + .030 * tint, .070 + .050 * tint, .018 + .012 * tint], -1); G = G * (.35 + .9 * crown)[..., None]; Y = np.array([.17, .20, .06]) * (.8 + .4 * fbm(p3 * .2, 3).reshape(h.shape))[..., None]; C = G * (1 - grass[..., None]) + Y * grass[..., None]; B = np.array([.16, .145, .125]) * (.55 + .9 * fbm(p3 * [.25, .6, .25], 4).reshape(h.shape))[..., None]; C = C * (1 - cliff[..., None]) + B * cliff[..., None]
    v = np.stack([x, h2, z], -1).reshape(-1, 3); vb = np.stack([x, h, z], -1).reshape(-1, 3); nz_, nx_ = sh; out = (dd > 16).ravel() & (dd < 312).ravel(); F = grid_faces(nx_, nz_, out); v1, F1, c1 = compact(v, F, C.reshape(-1, 3)); hi = mesh('hi', v1, F1); paint(hi, 'col', c1); vb1, _ = compact(vb, F); b0 = mesh('b0', vb1 + [0, 1.6, 0], F1); base = thin(b0, 120000); L = {}
    print('ghats', len(tris(b0)), len(tris(base)), verts(b0).min(0), verts(b0).max(0), np.isnan(h2).sum(), flush=True)
    for k, n in (('hi', 20000), ('mid', 11000), ('lo', 6000)): L[k] = thin(base, n); save(f'{OUT}/ghats-{k}.bin', verts(L[k]), tris(L[k]))
    lo = L['mid']; planar(lo, -620, -560, 1240, 1120); n = bake(hi, lo, 'NORMAL', 2048, reach=7); bpy.context.scene.world.light_settings.distance = 40; col = bake(hi, lo, 'EMIT', 2048, 1, 'col', reach=7); n, col = fill(n, col); picture(OUT + '/ghats-n.jpg', np.stack([n[..., 0], n[..., 1], n[..., 2]], -1), 82); picture(OUT + '/ghats-c.jpg', np.clip(col, 0, 1) ** (1 / 2.2), 84)
    for k in 'nc': half(f'{OUT}/ghats-{k}-s.jpg', f'{OUT}/ghats-{k}.jpg', 1024, 80)

def stones():  # three boulders, and the picture of granite that covers every face
    for s in range(3):
        clean(); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1); o = bpy.context.object; v = verts(o); R = np.random.default_rng(40 + s); v = v * [1.15, .82, .95]; v += v * ((fbm(v * 1.1 + s * 9 + 20, 3) - .45) * .9)[:, None]
        for i in range(13): n = R.normal(size=3); n /= np.linalg.norm(n); k = v @ n; c = np.quantile(k, .84 + R.random() * .12); v -= n * (np.maximum(k - c, 0) * .88)[:, None]
        v += v * ((fbm(v * 5 + 20, 3) - .45) * .10)[:, None]; v[:, 1] = np.maximum(v[:, 1], -.45); o.data.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel()); o.data.update()
        for k, n in (('hi', 420), ('lo', 90)): t = thin(o, n); save(f'{OUT}/stone{s}-{k}.bin', verts(t), tris(t))
    N = 512; R = np.random.default_rng(2); fy, fx = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N), indexing='ij'); f = np.hypot(fx, fy) + 1e-9
    def field(pw, lo, hi): a = np.fft.ifft2(np.fft.fft2(R.normal(size=(N, N))) * np.where((f > lo) & (f < hi), f ** -pw, 0)).real; return (a - a.mean()) / a.std()
    q = R.random((60, 2)); q = np.concatenate([q + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); yy, xx = np.meshgrid(np.arange(N) / N, np.arange(N) / N, indexing='ij'); pt = np.stack([xx + .012 * field(1.8, 1 / 400, .05), yy + .012 * field(1.8, 1 / 400, .05)], -1).reshape(-1, 2); dd, _ = cKDTree(q).query(pt, 2); crack = ss(.018, .0, (dd[:, 1] - dd[:, 0]).reshape(N, N)) * ss(-.3, .8, field(1.5, 1 / 400, .02))
    big, mid, grit = field(1.7, 1 / 600, .06), field(1.1, .01, .2), field(.1, .1, .5); h = big * 2.2 + mid * 1.0 + grit * .22 - crack * 7; gy, gx = np.gradient(np.pad(h, 1, mode='wrap')); gy, gx = gy[1:-1, 1:-1], gx[1:-1, 1:-1]; l = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1.6); lum = .52 + .10 * big + .07 * mid + .075 * grit - .30 * crack; lum += .22 * ss(1.1, 1.5, field(1.3, .012, .12)); picture(OUT + '/granite.jpg', np.stack([-gx * l * .5 + .5, -gy * l * .5 + .5, lum], -1), 90); half(OUT + '/granite-s.jpg', OUT + '/granite.jpg', 256, 90)

if WHAT in ('stones', 'all'): stones()
if WHAT in ('ghats', 'all'): ghats()
if WHAT in ('hills', 'all') or WHAT in ('karimpara', 'pulimala'):
    for p in json.load(open(IN + '/peaks.json')):
        if WHAT in ('hills', 'all', p['id']): hill(p)
