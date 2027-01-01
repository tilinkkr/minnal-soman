# Fits one head to the face points of its sketch, by rendering it, finding the same points, and correcting.
import os,sys,subprocess
from faces import *
from scipy.optimize import lsq_linear
from scipy.interpolate import RBFInterpolator
z=np.load('corr.npz'); CT,CW=z['T'],z['W']; SKL=np.load('sk_lm.npz'); CV=np.load('corr_V.npy')
lm3=lambda V:(V[CT]*CW[...,None]).sum(1)
Q=lm3(CV); MIR=np.array([np.argmin(((Q-q*[-1,1,1])**2).sum(1)) for q in Q])
OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
LIPS=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185,78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191]
EYE=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246]; EYE+=[int(MIR[i]) for i in EYE]; EYE=[i for i in EYE]
EYEX=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]; BRO=[70,63,105,66,107,55,65,52,53,46,300,293,334,296,336,285,295,282,283,276]
NOSE=[168,6,197,195,5,4,1,2,98,97,326,327,48,278,64,294,129,358,115,344,220,440]
WT=np.full(468,.35); WT[OVAL]=1.; WT[LIPS]=1.6; WT[EYE+EYEX]=1.6; WT[BRO]=1.5; WT[NOSE]=1.3
TOP=[i for i in OVAL if Q[i,1]>8.45]; WT[TOP]=.15
def basis():
    import glob; N=[]
    for d in ('head','forehead','eyes','nose','mouth','chin','cheek'):
        for f in sorted(glob.glob(hum.MH+f'targets/{d}/*.target')):
            n=d+'/'+os.path.basename(f)[:-7]
            if any(k in n for k in ('age','angle-in','angle-out','head-trans','back-scale','push','epicanthus','eyefold','nose-trans-in','nose-trans-out','mouth-trans-in','mouth-trans-out','cleft','bag','dimples')): continue
            N.append(n)
    for n in ('eye-@-slit','eye-@-opened-up','eyebrows-@-down','eyebrows-@-extern-up','eyebrows-@-inner-up','eyebrows-@-up'): N+=[X+n.replace('@',s) for s in ('left','right')]
    return N+[X+n for n in ('mouth-open','mouth-part-later','mouth-corner-puller','mouth-depression','mouth-compression','mouth-retraction','mouth-upward-retraction','mouth-elevation','nose-compression')]
BN=basis(); DB=np.zeros((len(BN),468,3))
for k,n in enumerate(BN):
    D=np.zeros_like(NEU); i,d=hum.target(n); D[i]=d; DB[k]=lm3(D)
def rot(a): # yaw, pitch, roll -> rows right, up, towards viewer
    y,p,r=a; cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r)
    return np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
def pose(P3,X2,w,a0):
    from scipy.optimize import least_squares
    def f(q): R=rot(q[:3]); return ((P3@R.T)[:,:2]*q[3]+q[4:6]-X2).ravel()*np.repeat(w**.5,2)
    r=least_squares(f,a0,loss='soft_l1',f_scale=.03); return r.x
def base(name):
    c=P[name]; T=hum.macro(*c['m'],(.15,.15,.7))
    for d in (IND,c['t']):
        for k,v in d.items(): T[k]=T.get(k,0)+v
    return T
def solve(name,X2,st=None,lam=.0025,asym=.6):
    """X2: wanted points, sketch frame, units of half the crop, y up"""
    T=st['T'] if st else base(name); P3=lm3(hum.shape(T)); q=st['q'] if st else np.r_[0,0,0,.42,-(P3.mean(0)[:2]*.42)]
    T0_=base(name); w0=np.array([T0_.get(n,0) for n in BN]); fixed={k:v for k,v in T0_.items() if k not in BN}; F3=lm3(hum.shape(fixed)); w=np.array([T.get(n,0) for n in BN])
    for it in range(8):
        q=pose(F3+np.tensordot(w,DB,1),X2,WT,q); R=rot(q[:3]); A=(DB@R.T)[:,:,:2]*q[3]; b=(X2-q[4:6]-(F3@R.T)[:,:2]*q[3]); W=np.repeat(WT**.5,2)
        M=np.r_[A.reshape(len(BN),-1).T*W[:,None],np.eye(len(BN))*lam**.5*3]; y=np.r_[b.ravel()*W,w0*lam**.5*3]; hi=np.where([n.startswith('expr') for n in BN],1.1,1.0); hi=np.maximum(hi,w0+.01); w=lsq_linear(M,y,(0,hi),max_iter=60).x
    T=dict(fixed); T.update({n:float(v) for n,v in zip(BN,w) if v>.004}); V=hum.shape(T); P3=lm3(V); q=pose(P3,X2,WT,q); R=rot(q[:3]); e=(X2-((P3@R.T)[:,:2]*q[3]+q[4:6]))/q[3]; d=e@R[:2]
    dm=d[MIR]*[-1,1,1]; d=(d+dm)/2+(d-dm)/2*asym; d[:,2]*=.3
    V=warp(V,P3,d); return dict(T=T,q=q,V=V,res=np.sqrt((e**2).sum(1)*q[3]**2))
def warp(V,P3,d,s=.004):
    idx=np.where((NEU[:,1]>6.2)&(np.abs(NEU[:,0])<1.6))[0]; k=np.unique(np.r_[OVAL,LIPS,EYEX,EYE,BRO,NOSE,np.arange(0,468,2)]); _,u=np.unique(np.round(P3[k],2),axis=0,return_index=True); k=k[u]
    ai=np.unique(TR); ai=ai[(NEU[ai,2]<-.35)|(NEU[ai,1]<6.7)][::9]; an=V[ai]; r=RBFInterpolator(np.r_[P3[k],an],np.r_[d[k],np.zeros((len(an),3))],kernel='thin_plate_spline',smoothing=s,degree=1,neighbors=None)
    o=V.copy(); m=r(V[idx]); lim=sm(.30,.12,np.linalg.norm(m,axis=1))[:,None]*.0+1; o[idx]+=m*lim*(sm(6.45,6.9,NEU[idx,1]))[:,None]; return o
def cam(q,S=1):
    """the sketch's own view of the head as a Blender camera: a flat view, half the crop = 1"""
    import mathutils; R=rot(q[:3]); c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=.2/q[3]; o=bpy.data.objects.new('c',c); ctr=-(R[0]*q[4]+R[1]*q[5])/q[3]+R[2]*(R[2]@np.array([0,7.9,.4])); b=lambda v:np.array([v[0],-v[2],v[1]]); pos=b(ctr+R[2]*12)*.1
    M=np.eye(4); M[:3,0]=b(R[0]);M[:3,1]=b(R[1]);M[:3,2]=b(R[2]);M[:3,3]=pos; o.matrix_world=mathutils.Matrix(M.tolist()); bpy.context.scene.collection.objects.link(o); return o
def face(name,V,q,out,S=480,sa=10):
    """quick picture for measuring: skin, eyes and brows only"""
    c=P[name]; reset(); tx=hum.B+f'out/{name}_skin.png'
    if not os.path.exists(tx): paint(c,tx)
    mesh('body',V,HF,hum.T0,HFT,mat('skin',tx,.6,.05),sub=1); proxy('eyes_high-poly',V,mat('eye',hum.B+'eyes_dark.png',.1,alpha=True)); proxy('teeth_teeth_base',V-np_([0,.065,-.01]),mat('teeth',TEX+'teeth_teeth_base.png',.3)); 
    if c['m'][1]>12: proxy('eyelashes_eyelashes01',V,mat('lash',TEX+'eyelashes_eyelashes01.png',.8,alpha=True)); lights((0,-.05,.80)); render(out,cam(q),S,S,sa)
