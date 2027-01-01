"""Cuts the vehicle sounds in public/sfx out of free recordings (docs/vehicles.md lists them). Needs numpy, scipy and ffmpeg.
python3 tools/sfx/cut.py FOLDER, where FOLDER holds the recordings as <freesound number>.mp3"""
import numpy as np
from scipy.signal import butter,sosfiltfilt
import subprocess,sys,json,os
SR=22050; SRC=sys.argv[1]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","public","sfx")
def load(i): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f"{SRC}/{i}.mp3","-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True,check=True).stdout,np.float32)
def hp(x,f): return sosfiltfilt(butter(2,f,'high',fs=SR,output='sos'),x)
def track(x,lo,hi,hop=.025):
    """Firing rate against time: the best row of harmonics in each frame, joined up so that it can't jump."""
    N=4096; W=np.hanning(N); P=np.pad(x,N//2); H=int(hop*SR); F=np.geomspace(lo,hi,90); T=range(0,len(x),H); C=[]
    for a in T:
        S=np.sqrt(np.abs(np.fft.rfft(P[a:a+N]*W,4*N))); S/=S.mean()+1e-9; r=SR/(4*N); h=np.arange(1,9)[:,None]; v=S[np.round(h*F/r).astype(int)]-.5*S[np.round((h-.5)*F/r).astype(int)]-.5*S[np.round((h+.5)*F/r).astype(int)]; C.append((v*np.array([1,1,1,.8,.7,.6,.5,.4])[:,None]).sum(0))
    C=np.array(C); D=-np.abs(np.arange(90)[:,None]-np.arange(90)[None])*.35; B=C[0]; K=[]
    for c in C[1:]: M=B[None]+D; j=M.argmax(1); K.append(j); B=c+M.max(1)
    p=[B.argmax()]
    for j in K[::-1]: p.append(j[p[-1]])
    f=F[np.array(p[::-1])]; f=np.convolve(np.pad(f,3,'edge'),np.hanning(9)[1:-1]/4,'valid'); return np.array(T)/SR,f,C.max(1).mean()
def loop(i,t0,t1,lo,hi,per=1,most=2.2,to=None,cut=32):
    x=hp(load(i)[int(t0*SR):int(t1*SR)].astype(float),cut); T,f,c=track(x,lo,hi); n=np.arange(len(x)); fi=np.interp(n/SR,T,f); to=to or float(np.median(f))
    e=np.sqrt(np.convolve(x*x,np.ones(int(.15*SR))/int(.15*SR),'same'))+1e-5; x=x/e # an even level through a rev
    ph=np.cumsum(fi)/SR; m=int(ph[-1]/to*SR); y=np.interp(np.arange(m)/SR*to,ph,n); y=np.interp(y,n,x) # every firing now takes the same time
    X=int(.06*SR); cyc=per/to*SR; best=None
    for k in range(int(.45*min(len(y)-X,most*SR)/cyc),int(min(len(y)-2*X,most*SR)/cyc)+1):
        if k<1: continue
        L=int(round(k*cyc))
        for s in range(0,max(1,len(y)-L-X),max(1,(len(y)-L-X)//12+1)):
            for d in range(-int(SR*.003),int(SR*.003),6):
                if s+L+d+X>len(y): continue
                a,b=y[s:s+X],y[s+L+d:s+L+d+X]; r=np.dot(a,b)/np.sqrt(np.dot(a,a)*np.dot(b,b)+1e-9)+.06*k*cyc/SR
                if best is None or r>best[0]: best=(r,s,L+d)
    r,s,L=best; o=y[s:s+L].copy(); w=np.sin(np.linspace(0,np.pi/2,X)); q=max(0,r-.06*L/SR); g=1/np.sqrt(1+2*q*w*np.cos(np.linspace(0,np.pi/2,X))); o[:X]=(y[s:s+X]*w+y[s+L:s+L+X]*w[::-1])*g # the end flows into the start
    o*=.17/o.std(); o=np.tanh(o/.8)*.8; print(f'{i} {t0}-{t1}: {L/SR:.2f}s at {to:.1f} Hz (was {f.min():.0f}-{f.max():.0f}, clear {c:.1f}) seam {q:.2f}'); return o,to
def one(i,t0,t1,rate=1,rms=.16,inn=.008,out=.06,cut=60):
    """A single sound: cut, level, short fades. rate: played faster or slower."""
    x=hp(load(i)[int(t0*SR):int(t1*SR)].astype(float),cut); n=int(len(x)/rate); x=np.interp(np.arange(n)*rate,np.arange(len(x)),x); a,b=int(inn*SR),int(out*SR); x[:a]*=np.linspace(0,1,a); x[-b:]*=np.linspace(1,0,b)**2
    h=int(.05*SR); loud=np.sort([x[q:q+h].std() for q in range(0,max(1,len(x)-h),h)])[-max(1,len(x)//h//3):].mean(); return np.tanh(x*rms/loud/.9)*.9
def noise(i,t0,t1,most=2.5,cut=200,rms=.17):
    """A hiss or a squeal with no beat to keep: a long soft join is enough."""
    x=hp(load(i)[int(t0*SR):int(t1*SR)].astype(float),cut); e=np.sqrt(np.convolve(x*x,np.ones(SR//4)/(SR//4),'same'))+1e-5; x/=e; X=int(.25*SR); L=min(len(x)-X,int(most*SR)); w=np.sin(np.linspace(0,np.pi/2,X)); o=x[:L].copy(); o[:X]=x[:X]*w+x[L:L+X]*w[::-1]; o*=rms/o.std(); return np.tanh(o/.8)*.8
# loops: recording, from, to, and the range in which its firing rate lies, Hz. range: the firing rate heard at idle and at full turns. start and horn: recording, from, to, speed.
K={
 'bullet':dict(range=[10.5,58],loops=[('825379',3.2,5.6,8,18),('274962',10.6,12.3,8,24),('274962',5.7,6.7,20,60),('274962',7.15,7.8,30,90)],start=('825379',1.0,2.7),horn=('451697',1.18,1.72,.82)),
 'scooter':dict(range=[15,92],loops=[('448131',23,24.6,10,20),('448130',14.3,15.3,32,55),('448130',5.8,7.3,45,80),('448131',15,16.3,65,105)],start=('448131',.1,1.6),horn=('461679',.38,.85,1)),
 'auto':dict(range=[15.5,90],loops=[('353664',13.5,17,10,24),('158891',105.5,108.8,25,45),('158891',62,70,40,65),('158891',58,61,60,95)],start=('127592',12.62,14.2),horn=('882290',0,1.1,.74)),
 'car':dict(range=[32,125],loops=[('546814',9,21,26,40),('573177',11,21,50,85),('573177',40,41.6,90,145)],start=('573177',2.1,4.0),horn=('828939',.55,1.45,1)),
 'hatch':dict(range=[40,118],loops=[('686742',10,18.5,35,55),('686742',20,21.5,50,110)],start=('511766',5.2,7.2),horn=('547667',.2,.95,1)),
 'jeep':dict(range=[27,96],loops=[('500193',4,10.3,24,40),('616811',4.5,7,35,65),('616811',10.5,14,50,85),('616811',20.5,23,60,100)],start=('500193',.93,2.6),horn=('635681',0,.7,1)),
 'goods':dict(range=[28,96],loops=[('448217',69,74,20,38),('448217',30,34.5,45,75),('448217',41,46,60,120)],start=('622829',3.0,5.1),horn=('635681',1.72,2.9,1)),
 'lorry':dict(range=[31,104],loops=[('405086',1,8,30,55),('405086',9.5,11.8,35,65),('405086',22,26,55,95),('405086',15,17.3,80,125)],start=('435656',.75,3.0),horn=('371450',1.4,3.55,1)),
 'bus':dict(range=[30,138],loops=[('453415',2,24,20,40),('451692',5,24,35,55),('451692',26,28.3,85,120),('451692',155,169,110,170)],start=('868287',.0,1.7,.9),horn=('570603',1.0,2.5,1)),
 'cycle':dict(loops=[],horn=('828919',.0,2.0,1)),
}
os.makedirs(OUT,exist_ok=True); G=int(.12*SR); D={}
def pack(name,parts):
    """One file for each machine: every loop runs on a little past both ends, so the packing can't be heard at the join."""
    y=[]; at=0; P={}
    for k,x,lp in parts: p=np.concatenate([x[-G:],x,x[:G]]) if lp else np.concatenate([np.zeros(G),x,np.zeros(G)]); P.setdefault(k,[]).append([round((at+G)/SR,4),round(len(x)/SR,6)]); y.append(p); at+=len(p)
    f=os.path.join(OUT,name+'.mp3'); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-map_metadata','-1','-b:a','56k',f],input=np.concatenate(y).astype(np.float32).tobytes(),check=True); print(name,f'{at/SR:.1f}s',os.path.getsize(f)); return P
for k,v in K.items():
    L=[loop(*q) for q in v['loops']]; L.sort(key=lambda q:q[1]); p=[('loops',o,1) for o,_ in L]
    if 'start' in v: p.append(('start',one(*v['start'],out=.35),0))
    p.append(('horn',one(*v['horn']),0)); P=pack(k,p); D[k]={**P,'f':[round(f,2) for _,f in L],**({'range':v['range']} if L else {})}
D['road']=pack('road',[('skid',noise('71738',8.05,10.6,2.2,400),1),('wet',noise('768514',3.4,6.1,2.3,500),1),('wheel',noise('274481',0,2.03,1.7,800),1),('door',one('474048',2.0,2.6,1,.2,.004,.2),0),('air',one('801435',.94,1.6,1,.2,.004,.3,200),0)])
json.dump(D,open(os.path.join(os.path.dirname(OUT),'..','src','audio','recorded.json'),'w'),separators=(',',':'))
