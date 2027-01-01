# The MakeHuman base person (CC0): its mesh, its shape targets and the meshes fitted to it.
import numpy as np, struct, gzip, json, os, glob
# Where the downloaded MakeHuman data and the working files live. run.sh fills it.
B=os.environ.get('PEOPLE_WORK',os.path.expanduser('~/people-work')).rstrip('/')+'/'; MH=B+'mh/makehuman/data/'; A=B+'npm/ara/package/assets/'
def load_obj(p):
    V=[];T=[];F=[];FT=[];G=[];g=''
    for l in open(p):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '):
            q=[x.split('/') for x in l.split()[1:]]; F.append([int(x[0])-1 for x in q]); FT.append([int(x[1])-1 for x in q]); G.append(g)
    return np.array(V),np.array(T),F,FT,G
_b=B+'base.npz'
if os.path.exists(_b): z=np.load(_b,allow_pickle=True); V0,T0,F0,FT0,G0=z['V'],z['T'],z['F'],z['FT'],z['G']
else:
    V0,T0,F,FT,G=load_obj(MH+'3dobjs/base.obj'); F0=np.array(F,object if len({len(f) for f in F})>1 else int); FT0=np.array(FT,F0.dtype); G0=np.array(G); np.savez(_b,V=V0,T=T0,F=F0,FT=FT0,G=G0)
_tc={}
def target(n):
    if n not in _tc:
        I=[];D=[]
        for l in open(MH+'targets/'+n+'.target'):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); I.append(int(a[0])); D.append([float(x) for x in a[1:4]])
        _tc[n]=(np.array(I,int),np.array(D).reshape(-1,3))
    return _tc[n]
def macro(sex='male',age=25,muscle=.5,weight=.5,race=(.25,.2,.55),height=.5):
    # age: 1 baby, 11 child, 25 young, 90 old
    ag={}
    for (a0,n0),(a1,n1) in zip([(1,'baby'),(11,'child'),(25,'young')],[(11,'child'),(25,'young'),(90,'old')]):
        if a0<=age<=a1: t=(age-a0)/(a1-a0); ag={n0:1-t,n1:t}; break
    tri=lambda x,n:{f'min{n}':max(0,1-2*x),f'average{n}':1-abs(2*x-1),f'max{n}':max(0,2*x-1)}
    o={}
    for a,wa in ag.items():
        for r,wr in zip(('african','asian','caucasian'),race): o[f'macrodetails/{r}-{sex}-{a}']=wa*wr
        for m,wm in tri(muscle,'muscle').items():
            for w,ww in tri(weight,'weight').items(): o[f'macrodetails/universal-{sex}-{a}-{m}-{w}']=wa*wm*ww
    return {k:v for k,v in o.items() if v>1e-4}
def shape(T):
    V=V0.copy()
    for n,w in T.items():
        if not w: continue
        if n.startswith('*'): continue
        i,d=target(n); V[i]+=d*w
    return V
def pack(name):
    b=gzip.decompress(open(A+'proxies/'+name+'.pack','rb').read()); h=struct.unpack('<I',b[4:8])[0]; j=json.loads(b[8:8+h]); o=8+h; o=(o+3)//4*4 if False else o
    R={'meta':j['meta']}; 
    for a in j['arrays']:
        dt={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2'}[a['type']]; R[a['name']]=np.frombuffer(b,dt,a['length'],o+a['offset'])
    return R
def fit(P,V):
    r=P['refs'].reshape(-1,3).astype(int); w=P['weights'].reshape(-1,3); d=P['offsets'].reshape(-1,3); s=P['meta']['scale']; k=np.array([abs(V[int(a),c]-V[int(b),c])/q for c,(a,b,q) in zip((0,1,2),[s[0],s[1],s[2]])])
    return (V[r]*w[:,:,None]).sum(1)+d*k
def polys(P):
    n=P['faceSizes']; f=P['faceVerts']; u=P['faceUVs']; F=[];U=[]
    if len(f)==len(n)*4:
        f=f.reshape(-1,4);u=u.reshape(-1,4)
        for a,b,k in zip(f,u,n): F.append(a[:k].tolist()); U.append(b[:k].tolist())
    else:
        o=0
        for k in n: F.append(f[o:o+k].tolist());U.append(u[o:o+k].tolist());o+=k
    return F,U,P['uvs'].reshape(-1,2)
