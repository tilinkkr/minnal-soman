# The outline of the hair: measured on the sketch, and the hair on the head grown until its outline is the same.
from proj import *; import faces, person; from scipy.ndimage import median_filter, gaussian_filter1d
person.FIT=faces.FIT='fit_out/'; B_=72; TG=np.linspace(-np.pi,np.pi,B_+1)
def radial(E,pct=None,w=.07):
    t=np.arctan2(E[:,0],E[:,1]); r=np.hypot(E[:,0],E[:,1]); o=np.zeros(B_+1)
    for i,a in enumerate(TG):
        d=np.abs((t-a+np.pi)%(2*np.pi)-np.pi)<w; o[i]=0 if not d.any() else (r[d].max() if pct is None else np.percentile(np.sort(r[d])[-max(6,int(d.sum()*.25)):],pct))
    return o
def sketch(n,ctr):
    z=np.load(f'fitd/{n}_sk.npz'); g=greyseg(z) if n=='saraswathi' else z['seg']; S=g.shape[0]; from scipy.ndimage import binary_opening; hm=binary_opening((g==1)|(g==3)|(g==5),iterations=6); o=np.zeros(B_+1); hh=np.zeros(B_+1)
    for i,a in enumerate(TG):
        rr=np.arange(0,1.2,.003); x=((ctr[0]+rr*np.sin(a)+1)/2*S).astype(int); y=((1-ctr[1]-rr*np.cos(a))/2*S).astype(int); k=(x>=0)&(x<S)&(y>=0)&(y<S); v=np.zeros(len(rr),bool); v[k]=hm[y[k],x[k]]; gap=np.where(~v)[0]; o[i]=rr[gap[0]] if len(gap) else 1.2
    return median_filter(o,3,mode='wrap')
def save(n,V,q,hv,c):
    col={}
    if os.path.exists(f'fitd/{n}_col.npz'): z=np.load(f'fitd/{n}_col.npz'); col=dict(tone=z['tone'],hairc=z['hairc'])
    u=np.load(f'fitd/{n}_uv.npz'); i=np.where(NEU[:,1]>5.)[0]; a=np.where(M5.any(1))[0]; box=(120,420,300,512); q8=lambda k,f:np.clip(u[k][box[0]:box[1],box[2]:box[3]]*f,0,255).round().astype('u1')
    np.savez_compressed(f'fit_out/{n}.npz',i=i.astype('u2'),v=np.round(V[i]*5000).astype('i4').clip(-2**31,2**31-1),skin=u['skin'],box=np.array(box),hv=hv.astype('f4'),q=q,c=c,**col,shade=q8('shade',170),**{k:q8(k,255) for k in ('brow','mous','stub','hair','hw')})
def run(n,it=4):
    c0=P[n]; go(n); s=pickle.load(open(f'fitd/{n}.pkl','rb'))[1]; V,q=s['V'].copy(),s['q']
    if c0.get('calm'):
        for sd in ('left','right'): i,d=hum.target(X+f'eye-{sd}-slit'); V[i]+=d*c0['calm']
    R=rot(q[:3]); use=np.unique(TR); ear=(np.abs(NEU[use,0])>.735)&(NEU[use,1]>7.6)&(NEU[use,1]<8.32)&(NEU[use,2]>.1)&(NEU[use,2]<.85); use=use[(NEU[use,1]>7.0)&~ear]
    top=V[[i for i in use if NEU[i,1]>8.3]].mean(0); ct=(R@top)[:2]*q[3]+q[4:6]; rs=sketch(n,ct)/q[3]; prj=lambda X:((X-top)@R.T)[:,:2]
    for _ in range(3):
        rk=radial(prj(V[use]),w=.06); lim=rs-(.03 if c0.get('bald') else .10); f=np.where(np.abs(TG)<1.5,(lim/rk if c0.get('bald') else np.minimum(1,lim/rk)),1); f=np.clip(gaussian_filter1d(f,4,mode='wrap'),.85,1.12); 
        if n=='sajan': break
        e=(V-top)@R.T; k=np.interp(np.arctan2(e[:,0],e[:,1]),TG,f); wt=sm(8.2,9.0,NEU[:,1]); e[:,:2]*=(1+(k-1)*wt)[:,None]; V=e@R+top
    rk=radial(prj(V[use]),w=.06); far=sm(2.5,1.9,np.abs(TG)); hv=np.clip(rs-rk,0,1)*far; hv=np.where(np.abs(TG)>1.9,np.minimum(hv,.3),hv)
    if n=='sajan': hv=np.minimum(hv,.10)
    if c0.get('bun'): hv*=sm(1.75,1.3,np.abs(TG))
    c=np.r_[R.ravel(),top]; L_=[]
    for k in range(it):
        save(n,V,q,hv,c); pony=P[n].pop('pony',0); bun=P[n].pop('bun',0); br=P[n].pop('braid',0); lo=P[n].pop('loose',0)
        H,C=build(n)[1:3]; P[n].update({a:b for a,b in (('pony',pony),('bun',bun),('braid',br),('loose',lo)) if b}); X3=np.concatenate([r[0] for r in C.raw]); rb=np.maximum(radial(prj(X3),60,.05),rk); e=(rs-rb)*(np.abs(TG)<1.75); L_.append(round(float(np.abs(e[np.abs(TG)<1.75]).mean()/2.3*100),2))
        if k<it-1 and n!='sajan': hv=np.clip(hv+gaussian_filter1d(e,.8,mode='wrap')*1.1,0,1.2)
    print(n,'hair outline off by, % of face height:',L_,'rise',np.round(hv[18:55:4],2),flush=True)
if __name__=='__main__':
    for n in sys.argv[1].split(','): run(n)
