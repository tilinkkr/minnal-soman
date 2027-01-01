# Blender: materials, light, camera and render.
import bpy, numpy as np, hum, math, os
from PIL import Image
TEX=hum.A+'textures/'
if not os.path.exists(hum.B+'eyes_dark.png'): # dark brown irises, as in the drawings
    _a=np.asarray(Image.open(TEX+'eyes_brown.png').convert('RGBA')).astype(float).copy(); _c=_a[...,:3]; _s=(_c.max(-1)-_c.min(-1))/np.maximum(_c.max(-1),1); _k=np.clip((_s-.35)/.15,0,1)[...,None]*(_c.max(-1,keepdims=True)<235); _a[...,:3]=_c*(1-_k)+_c*[.55,.60,.68]*_k; Image.fromarray(_a.astype('u1')).save(hum.B+'eyes_dark.png')
L=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); S=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,0)**(1/2.4)-.055)
def hexl(h): return L(np.array([int(h[i:i+2],16) for i in (1,3,5)])/255)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mesh(name,V,F,UV=None,FU=None,mat=None,smooth=True,sub=0):
    m=bpy.data.meshes.new(name); m.from_pydata((V*.1)[:,[0,2,1]]*[1,-1,1],[],[list(map(int,f)) for f in F])
    if UV is not None:
        l=m.uv_layers.new(); l.data.foreach_set('uv',UV[np.concatenate([np.asarray(f,int) for f in FU])].astype('f4').ravel())
    o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    m.polygons.foreach_set('use_smooth',[smooth]*len(F))
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    return o
def mat(name,tex=None,rough=.5,sss=0,bump=0,alpha=False,tint=None,coat=0,spec=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.03
    if tex:
        t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(tex,check_existing=True); c=t.outputs['Color']
        if tint is not None:
            x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; K.new(c,x.inputs[6]); x.inputs[7].default_value=(*tint,1); c=x.outputs[2]
        K.new(c,b.inputs['Base Color'])
        if alpha: K.new(t.outputs['Alpha'],b.inputs['Alpha'])
        if bump: bw=N.new('ShaderNodeBump'); bw.inputs['Strength'].default_value=bump; bw.inputs['Distance'].default_value=.002; nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=900; nz.inputs['Detail'].default_value=2; tc=N.new('ShaderNodeTexCoord'); K.new(tc.outputs['Object'],nz.inputs['Vector']); ma=N.new('ShaderNodeMath'); ma.operation='MULTIPLY_ADD'; ma.inputs[1].default_value=.35; K.new(nz.outputs[0],ma.inputs[0]); K.new(t.outputs['Color'],ma.inputs[2]); K.new(ma.outputs[0],bw.inputs['Height']); K.new(bw.outputs[0],b.inputs['Normal'])
    elif tint is not None: b.inputs['Base Color'].default_value=(*tint,1)
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(1,.35,.2); b.inputs['Subsurface Scale'].default_value=.006
    return m
def proxy(name,V,material,sub=0):
    P=hum.pack(name); F,U,uv=hum.polys(P); X=hum.fit(P,V)
    if name.startswith('eyes'): # keep the eyeball round whatever the lids do
        for h in (X[:,0]>0,X[:,0]<=0): q=X[h]; c=(q.max(0)+q.min(0))/2; d=q.max(0)-q.min(0); r=min(d[0],d[1]); z=q[:,2].max(); q=(q-c)*(r/d); q[:,2]+=z-q[:,2].max(); X[h]=np.c_[q[:,:2]+c[:2],q[:,2]]
    return mesh(name,X,F,uv,U,material,sub=sub)
def area(loc,target,size,power,color):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=color; o=bpy.data.objects.new('a',l); o.location=loc; d=bpy.app and __import__('mathutils').Vector(target)-o.location; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def camera(target,ang,dist,lens=85,h=0):
    import mathutils; c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); a=math.radians(ang); t=mathutils.Vector(target); o.location=t+mathutils.Vector((math.sin(a)*dist,-math.cos(a)*dist,h)); o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def lights(c):
    x,y,z=c; area((x+.9,y-1.2,z+.7),c,.8,17,(1,.96,.91)); area((x-1.3,y-.9,z+.1),c,1.2,9,(.9,.95,1)); area((x-.8,y+1.1,z+.7),c,.8,9,(1,.96,.92))
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.40,.38,.35,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def render(out,cam,w=440,h=540,samples=40):
    s=bpy.context.scene; s.camera=cam; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.render.image_settings.file_format='JPEG'; s.render.filepath=out; s.view_settings.view_transform='AgX'; s.view_settings.exposure=.55; s.view_settings.look='AgX - Medium High Contrast'; s.render.threads_mode='AUTO'; bpy.ops.render.render(write_still=True)
