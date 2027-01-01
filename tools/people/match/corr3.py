import os
from person import *
V=np.load('corr_V.npy'); z=np.load('corr_lm.npz'); L=z['0'][:468,:2]/960; X=np.c_[(L[:,0]-.5)*3,8-(L[:,1]-.5)*3]
n=vnorm(V,TR); front=np.unique(TR); front=front[(n[front,2]>-.1)&(V[front,2]>.35)]; A=V[TR]; T=[];W=[];miss=0
for p in X:
    a,b,c=A[:,0,:2],A[:,1,:2],A[:,2,:2]; d=(b[:,1]-c[:,1])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,1]-c[:,1]); d=np.where(abs(d)<1e-12,1e-12,d)
    u=((b[:,1]-c[:,1])*(p[0]-c[:,0])+(c[:,0]-b[:,0])*(p[1]-c[:,1]))/d; v=((c[:,1]-a[:,1])*(p[0]-c[:,0])+(a[:,0]-c[:,0])*(p[1]-c[:,1]))/d; w=1-u-v
    i=np.where((u>=0)&(v>=0)&(w>=0))[0]; zz=u[i]*A[i,0,2]+v[i]*A[i,1,2]+w[i]*A[i,2,2]
    d2=((V[front,:2]-p)**2).sum(1)**.5; near=front[np.where(d2<d2.min()+.03)[0]]; j=near[np.argmax(V[near,2]-4*((V[near,:2]-p)**2).sum(1)**.5)]
    if len(i) and zz.max()>V[j,2]-.06: k=i[zz.argmax()]; T.append(TR[k]); W.append([u[k],v[k],w[k]])
    else: miss+=1; T.append([j]*3); W.append([1,0,0])
np.savez('corr.npz',T=np.array(T),W=np.array(W)); P=(V[np.array(T)]*np.array(W)[...,None]).sum(1); print('snapped',miss,'max err',np.abs(P[:,:2]-X).max(0), np.sort(((P[:,:2]-X)**2).sum(1)**.5)[-12:])
# check depth with the turned views
for a in (-35,35):
    q=z[str(a)][:468,:2]/960; X2=np.c_[(q[:,0]-.5)*3,8-(q[:,1]-.5)*3]; r=np.radians(a); xx=(P[:,0])*np.cos(r)-(P[:,2]-.5)*np.sin(r); e=np.c_[xx,P[:,1]]-X2; print(a,np.median(abs(e),0),np.percentile(abs(e),90,axis=0),'signed',np.median(e,0))
