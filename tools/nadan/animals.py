# The animals of the villages, modelled in Blender: python tools/nadan/animals.py <public/nadan>
# Each is a few soft shapes joined into one skin, smoothed, shaded by how much sky each point sees, and thinned to two sizes.
# File: counts, box, 16-bit positions, then red, green, blue and part for each point, then triangles. part: 0 body, 1 head and neck, 2 tail.
import sys, os, struct, math
import numpy as np, bpy
from mathutils import Vector
from scipy.spatial import cKDTree
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
# A piece: (from, to, radius there, radius here, colour, part). Points are x right, y up, z forward, in metres.
def both(*p): return [p, tuple((-q[0], *q[1:]) if isinstance(q, tuple) and len(q) == 3 and i < 2 else q for i, q in enumerate(p))]
W, BR, BK, HN, PK, GR = (.80, .74, .64), (.36, .17, .075), (.045, .036, .03), (.16, .13, .10), (.55, .30, .24), (.30, .28, .25)
def cow(c, d):
    L = [((0, 1.02, -.52), (0, 1.0, .42), .31, .29, c, 0), ((0, .93, -.1), (0, .9, .2), .33, .31, c, 0), ((0, 1.22, .38), (0, 1.2, .52), .15, .13, c, 0), ((0, 1.08, .5), (0, 1.3, .86), .20, .15, c, 1), ((0, 1.34, .88), (0, 1.16, 1.2), .135, .085, c, 1), ((0, 1.15, 1.2), (0, 1.13, 1.25), .088, .08, d, 1), ((0, .98, .5), (0, .78, .56), .09, .035, c, 1), ((0, 1.2, -.78), (0, .72, -.88), .035, .025, c, 2), ((0, .7, -.88), (0, .52, -.89), .05, .03, BK, 2), ((0, .68, -.38), (0, .64, -.3), .10, .08, PK, 0)]
    for a in both((.07, 1.42, .87), (.13, 1.64, .93), .03, .012, HN, 1) + both((.13, 1.34, .84), (.30, 1.30, .80), .045, .03, c, 1) + both((.105, 1.33, 1.0), (.112, 1.335, 1.01), .022, .02, BK, 1): L.append(a)
    for z, k in ((.36, 0), (-.56, 1)): L += both((.17, .84, z), (.17, .46, z + (.03 if k else 0)), .12, .065, c, 0) + both((.17, .46, z + (.03 if k else 0)), (.17, .08, z - .02), .058, .045, c, 0) + both((.17, .06, z - .02), (.17, .03, z), .06, .06, BK, 0)
    return L
def goat(c, d):
    L = [((0, .56, -.25), (0, .56, .22), .165, .15, c, 0), ((0, .6, .24), (0, .82, .38), .10, .07, c, 1), ((0, .84, .39), (0, .74, .56), .07, .042, d, 1), ((0, .68, .53), (0, .6, .52), .014, .006, d, 1), ((0, .66, -.36), (0, .76, -.42), .035, .02, d, 2)]
    L += both((.03, .9, .37), (.06, 1.02, .29), .018, .007, HN, 1) + both((.06, .84, .37), (.14, .74, .36), .026, .018, d, 1)
    for z in (.2, -.24): L += both((.085, .48, z), (.085, .24, z), .055, .03, c, 0) + both((.085, .24, z), (.085, .03, z), .027, .024, d, 0)
    return L
def dog(c, d):
    L = [((0, .46, -.24), (0, .48, .18), .105, .125, c, 0), ((0, .52, .22), (0, .68, .34), .085, .07, c, 1), ((0, .7, .36), (0, .67, .44), .078, .06, c, 1), ((0, .655, .46), (0, .64, .55), .042, .028, d, 1), ((0, .52, -.33), (0, .68, -.46), .028, .016, c, 2)]
    L += both((.05, .76, .34), (.065, .85, .33), .028, .008, c, 1)
    for z in (.15, -.22): L += both((.065, .42, z), (.065, .2, z + .01), .048, .026, c, 0) + both((.065, .2, z + .01), (.065, .03, z + .01), .024, .026, d, 0)
    return L
Y = (.62, .36, .05); R = (.60, .035, .02)
def hen(c, d): return [((0, .20, -.05), (0, .22, .05), .085, .078, c, 0), ((0, .25, .07), (0, .35, .10), .05, .032, d, 1), ((0, .37, .115), (0, .37, .12), .034, .03, d, 1), ((0, .365, .15), (0, .36, .175), .012, .005, Y, 1), ((0, .405, .10), (0, .41, .125), .016, .014, R, 1), ((0, .335, .145), (0, .325, .147), .011, .01, R, 1), ((0, .24, -.10), (0, .36, -.19), .05, .02, d, 2)] + both((.035, .14, 0), (.035, .02, .01), .011, .009, Y, 0) + both((.035, .012, 0), (.035, .012, .045), .01, .007, Y, 0) + both((.07, .22, .02), (.065, .20, -.10), .03, .015, d, 0)
def duck(c, d): return [((0, .10, -.09), (0, .11, .07), .085, .08, c, 0), ((0, .14, .10), (0, .26, .13), .04, .03, c, 1), ((0, .28, .145), (0, .28, .15), .038, .036, d, 1), ((0, .27, .18), (0, .262, .23), .018, .014, Y, 1), ((0, .14, -.15), (0, .18, -.21), .045, .012, c, 2)] + both((.065, .13, .03), (.06, .12, -.11), .035, .018, c, 0)
def egret(c, d): return [((0, .42, -.10), (0, .46, .06), .065, .06, c, 0), ((0, .48, .08), (0, .60, .05), .032, .022, c, 1), ((0, .60, .05), (0, .73, .11), .02, .018, c, 1), ((0, .745, .125), (0, .745, .14), .027, .022, c, 1), ((0, .742, .15), (0, .735, .24), .010, .004, Y, 1), ((0, .40, -.15), (0, .33, -.25), .035, .01, c, 2)] + both((.022, .36, 0), (.022, .18, .01), .010, .008, BK, 0) + both((.022, .18, .01), (.022, .0, -.01), .008, .008, BK, 0)
WH = (.86, .85, .80)
ALL = {'cow': (cow(BR, BK), 900, 260, .022), 'cow2': (cow(W, GR), 900, 260, .022), 'goat': (goat(BK, (.10, .08, .07)), 640, 200, .012), 'goat2': (goat((.62, .50, .36), (.40, .27, .17)), 640, 200, .012), 'dog': (dog((.48, .29, .13), (.30, .17, .08)), 560, 170, .010), 'hen': (hen((.34, .13, .04), (.45, .20, .05)), 420, 110, .0062), 'cock': (hen((.10, .05, .03), (.52, .14, .03)), 420, 110, .0062), 'duck': (duck(WH, WH), 320, 90, .0065), 'duck2': (duck((.28, .19, .11), (.05, .10, .06)), 320, 90, .0065), 'egret': (egret(WH, WH), 320, 90, .0052)}
def piece(a, b, r0, r1):
    A, B = Vector((a[0], -a[2], a[1])), Vector((b[0], -b[2], b[1])); d = B - A; l = d.length
    for p, r in ((A, r0), (B, r1)): bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=r, location=p)
    bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=r0, radius2=r1, depth=l, location=(A + B) / 2, rotation=d.to_track_quat('Z', 'Y').to_euler())
for name, (L, hi, lo, vox) in ALL.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for p in L: piece(*p[:4])
    bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]; bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for kind, kw in (('REMESH', dict(mode='VOXEL', voxel_size=vox)), ('SMOOTH', dict(factor=.5, iterations=5))):
        m = o.modifiers.new('m', kind)
        for k, v in kw.items(): setattr(m, k, v)
        bpy.ops.object.modifier_apply(modifier='m')
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 24; S.world = bpy.data.worlds.new('w'); S.world.light_settings.distance = .6; bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0)); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    a = o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; mt = bpy.data.materials.new('x'); o.data.materials.clear(); o.data.materials.append(mt); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); n = len(o.data.vertices); ao = np.empty(n * 4); o.data.color_attributes['ao'].data.foreach_get('color', ao); ao = ao.reshape(-1, 4)[:, 0]; V0 = np.array([v.co for v in o.data.vertices]); near = cKDTree(V0)
    A = np.array([p[0] for p in L]); B = np.array([p[1] for p in L]); r0, r1 = np.array([p[2] for p in L]), np.array([p[3] for p in L]); col = np.array([p[4] for p in L]); part = np.array([p[5] for p in L]); D = B - A; LL = (D ** 2).sum(1) + 1e-9
    for k, cnt in (('hi', hi), ('lo', lo)):
        c = o.copy(); c.data = o.data.copy(); S.collection.objects.link(c); m = c.modifiers.new('d', 'DECIMATE'); c.data.calc_loop_triangles(); m.ratio = cnt / len(c.data.loop_triangles); m.use_collapse_triangulate = True; bpy.ops.object.select_all(action='DESELECT'); c.select_set(True); bpy.context.view_layer.objects.active = c; bpy.ops.object.modifier_apply(modifier='d'); c.data.calc_loop_triangles()
        q = np.array([v.co for v in c.data.vertices]); v = np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1); t = np.array([x.vertices for x in c.data.loop_triangles]); h = np.clip(((v[:, None] - A) * D).sum(2) / LL, 0, 1); d = np.linalg.norm(v[:, None] - A - D * h[..., None], axis=2) - (r0 + (r1 - r0) * h); w = np.exp(-np.maximum(d - d.min(1, keepdims=True), 0) / (vox * .5)); w /= w.sum(1, keepdims=True); C = w @ col; C *= (.45 + .6 * np.minimum(ao[near.query(q)[1]], 1))[:, None]; i = d.argmin(1); C8 = np.concatenate([np.clip(C, 0, 1) ** (1 / 2.2) * 255, part[i][:, None]], 1).round().astype(np.uint8); a0, a1 = v.min(0), v.max(0)
        with open(f'{OUT}/{name}-{k}.bin', 'wb') as f: f.write(struct.pack('<2I6f', len(v), len(t), *a0, *(a1 - a0))); f.write(np.round((v - a0) / (a1 - a0) * 65535).astype('<u2').tobytes()); f.write(C8.tobytes()); f.write(b'\0' * (len(v) * 10 % 2)); f.write(t.astype('<u2').tobytes())
        S.collection.objects.unlink(c)
    print(name, len(v), 'points in the small one', flush=True)
