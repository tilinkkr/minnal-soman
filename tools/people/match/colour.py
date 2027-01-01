# measures skin and hair colour on the sketch and on the render at the same places, and corrects ours
from fit import *; from scipy.ndimage import binary_erosion,zoom
F='fit_out/'
for n in sys.argv[1].split(','):
    z=np.load(f'fitd/{n}_sk.npz'); S0=400; im=np.asarray(Image.fromarray(z['im']).resize((S0,S0),Image.LANCZOS))/255.; g=np.asarray(Image.fromarray(z['seg'].astype('u1')).resize((S0,S0),0)); re=np.asarray(Image.open(f'fitd/{n}_h.jpg').convert('RGB').resize((S0,S0)))/255.
    d=dict(np.load(F+n+'.npz')); sk=d['skin']@[.3,.5,.2]; l=im@[.3,.5,.2]; m=binary_erosion(g==3,iterations=6)&(l>.72*sk)&(l<1.3*sk)&((re@[.3,.5,.2])>.12); hm=binary_erosion(g==1,iterations=5)&((re@[.3,.5,.2])<.75 if P[n]['hair']>'#8' else (re@[.3,.5,.2])<.45)
    a,b=L(im[m]).mean(0),L(re[m]).mean(0); t=d.get('tone',hexl(P[n]['tone'])); t2=np.clip(t*(a/b)**.85,0,.9); h=d.get('hairc',hexl(P[n]['hair']))
    if hm.sum()>300: ha,hb=L(im[hm]).mean(0),L(re[hm]).mean(0); h0=hexl(P[n]['hair']); k=float(np.clip((h.mean()*(ha.mean()/max(hb.mean(),1e-3))**.8)/h0.mean(),.7,2.2 if h0.mean()<.1 else 1.1)); h=(ha/ha.mean()*.6+h0/h0.mean()*.4)*h0.mean()*k
    de=np.abs(S(a)-S(b)).mean()*100; print(n,'skin sketch',hx_(a),'render',hx_(b),'off %.1f%%'%de,'| hair',(hx_(ha),hx_(hb)) if hm.sum()>300 else '-','->',hx_(t2),hx_(h)); d['tone']=t2; d['hairc']=h; np.savez_compressed(F+n+'.npz',**d); np.savez(f'fitd/{n}_col.npz',tone=t2,hairc=h)
