# Lays values from the mesh onto its texture layout.
import numpy as np
def rasterise(attrs,tris,uvt,T,N):
    """attrs (nv,k) -> N x N x k map in UV space (row 0 = top), plus mask"""
    k=attrs.shape[1]; O=np.zeros((N,N,k),'f4'); M=np.zeros((N,N),bool)
    for t,u in zip(tris,uvt):
        p=T[u].copy(); p[:,0]*=N; p[:,1]=(1-p[:,1])*N
        x0,y0=np.floor(p.min(0)-.5).astype(int).clip(0,N-1); x1,y1=np.ceil(p.max(0)+.5).astype(int).clip(0,N-1)
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
        if abs(d)<1e-9: continue
        a=((p[1,1]-p[2,1])*(X-p[2,0])+(p[2,0]-p[1,0])*(Y-p[2,1]))/d; b=((p[2,1]-p[0,1])*(X-p[2,0])+(p[0,0]-p[2,0])*(Y-p[2,1]))/d; c=1-a-b
        m=(a>-.02)&(b>-.02)&(c>-.02)
        v=a[...,None]*attrs[t[0]]+b[...,None]*attrs[t[1]]+c[...,None]*attrs[t[2]]
        O[y0:y1+1,x0:x1+1][m]=v[m]; M[y0:y1+1,x0:x1+1]|=m
    return O,M
