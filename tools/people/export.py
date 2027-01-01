# Writes the faces for the game: python export.py <folder> base,joy,...   base is what all faces share. Read back by src/actors/people.js.
import sys, json; from faces import *
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
c=NEU[HF].mean(1); keep=(c[:,1]>6.95)|((c[:,1]>6.22)&(np.hypot(c[:,0],c[:,2]-.37)<1.05)); F=HF[keep].astype(int); FT=HFT[keep].astype(int)
vid=np.unique(F); rm=np.full(len(NEU),-1); rm[vid]=np.arange(len(vid)); Fq=rm[F]; tid=np.unique(FT); tm=np.full(len(hum.T0),-1); tm[tid]=np.arange(len(tid)); Fu=tm[FT]; UV=hum.T0[tid]; lo,hi=UV.min(0),UV.max(0); sz=(hi-lo).max(); UVn=(UV-lo)/sz
MOR=dict(open={'mouth-open':.75},wide={'mouth-retraction':.9},round={'mouth-pursing':.9},smile={'mouth-corner-puller':.7},blink={'eye-left-closure':1,'eye-right-closure':1})
def delta(d):
    D=np.zeros_like(NEU)
    for k,w in d.items(): i,x=hum.target(X+k); D[i]+=x*w
    return D
MD={k:delta(d) for k,d in MOR.items()}
LASH=hum.pack('eyelashes_eyelashes01'); EYE=hum.pack('eyes_high-poly'); TEE=hum.pack('teeth_teeth_base')
def write(path,meta,arrays):
    h={'meta':meta,'arrays':[]}; o=0; bl=[]
    for n,a in arrays.items():
        a=np.ascontiguousarray(a); b=a.tobytes(); b+=b'\0'*(-len(b)%4); h['arrays'].append([n,a.dtype.str[1:],o,int(a.size)]); bl.append(b); o+=len(b)
    j=json.dumps(h,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); import gzip; open(path,'wb').write(gzip.compress(np.uint32(len(j)).tobytes()+j+b''.join(bl),9,mtime=0)); return os.path.getsize(path)
def shared():
    A=dict(quad=Fq.astype('u2'),quv=Fu.astype('u2'),uv=np.clip(UVn*65535,0,65535).astype('u2'))
    for k,D in MD.items():
        d=D[vid]; i=np.where(np.abs(d).max(1)>1e-3)[0]; A['mi_'+k]=i.astype('u2'); A['md_'+k]=np.round(d[i]*1e4).astype('i2'); print(k,len(i),np.abs(d).max(0))
    lf,lu,luv=hum.polys(LASH); A['lq']=np.array([(f+[f[-1]])[:4] for f in lf]).astype('u2'); A['lu']=np.array([(f+[f[-1]])[:4] for f in lu]).astype('u2'); A['luv']=np.clip(luv*65535,0,65535).astype('u2'); A['lb']=np.round((hum.fit(LASH,NEU+MD['blink'])-hum.fit(LASH,NEU))*1e4).astype('i2')
    tv=hum.fit(TEE,NEU); tf,tu,tuv=hum.polys(TEE); tf=np.array([(f+[f[-1]])[:4] for f in tf]); tu=np.array([(f+[f[-1]])[:4] for f in tu]); n=np.cross(tv[tf[:,1]]-tv[tf[:,0]],tv[tf[:,2]]-tv[tf[:,0]]); n=unit(n); ce=tv[tf].mean(1); out=ce-np.array([0,0,.95]); ax=unit(out*[1,0,1]); k=((n*ax).sum(1)>.1)&(ce[:,2]>1.05); tf,tu=tf[k],tu[k]
    v=np.unique(tf); m=np.zeros(len(tv),int); m[v]=np.arange(len(v)); u=np.unique(tu); um=np.zeros(len(tuv),int); um[u]=np.arange(len(u)); 
    pa=list(range(len(tv)))
    def fd(a):
        while pa[a]!=a: pa[a]=pa[pa[a]]; a=pa[a]
        return a
    for q in tf:
        for b in q[1:]: pa[fd(int(b))]=fd(int(q[0]))
    rt=np.array([fd(int(q[0])) for q in tf]); cy={r:tv[np.unique(tf[rt==r])][:,1].mean() for r in np.unique(rt)}; A['tl']=np.array([int(cy[r]<7.486) for r in rt]).astype('u1'); print('teeth parts',sorted(round(float(v),2) for v in cy.values()))
    A['tq']=m[tf].astype('u2'); A['tu']=um[tu].astype('u2'); A['tuv']=np.clip(tuv[u]*65535,0,65535).astype('u2'); A['tp']=np.round(tv[v]*2000).astype('i2'); np.save(hum.B+'teeth_v.npy',v); print('teeth',len(tf),len(v),tv[v].min(0),tv[v].max(0))
    print('faces',len(Fq),'verts',len(vid),'shared bytes',write(OUT+'/base.bin',{},A))
    def im(src,o,n): Image.open(src).convert('RGBA').resize((n,n),Image.LANCZOS).save(o,quality=88,method=6)
    im(TEX+'eyelashes_eyelashes01.png',OUT+'/lash.webp',256); im(TEX+'teeth_teeth_base.png',OUT+'/teeth.webp',256); Image.open(hum.B+'strand.png').save(OUT+'/strand.webp',quality=86,method=6)
CALM=('joy',)
HAIR0={k:v['hair'] for k,v in P.items()}
def person(name):
    os.makedirs(hum.B+'out',exist_ok=True)
    P[name].pop('braid',None)  # the plaits hang from the chest in the game, see outfit.js
    c,H,C,B,Mo,mv=build(name); V=H.V; f_=c['fit']
    if f_ is not None: # GAME light is brighter than the studio's: the drawing's own skin colour, darker hair, gentler drawn shadows
        c['tone']=hx_(L(f_.skin)*.90); c['draw']=.6; c['hair']=HAIR0[name] if HAIR0[name]<'#4' else c['hair']
    ev=hum.fit(EYE,V); half=ev[:,0]>0; eyes=[]
    for h in (~half,half): q=ev[h]; ce=(q.max(0)+q.min(0))/2; rr=(q.max(0)-q.min(0))[1]/2; ce[2]=q[:,2].max()-rr*1.085-.012; eyes.append((ce,rr))
    em=(eyes[0][0]+eyes[1][0])/2; chin=V[np.argmin(((NEU-[0,7.02,1.30])**2).sum(1))][1]; top=V[vid][:,1].max(); s=.1*2.2/(top-chin); print(name,'scale',s*10,'eye gap',(eyes[1][0]-eyes[0][0])[0]*s,eyes[0][1]*s)
    m=lambda p:(p-em)*s+np.array([0,.008,.0665]); W=m(H.W); E=[m(eyes[0][0]),m(eyes[1][0])]
    # the neck runs into the game's own body: pull it to that tube below the jaw
    y=W[:,1]; cz=-.0265; k=sm(-.098,-.150,y); w=c.get('neckw',1); R=.0565*w; r_=np.hypot(W[:,0],W[:,2]-cz); f=np.minimum(1,R/np.maximum(r_,1e-6)); f=1-k*(1-f); W=np.c_[W[:,0]*f,y,cz+(W[:,2]-cz)*f]
    A=dict(pos=np.round(W[vid]*50000).clip(-32767,32767).astype('i2'),lash=np.round(m(hum.fit(LASH,V))*50000).astype('i2')); G=[]
    if name in CALM: # made laughing, and the story needs this face serious too: how far the laugh is from the same face at rest, lips closed
        T0=c['t']; d=(hum.shape(T0)-hum.shape({k:w for k,w in T0.items() if not any(q in k for q in ('corner-puller','upward-retraction','-slit'))})+delta({'mouth-upward-retraction':.55}))[vid]; i=np.where(np.abs(d).max(1)>1e-3)[0]; A['mi_smile']=i.astype('u2'); A['md_smile']=np.round(d[i]*1e4).astype('i2'); print('calm',len(i),np.abs(d).max(0))
    for nm,Q in (('hair',C),('brow',B),('mous',Mo)):
        # cards of equal length share one block
        by={}
        for ce,w,n,wd,col,t in Q.raw: by.setdefault(len(ce),[]).append((ce,w,n,wd,col,t))
        for K,L_ in by.items():
            i=len(G); ce=np.array([l[0] for l in L_]); G.append([nm,K,len(L_)]); A[f'c{i}']=np.round(m(ce)*50000).clip(-32767,32767).astype('i2'); A[f'w{i}']=np.round(np.array([l[1] for l in L_])*127).clip(-127,127).astype('i1'); A[f'n{i}']=np.round(np.array([l[2] for l in L_])*127).clip(-127,127).astype('i1'); A[f'd{i}']=np.array([[min(255,l[3]*s*10000),l[4],min(250,l[5]*100)] for l in L_]).astype('u1')
            if nm=='mous': A[f'r{i}']=np.array([np.argmin(((V[vid]-l[0][0])**2).sum(1)) for l in L_]).astype('u2')
    if c.get('grey'):
        rr=np.random.default_rng(1)
        for i,g in enumerate(G):
            if g[0]!='brow': d=A[f'd{i}']; d[rr.random(len(d))<c['grey'],2]=255
    tv=np.load(hum.B+'teeth_v.npy'); a=hum.fit(TEE,NEU)[tv]; b=m(hum.fit(TEE,V)[tv]-np_([0,.065,-.01])*(-.25 if name=='josemon' else .35 if c['m'][1]<12 else 1)); ts=[]; 
    for k in range(3): q=np.polyfit(a[:,k],b[:,k],1); ts.append([float(q[0]),float(q[1])])
    im=Image.open(paint(c,hum.B+f'out/{name}_skin.png',c['fit'])); wpx=im.size[0]; im=im.crop((int(lo[0]*wpx),int((1-lo[1]-sz)*wpx),int((lo[0]+sz)*wpx),int((1-lo[1])*wpx))); im=im.resize((1024,1024),Image.LANCZOS); im.save(f'{OUT}/{name}.webp',quality=84,method=6)
    # mean colour at the foot of the neck, for the body below it
    N_=(PM[...,1]>6.5)&(PM[...,1]<6.9)&MK&(PM[...,2]>.6); nk=np.median(np.asarray(Image.open(hum.B+f'out/{name}_skin.png').convert('RGB'))[N_],0)
    hx=lambda h:int(h[1:],16)
    meta=dict(lash=1 if 12<=c['m'][1]<60 else 0,grin=1 if c['t'].get(X+'mouth-corner-puller',0)>.2 else 0,g=G,eye=[[*map(lambda v:round(float(v),5),E[0])],[*map(lambda v:round(float(v),5),E[1])],round(float(eyes[0][1]*s),5)],s=round(float(s),5),teeth=[[round(x,6) for x in t] for t in ts],hair=hx(c['hair']),brow=hx(c.get('brow',c['hair'])),mous=hx(c.get('mcol',c['hair'])),skin=int(nk[0])<<16|int(nk[1])<<8|int(nk[2]))
    print(name,write(f'{OUT}/{name}.bin',meta,A),os.path.getsize(f'{OUT}/{name}.webp'),sum(g[2]*(g[1]-1)*2 for g in G),'tris',hex(meta['skin']),flush=True)
for n in sys.argv[2].split(','):
    shared() if n=='base' else person(n)
