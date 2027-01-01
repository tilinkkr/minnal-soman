import fit,pickle,time; from fit import *
names=sys.argv[1].split(','); R_=int(sys.argv[2]); S=400
DET='''import sys,numpy as np
from lm import *
O={}
for n in sys.argv[2:]:
    im=Image.open(f"fitd/{n}.jpg"); L=find(im)
    if L is None: print("none",n); continue
    O[n]=L
np.savez(sys.argv[1],**O)'''
open('det.py','w').write(DET)
tri=lambda L,S:np.c_[L[:468,0]/S*2-1,1-L[:468,1]/S*2]
want={n:tri(SKL[n],960) for n in names}; ask={n:want[n].copy() for n in names}; st={n:None for n in names}; best={n:(9,) for n in names}
fh=lambda n:np.ptp(want[n][OVAL,1])
for k in range(R_):
    for n in names: st[n]=solve(n,ask[n],st[n]); face(n,st[n]['V'],st[n]['q'],f'fitd/{n}.jpg',S,8)
    o=f'det{os.getpid()}.npz'; subprocess.run(['mp/bin/python','det.py',o]+names,stderr=subprocess.DEVNULL); z=np.load(o)
    for n in names:
        if n not in z: continue
        g=tri(z[n],S); e=want[n]-g; r=np.sqrt((e**2).sum(1))/fh(n)*100; m=lambda I:round(float(r[I].mean()),2); tot=np.average(r,weights=WT); print(k,n,'total',round(tot,2),'lips',m(LIPS),'eyes',m(EYEX+EYE),'brows',m(BRO),'nose',m(NOSE),'oval',m(OVAL),flush=True)
        if tot<best[n][0]: best[n]=(tot,dict(st[n],err=r)); os.replace(f'fitd/{n}.jpg',f'fitd/{n}_best.jpg'); pickle.dump(best[n],open(f'fitd/{n}.pkl','wb'))
        ask[n]=ask[n]+np.clip(e,-.06,.06)*.7
