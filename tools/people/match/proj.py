# Lays the sketch itself onto the fitted face: where brows, moustache, beard and hair are, and the drawn shading.
from fit import *; import pickle
from PIL import ImageFilter
from scipy.spatial import cKDTree
G_=512; N5=PM[::4,::4]; M5=MK[::4,::4]; I5=np.where(M5.ravel())[0]; J5=I5[cKDTree(N5.reshape(-1,3)[I5]).query(N5.reshape(-1,3)[I5]*[-1,1,1])[1]]
def sample(im,P,q):
    R=rot(q[:3]); p=(P@R.T)[...,:2]*q[3]+q[4:6]; S=im.shape[0]; x=np.clip((p[...,0]+1)/2*S-.5,0,S-1.01); y=np.clip((1-p[...,1])/2*S-.5,0,S-1.01); a=x.astype(int); b=y.astype(int); u=(x-a)[...,None]; v=(y-b)[...,None]; I=im.reshape(S,S,-1)
    return (I[b,a]*(1-u)+I[b,a+1]*u)*(1-v)+(I[b+1,a]*(1-u)+I[b+1,a+1]*u)*v
def sym(A,w,k):
    """k: how much of the far side's drawing is mixed into each side, besides what is hidden"""
    A=A.reshape(G_*G_,-1); w=w.ravel(); o=A*0; a=w[I5]; b=w[J5]*k+1e-4; b=np.where(a<w[J5],np.maximum(b,w[J5]-a*(1-k)),b); o[I5]=(A[I5]*a[:,None]+A[J5]*b[:,None])/(a+b)[:,None]; W=np.zeros(G_*G_); W[I5]=np.maximum(a,w[J5]); return o.reshape(G_,G_,-1),W.reshape(G_,G_)
def blur(A,s):
    from scipy.ndimage import gaussian_filter; return gaussian_filter(A,(s,s)+(0,)*(A.ndim-2))
def main(A):
    """only the large marks, no specks"""
    from scipy.ndimage import label,binary_dilation; g,k=label(A>.35); z=np.bincount(g.ravel(),minlength=k+1); z[0]=0; return A*binary_dilation(np.isin(g,np.where(z>.35*z.max())[0]) if k else A>9,iterations=2)
def greyseg(z):
    """her white hair was not found by the model: it is what is neither paper nor coloured skin, above the chin"""
    from scipy.ndimage import binary_opening,binary_closing,label; im=z['im']/255.; g=z['seg'].copy(); sat=(im.max(-1)-im.min(-1))/np.maximum(im.max(-1),.01); paper=binary_closing((im.min(-1)>.86),iterations=2); y=np.arange(960)[:,None]; x=np.arange(960)[None]; k=~paper&(sat<.24)&(im.max(-1)>.45)&(y<620)&(x>220)&(x<760)&(g!=4); k=binary_opening(binary_closing(k,iterations=5),iterations=4); l,c=label(k); k=l==np.argmax(np.bincount(l.ravel())[1:])+1; g[(y<330)&paper]=0; g[k]=1; return g
def go(n,dbg=False):
    c=P[n]; s=pickle.load(open(f'fitd/{n}.pkl','rb'))[1]; V,q=s['V'],s['q']; U_=rasterise(V,TR,TU,hum.T0,G_)[0]; nn=rasterise(vnorm(V,TR),TR,TU,hum.T0,G_)[0]; vis=sm(.10,.5,unit(nn)@rot(q[:3])[2])*(U_[...,2]>.1)*M5*(N5[...,1]>6.9)
    z=np.load(f'fitd/{n}_sk.npz'); im=z['im']/255.; z=dict(im=z['im'],seg=greyseg(z) if n=='saraswathi' else z['seg']); C,W=sym(sample(im,U_,q),vis,.35); hs=sample(((z['seg']==1)|((z['seg']==5)&(n=='josemon')))*1.,U_,q); Kf=sym(sample(((z['seg']==3)|(z['seg']==2))*1.,U_,q),vis,.35)[0][...,0]; H1,W1=sym(hs,vis,.0); H1=H1[...,0]
    x,y,zz=np.abs(N5[...,0]),N5[...,1],N5[...,2]; lum=lambda c:np.asarray(c)@[.3,.5,.2]; skin=(zz>.9)&(W>.5)&M5&(y>7.6)&(y<8.6)&(x<.6)&(Kf>.8)&(np.hypot((x-.31)/.22,(y-8.06)/.16)>1)&(C[...,0]>C[...,2]*1.15); cs=C[skin]; l_=lum(cs); S_=cs[(l_>np.percentile(l_,45))&(l_<np.percentile(l_,80))].mean(0)
    hx=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)])/255
    def m(col,a,b): d=col-S_; v=((C-S_)@d)/(d@d); return sm(a,b,v)*W
    dark=np.array([.10,.08,.07]); ey=np.exp(-(((x-.315)/.20)**2+((y-8.03)/.085)**2)**2)
    bc=hx(c['brow']) if 'brow' in c else dark
    br=m(bc,.48,.80)*(zz>.8)*sm(.66,.58,x)*sm(.03,.07,x)*sm(8.150,8.185,y+.06*sm(.3,.55,x))*sm(8.52,8.46,y)
    # the lips stay free of moustache
    lipu=np.interp(x,[0,.05,.1,.2,.255,.3],[7.50,7.515,7.505,7.46,7.44,7.30]); mo=np.zeros_like(x)
    if c.get('mous'): mo=m(hx(c['mcol']) if 'mcol' in c else dark,*((.15,.40) if 'mcol' in c else (.50,.82)))*(zz>.85)*c.get('mk',1)*sm(-.01,.02,y-lipu)*sm(7.80,7.74,y)*sm(.50,.42,x)*(1-sm(.05,.0,np.hypot(x-.1,y-7.72)))
    st=m(dark,.10,.62)*np.maximum(beard_m(N5),(c.get('mk',1)==0)*(zz>.85)*sm(-.01,.03,y-lipu)*sm(7.78,7.70,y)*sm(.42,.32,x)) if c.get('stub') else np.zeros_like(x)
    sp=c.get('specs'); br=np.clip(brow_d(N5,*c['browp']),0,1) if sp else main(br); mo=main(mo)*1. if c.get('mous') and c.get('mk',1) else mo; fr=sm(.80,.62,lum(C)/lum(S_))*(y>7.7)*(y<8.42) if sp else 0*x
    hide=np.clip(np.maximum.reduce([br,mo,sm(.2,.5,H1)*W,(ey>.5)*1.,blur(fr,1.)*2]),0,1); nl=sm(.25,.45,lum(C)/lum(S_))
    w=W*(1-hide)*sm(.5,.9,Kf)*sm(.35,.75,W)*np.maximum(nl,.05)*(1-((y>7.74)&(y<8.42)&(x<.70)&(np.abs(x-.02)>.07))*(1. if c.get('specs') else 0.))*(y<(8.33 if n=='josemon' else 8.95))+1e-3; lin=L(np.clip(C,0,1))/L(S_); lin=np.clip(lin,.25,1.5); sh=blur(lin*w[...,None],1.3)/blur(w,1.3)[...,None]; wf=blur(w,7.); flat=sm(.02,.35,wf)[...,None]; sh=sh*flat+(1-flat)
    o=dict(shade=sh,brow=br,mous=mo,stub=st*(1-mo),hair=H1*W1,hw=W1*(zz>.0)); Image.fromarray((np.clip(np.hstack([C*W[...,None],sh*.6]+[np.repeat(np.clip(o[k],0,1)[...,None],3,2) for k in ('brow','mous','stub','hair')]),0,1)*255).astype('u1')[150:380,:]).save(f'uv_{n}.jpg')
    np.savez_compressed(f'fitd/{n}_uv.npz',skin=S_,**{k:v.astype('f4') for k,v in o.items()}); return S_
if __name__=='__main__':
    for n in sys.argv[1].split(','): print(n,'#%02x%02x%02x'%tuple((go(n)*255).astype(int)))
