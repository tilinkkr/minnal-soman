# One head: where hair, brows and beard grow, how locks are grown over the skull, and the skin picture.
# Every region is set on one neutral head, so it lands in the same place on every face.
from rend import *
from paint import rasterise
from mathutils import Vector
from mathutils.bvhtree import BVHTree
NEU=hum.shape(hum.macro('male',27,.6,.45,(.2,.15,.65))); BF=[k for k,g in enumerate(hum.G0) if g=='body' and NEU[hum.F0[k]][:,1].min()>6.0]
HF=hum.F0[BF]; HFT=hum.FT0[BF]; TR=np.concatenate([HF[:,[0,1,2]],HF[:,[0,2,3]]]).astype(int); TU=np.concatenate([HFT[:,[0,1,2]],HFT[:,[0,2,3]]]).astype(int)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
N=2048; _m=hum.B+'pos.npz'
if os.path.exists(_m): z=np.load(_m); PM,MK=z['P'],z['M']
else: PM,MK=rasterise(NEU,TR,TU,hum.T0,N); np.savez(_m,P=PM,M=MK)
TH=np.radians([0,20,35,48,60,70,78,90,105,125,150,180])
HL=np.array([8.90,8.90,8.86,8.66,8.42,7.98,7.98,8.24,8.08,7.72,7.52,7.48])
def scalp(p,hl=None,soft=.06):
    t=np.arctan2(np.abs(p[...,0]),p[...,2]-.45); y=np.interp(t,TH,HL+(0 if hl is None else np.array(hl))); return sm(-soft,soft,p[...,1]-y)
def baldm(p,c):
    b=c.get('bald'); return 1. if not b else sm(b+.10,b-.10,p[...,1]-.25*np.clip(.3-p[...,2],0,1))
def brow_d(p,lift=0,tilt=0,th=1):
    x=np.abs(p[...,0]); c=np.interp(x,[.06,.1,.25,.42,.62],[8.225,8.23,8.265,8.295,8.225])+lift+tilt*(x-.35); h=np.interp(x,[.06,.12,.3,.45,.63],[.018,.042,.040,.030,.006])*th
    return np.where((p[...,2]>.9)&(x>.07)&(x<.585),1-np.abs(p[...,1]-c)/h,-9)
def mous_d(p,w=.30,drop=.05,th=1):
    x=np.abs(p[...,0]); lo=np.interp(x,[0,.1,.2,.3,.4],[7.56,7.555,7.52,7.47-drop,7.43-drop]); hi=lo+np.interp(x/w,[0,.1,.5,.85,1],[.07,.10,.11,.07,.0])*th
    return np.where((p[...,2]>1)&(x<w),np.minimum(p[...,1]-lo,hi-p[...,1])/.02,-9)
def beard_m(p):
    x=np.abs(p[...,0]); y=p[...,1]; z=p[...,2]
    top=np.interp(z,[.5,.7,1.0,1.2,1.35,1.6],[7.95,7.85,7.62,7.55,7.60,7.66]); m=sm(.06,-.06,y-top)*sm(6.72,6.95,y)*sm(.45,.62,z)*sm(.22,.55,z+ (y-7.1)*.3+.1)
    lip=sm(.27,.22,np.hypot(x*.85,(y-7.43)*2)); return m*(1-lip)
def vnorm(V,T):
    n=np.zeros_like(V); f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def strands(path,seed=3):
    r=np.random.default_rng(seed); W,H=1024,1024; A=np.zeros((H,W)); C=np.zeros((H,W)); s=(np.arange(H)+.5)/H
    for col,(n,wd) in enumerate([(46,1.5),(34,1.5),(22,1.4),(9,1.3)]):
        for _ in range(n):
            x0=r.uniform(20,236); x1=128+(x0-128)*r.uniform(.25,.95)+r.normal(0,12); st=r.uniform(0,.16)*(col<3); L=r.uniform(.62,1.); b=r.normal(0,10); wd_=wd*r.uniform(1.4,2.3); ph=r.uniform(0,6); c=r.uniform(.55,1.)
            xc=x0+(x1-x0)*s**1.3+b*np.sin(s*3.1+ph)*s; w=wd_*np.clip((L-s)/.3,0,1)**.6*np.clip((s-st)/.05,0,1)
            for y in range(H):
                if s[y]>L: break
                if s[y]<st: continue
                a=int(xc[y])-5; xs=np.arange(max(a,0),min(a+11,256)); al=np.clip(w[y]+.5-np.abs(xs+.5-xc[y]),0,1)
                i=xs+col*256; C[y,i]=C[y,i]*(1-al)+c*al; A[y,i]=np.maximum(A[y,i],al)
    im=(np.dstack([np.where(A>0,C,.75)]*3+[A])*255).astype('u1'); Image.fromarray(im).save(path)
if not os.path.exists(hum.B+'strand.png'): strands(hum.B+'strand.png')
class Cards:
    def __init__(s): s.V=[];s.N=[];s.F=[];s.U=[];s.n=0;s.T=[];s.raw=[]
    def add(s,P,W,Nn,width,col,tone):  # P (k,3) centre line
        s.raw.append((np.array(P),np.array(W),np.array(Nn),width,col,tone)); k=len(P); w=np.interp(np.linspace(0,1,k),[0,.15,.7,1],[.75,1,.95,.45])[:,None]*width/2
        s.V+=[P-W*w,P+W*w]; s.N+=[Nn,Nn]; v=1-np.linspace(0,.999,k); a=s.n; s.U+=[np.c_[np.full(k,col*.25+.02),v],np.c_[np.full(k,col*.25+.23),v]]; s.T+=[np.full(2*k,tone)]
        for i in range(k-1): s.F.append((a+i,a+k+i,a+k+i+1,a+i+1))
        s.n+=2*k
    def out(s): return np.concatenate(s.V),np.concatenate(s.N),np.array(s.F),np.concatenate(s.U),np.concatenate(s.T)
FIT=os.environ.get('PEOPLE_FIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'fit'))+'/'
class Fit:
    """what was measured on the sketch: the corrected head, and maps of brows, moustache, stubble, hair and drawn shading"""
    def __init__(s,name):
        s.name=name; z=np.load(FIT+name+'.npz'); s.V=hum.V0.copy(); s.V[z['i']]=z['v']/5000.; s.m={k:z[k].astype('f4')/(170. if k=='shade' else 255.) for k in ('shade','brow','mous','stub','hair','hw')}; s.skin=z['skin']; s.tone=z['tone'] if 'tone' in z else None; s.hairc=z['hairc'] if 'hairc' in z else None; s.hv=z['hv']; s.q=z['q']; s.c=z['c']
        s.box=z['box']; a,b,c,d=s.box; s.P=PM[a*4:b*4:4,c*4:d*4:4]; s.ok=np.where(MK[a*4:b*4:4,c*4:d*4:4].ravel())[0]; from scipy.spatial import cKDTree; s.tree=cKDTree(s.P.reshape(-1,3)[s.ok])
    def at(s,k,p):
        p=np.asarray(p)
        if p.shape[0]==N: return s.full(k)
        d,i=s.tree.query(p.reshape(-1,3)); return (s.m[k].reshape(-1)[s.ok[i]]*(d<.12)).reshape(p.shape[:-1])
    def full(s,k):
        a,b,c,d=s.box; m=s.m[k]; o=np.full((512,512)+m.shape[2:],1. if k=='shade' else 0.,'f4'); o[a:b,c:d]=m; f=lambda x:np.asarray(Image.fromarray(x).resize((N,N),Image.BICUBIC)); return np.dstack([f(o[...,i]) for i in range(3)]) if m.ndim==3 else f(o)
    def hairline(s,p,hl):
        h=s.at('hair',p); w=s.at('hw',p)*(s.name!='josemon')*sm(.35,.6,np.asarray(p)[...,2])*(np.asarray(p)[...,1]>7.9); w=sm(.3,.6,w); return scalp(p,hl)*(1-w)+np.maximum(sm(.35,.6,h),scalp(p,low9))*w
    def rise(s,p):
        """how far the hair stands off the skull towards this direction, from its drawn outline"""
        R=s.c[:9].reshape(3,3); e=(np.asarray(p)-s.c[9:12])@R.T; t=np.arctan2(e[0],e[1]); return float(np.interp(t,np.linspace(-np.pi,np.pi,len(s.hv)),s.hv))*(1-.5*sm(0,-1.1,e[2]))
low9=[.35]*12
class Head:
    def __init__(s,V):
        s.V=V; s.T=TR; s.nv=vnorm(s.V,TR); s.C=s.V[[i for i in np.unique(TR) if NEU[i,1]>8.3]].mean(0); 
        c=NEU[TR]; ear=((np.abs(c[...,0])>.735)&(c[...,1]>7.6)&(c[...,1]<8.32)&(c[...,2]>.1)&(c[...,2]<.85)).any(1); s.keep=np.where(~ear)[0]; s.bvh=BVHTree.FromPolygons([Vector(v) for v in s.V],[tuple(t) for t in TR[s.keep].tolist()])
    def near(s,p):
        q,n,i,d=s.bvh.find_nearest(Vector(p)); t=TR[s.keep[i]]; w=1/np.maximum(np.linalg.norm(s.V[t]-np.array(q),axis=1),1e-3); return np.array(q),unit((s.nv[t]*w[:,None]).sum(0))
    def sample(s,dens,n,r):
        a=np.linalg.norm(np.cross(s.V[TR[:,1]]-s.V[TR[:,0]],s.V[TR[:,2]]-s.V[TR[:,0]]),axis=1); c=NEU[TR].mean(1); w=a*(dens(c)>-5); w=a*np.maximum(dens(NEU[TR]).max(1),0); w/=w.sum(); o=[]
        while len(o)<n:
            i=r.choice(len(w),n*2,p=w); u=r.random((n*2,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); b=np.c_[1-u.sum(1),u]; pn=(NEU[TR[i]]*b[...,None]).sum(1); k=r.random(n*2)<dens(pn)
            for j in np.where(k)[0]: o.append(((s.V[TR[i[j]]]*b[j][:,None]).sum(0),pn[j],unit((s.nv[TR[i[j]]]*b[j][:,None]).sum(0))))
        return o[:n]
def grow(H,roots,style,r,cards,K=7):
    """style(pn)-> dict(dir,len,vol,curl,wid,grav)"""
    ng=max(12,len(roots)//style.get('clump',5)); G=roots[:ng]; C=H.C
    def line(p0,pn,n0,st,u):
        p=p0.copy(); P=[p.copy()]; L=st['len']*(.8+.35*u); h=L/(K-1); d0=unit(st['dir']+r.normal(0,st.get('mess',.15),3)); vf=st.get('volf'); gz=.55+.5*u; c=(vf(p0)*gz if vf else st['vol']*(.25+.9*u))+.03; ph=st['ph']+r.normal(0,.35) if 'ph' in st else r.uniform(0,6.28); q,n=p0,n0
        for i in range(1,K):
            t=i/(K-1); hgt=(p-q)@n
            if vf: c=vf(p)*gz+.02
            d=d0-n*(d0@n); tgt=c*np.sin(min(1,t*1.5)*1.57)*(1-.35*t*t); w=unit(np.cross(d,n)); cu=st.get('curl',0)
            v=unit(d)+n*np.clip((tgt-hgt)/h,-1,1.3)+w*cu*np.sin(ph+t*st.get('turns',1.3)*6.28)+n*cu*.6*np.cos(ph+t*st.get('turns',1.3)*6.28)+np.array([0,-1,0])*st.get('grav',.3)*t
            
            if 'tie' in st:
                g=st['tie']-p; dg=np.linalg.norm(g); v=v if dg>.3 else g
                p=p+unit(v)*min(h,max(dg-.03,.0))+np.array([0,-.012,0])
            else: p=p+unit(v)*h
            q,n=H.near(p); e=(p-q)@n; mx=c+.16
            if e>mx: p=p-n*(e-mx)*.8
            if e<.025: p=p+n*(.025-e)
            P.append(p.copy())
        return np.array(P)
    gt=np.exp(r.normal(0,style.get('tv',.34),len(G)))*.95; gl=[(p,line(p,pn,n,style['f'](pn),r.random())) for p,pn,n in G]; gp=np.array([g[0] for g in gl])
    for p,pn,n in roots:
        st=style['f'](pn); j=np.argmin(((gp-p)**2).sum(1)); g=gl[j][1]; own=line(p,pn,n,st,r.random()); t=np.linspace(0,1,K)[:,None]; cl=style.get('tight',.6); cl=cl*np.exp(-(((p-gp[j])**2).sum()/.05)); P=own*(1-t*cl)+(g+(p-gp[j])*(1-.75*t))*t*cl
        Ns=[];
        for i in range(K):
            q,m=H.near(P[i]); e=(P[i]-q)@m
            if e<.02: P[i]+=m*(.02-e)
            Ns.append(m)
        Ns=np.array(Ns); D=unit(np.gradient(P,axis=0)); W=unit(np.cross(D,Ns)); a=r.normal(0,.35); W=unit(W*np.cos(a)+Ns*np.sin(a)); cards.add(P,W,unit(Ns+.35*np.cross(W,D)*0+.15*unit(P-C)),st['wid'],r.choice([0,0,1,1,2,3]) if not st.get('fine') else r.choice([2,3]),min(2.4,gt[j]*r.uniform(.8,1.25)))
def fur(H,dens,n,direc,ln,wid,r,cards,lift=.35,cols=(1,2,2,3),K=4,sag=0):
    for p,pn,m in H.sample(dens,n,r):
        d=direc(pn); d=unit(d-m*(d@m)); d=unit(d+m*lift*r.uniform(.5,1.3)+r.normal(0,.10,3)); L=ln*r.uniform(.7,1.2); t=np.linspace(0,1,K)[:,None]; P=p-m*.004+d*L*t-m*(lift*.75*L)*t*t+np.array([0,-1,0])*sag*L*t*t
        for i in range(1,K):
            q,a=H.near(P[i]); e=(P[i]-q)@a
            if e<.008: P[i]+=a*(.008-e)
        W=unit(np.cross(unit(np.gradient(P,axis=0)),np.repeat(m[None],K,0))); cards.add(P,W,np.repeat(m[None],K,0),wid,r.choice(cols),r.uniform(.7,1.1))
def noise(N,sc,r):
    import PIL; a=r.random((sc,sc)).astype('f4'); return np.asarray(Image.fromarray(a).resize((N,N),Image.BICUBIC))
def smudge(M,k): 
    from PIL import ImageFilter; return np.asarray(Image.fromarray((np.clip(M,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(k)))/255.
def hx_(l): return '#%02x%02x%02x'%tuple((np.clip(S(np.clip(l,0,1)),0,1)*255).round().astype(int))
def paint(c,out,fit=None):
    r=np.random.default_rng(7); X=L(np.asarray(Image.open(TEX+c['skin']).convert('RGB'))/255.); P=PM; y,x,z=P[...,1],np.abs(P[...,0]),P[...,2]
    ref=X[MK&(np.hypot(x-.42,y-7.85)<.13)&(z>1)].mean(0); R=np.clip(X/ref,0,3)**np.array(c.get('gam',(.85,.9,.9))); ey_=(.75*np.exp(-((x-.31)/.24)**2-((y-8.06)/.17)**2)*(z>.8))[...,None]; gl=R.mean(-1,keepdims=True); R=R*(1-ey_)+ey_*np.maximum(gl,.72)**.8; tone=hexl(c['tone']); Y=R*tone
    def mix(m,col): nonlocal Y; Y=Y*(1-m[...,None])+np.array(col)*m[...,None]
    def mul(m,col): nonlocal Y; Y=Y*(1-m[...,None]*(1-np.array(col)))
    hair=hexl(c['hair']); g=.55+.9*r.random((N,N)).astype('f4'); sp=(r.random((N,N))<.5); sp=smudge(sp*1.,.8); dots=sm(.5,.78,sp)
    mul(.55*np.exp(-((x-.31)/.2)**2-((y-8.11)/.10)**2)*(z>.9)*c.get('orbit',1),(.72,.62,.60))      # darker lids, as South Asian skin has
    mul(.35*np.exp(-((y-7.43)/.25)**2-(x/.42)**2)*(z>.9),(.84,.78,.76)); mul(.30*sm(8.55,8.85,y)*(z>.6),(.86,.82,.80))
    mul(.5*np.exp(-((x-.42)/.17)**2-((y-7.86)/.15)**2)*(z>.9),(1.08,.90,.86)); mul(.45*np.exp(-(x/.14)**2-((y-7.77)/.10)**2)*(z>1.4),(1.05,.88,.84))
    lip=sm(0,.035,np.minimum(y-np.interp(x,[0,.1,.2,.255],[7.30,7.315,7.36,7.43]),np.interp(x,[0,.05,.1,.2,.255],[7.515,7.535,7.525,7.47,7.43])-y))*(z>1.2); mix(.72*smudge(lip,2),0); 
    Y+= (.72*smudge(lip,2))[...,None]*hexl(c.get('lip','#94604c'))*np.clip(R.mean(-1,keepdims=True),.5,1.25)
    b=c.get('stub',0); 
    if b and fit is None: m=beard_m(P)+.9*(mous_d(P)>-1)*(y>7.5); m=smudge(m,5); mul(m*b*.55,(.55,.56,.60)); mix(np.clip(m*b*(.16+.55*dots),0,.85),hair)
    
    if fit is not None: Y=Y*np.clip(fit.full('shade'),.3,1.35)**c.get('draw',.85); m=smudge(fit.full('stub'),4)*(b>0); mix(np.clip(m*(.10+.60*dots),0,.8),hair); mix(smudge(fit.full('brow'),4)*.75,hexl(c.get('brow',c['hair']))*1.2); mix(smudge(fit.full('mous'),4)*.8,hexl(c.get('mcol',c['hair']))*1.1)
    s=(scalp(P,c.get('hl'),.10) if fit is None else fit.hairline(P,c.get('hl')))*baldm(P,c)*c.get('scalpk',1); mix(smudge(s,4)*(.9+.1*dots)*c.get('under',1),hair*c.get('ulit',1.1))
    if fit is None:
     bd=np.clip(brow_d(P,*c.get('browp',(0,0,1))),0,1); mix(smudge(bd,5)*.72,hair*1.2)
     if c.get('mous'): mix(smudge(np.clip(mous_d(P,*c['mous'][:3]),0,1),4)*.75,hair*1.1)
    Y=np.where(MK[...,None],Y,tone); Y*= (1+.10*(noise(N,90,r)-.5)+.06*(noise(N,400,r)-.5))[...,None]
    Image.fromarray((np.clip(S(np.clip(Y,0,1)),0,1)*255).astype('u1')).save(out); return out
def hairmat(c,rough=.5,grey=0):
    m=mat('hair',hum.B+'strand.png',rough,alpha=True,tint=hexl(c)*1.4,spec=.12); N=m.node_tree.nodes; K=m.node_tree.links; b=N['Principled BSDF']; x=next(n for n in N if n.type=='MIX')
    b.inputs['IOR'].default_value=1.12; at=N.new('ShaderNodeAttribute'); at.attribute_name='tone'; y=N.new('ShaderNodeMix'); y.data_type='RGBA'; y.blend_type='MULTIPLY'; y.inputs[0].default_value=1; K.new(x.outputs[2],y.inputs[6]); K.new(at.outputs['Color'],y.inputs[7]); K.new(y.outputs[2],b.inputs['Base Color']); m['grey']=grey; return m
def cardmesh(name,C,m):
    V,Nn,F,U,T=C.out(); o=mesh(name,V,F,U,F,m); me=o.data
    g=m.get('grey',0); rr=np.random.default_rng(1); k=np.ones((len(V),4)); tt=T.copy(); u,iv=np.unique(T,return_inverse=True); wh=rr.random(len(u))<g; tt=np.where(wh[iv],T*9,T); k[:,:3]=tt[:,None]; a=me.attributes.new('tone','FLOAT_COLOR','POINT'); a.data.foreach_set('color',k.astype('f4').ravel())
    me.normals_split_custom_set_from_vertices([tuple(x) for x in Nn[:,[0,2,1]]*[1,-1,1]]); return o
