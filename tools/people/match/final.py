# the finished pictures against the sketches: face points, hair outline
import sys; from lm import *
SKL=np.load('sk_lm.npz'); OV=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
F=dict(eyes=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246,263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466],brows=[70,63,105,66,107,55,65,52,53,46,300,293,334,296,336,285,295,282,283,276],nose=[168,6,197,195,5,4,1,2,98,97,326,327,48,278],mouth=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185,78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191],face=OV)
T=[]
for n in SK:
    im=Image.open(f'fitd/{n}_h.jpg'); g=find(im); a=SKL[n][:468,:2]/960
    if g is None: print(n,'none'); continue
    b=g[:468,:2]/im.size[0]; h=np.ptp(a[OV,1]); e=np.hypot(*(a-b).T)/h*100; r=[e[v].mean() for v in F.values()]; T.append(r+[np.concatenate([e[v] for v in F.values()]).mean()]); print(f'{n:12s}',' '.join(f'{k} {x:.2f}' for k,x in zip(F,r)),'all %.2f'%T[-1][-1])
print('mean',np.round(np.mean(T,0),2),'worst',np.round(np.max(T,0),2))
