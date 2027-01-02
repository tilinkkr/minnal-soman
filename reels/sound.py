"""python reels/sound.py r1   Original score + sound effects + voices for one reel, all synthesised here, then joined to the picture."""
import sys, json, subprocess, wave, os, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SR=48000; FPS=30; R=np.random.default_rng(5); rid=sys.argv[1]; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
E=json.load(open(f'reels/_raw/{rid}/events.json',encoding='utf8')); T=E['frames']/FPS; N=int(T*SR)+SR; tl=lambda s:np.arange(int(s*SR))/SR
def filt(x,lo=None,hi=None,o=2):
    if lo and hi: return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),x)
    return sosfilt(butter(o,lo or hi,'high' if lo else 'low',fs=SR,output='sos'),x)
def add(b,x,t,g=1.,pan=0.):
    i=int(t*SR); 
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N-i)
    if n>0: b[0,i:i+n]+=x[:n]*g*min(1,1-pan); b[1,i:i+n]+=x[:n]*g*min(1,1+pan)
def load(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).astype(float)
# --- instruments ---
def drum(f0,f1,d,noise=.3,dec=6): t=tl(d); f=f1+(f0-f1)*np.exp(-t*28); return np.tanh(1.6*(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*dec)+noise*filt(R.standard_normal(len(t)),900,6000)*np.exp(-t*70)))
CH=[drum(420,250,.22,.9,24),drum(560,330,.16,1.0,34),drum(300,170,.35,.6,14)]   # chenda-like: tight high strokes and a low one
KICK=drum(150,46,.5,.25,9); BOOM=drum(95,30,2.4,.5,1.9)
ILA=filt(R.standard_normal(int(.35*SR)),5200,12000)*np.exp(-tl(.35)*13)*.5+sum(np.sin(2*np.pi*f*tl(.35))*np.exp(-tl(.35)*11) for f in(3170,4210,5630))*.09   # small cymbals
def pluck(f,d=.5): t=tl(d); return (sum(np.sin(2*np.pi*f*k*t+.3*k)*np.exp(-t*(5+2.4*k))/k for k in range(1,7)))*np.minimum(1,t*400)*.5
def pad(fs,d):
    t=tl(d); x=np.zeros((2,len(t)))
    for f in fs:
        for c in(0,1):
            for de in(-.006,0,.007): p=(f*(1+de+(.001 if c else 0))*t+R.random())%1; x[c]+=2*p-1
    x=np.stack([filt(c,hi=900) for c in x]); return x*np.minimum(1,t/.4)*np.minimum(1,(d-t)/.4)/(3*len(fs))
def riser(d): t=tl(d); k=t/d; n=R.standard_normal(len(t)); return (filt(n,700,3000)*k**2*.5+filt(n,3000,9000)*k**4*.7+np.sin(2*np.pi*np.cumsum(180*2**(k*2.2))/SR)*k**3*.35)*np.minimum(1,(d-t)*60)
def whoosh(d=.45): t=tl(d); return filt(R.standard_normal(len(t)),500,5000)*np.sin(np.pi*t/d)**2*1.2
def scratch(): t=tl(.38); f=1500*np.abs(np.sin(t*21))+180; return (np.sin(2*np.pi*np.cumsum(f)/SR)*.4+filt(R.standard_normal(len(t)),800,5000)*np.abs(np.sin(t*21)))*np.exp(-t*5)
def rewind(): t=tl(.5); f=500+2400*t/.5+160*np.sin(2*np.pi*31*t); return (np.sin(2*np.pi*np.cumsum(f)/SR)*.25+filt(R.standard_normal(len(t)),1500,8000)*.35)*np.sin(np.pi*t/.5)**.5
def thunder(): t=tl(3.2); n=R.standard_normal(len(t)); return (filt(n,1200,9000)*np.exp(-t*16)*1.1+filt(n,hi=170)*3.2*np.exp(-t*1.3)*(1+.6*np.sin(t*17+2*np.sin(t*5)))*np.minimum(1,t*30))
def zap(d=.5): t=tl(d); return filt(np.sign(np.sin(2*np.pi*100*t))*R.standard_normal(len(t))*(R.random(len(t)//480+1).repeat(480)[:len(t)]>.45),1800,11000)*np.minimum(1,(d-t)*20)*.8
def punch(): t=tl(.32); return drum(210,55,.32,.8,13)*.9+filt(R.standard_normal(len(t)),700,3800)*np.exp(-t*34)*1.2
def pop(): t=tl(.12); return np.sin(2*np.pi*np.cumsum(500+3800*t)/SR)*np.exp(-t*30)
def ding(): t=tl(1.1); return sum(np.sin(2*np.pi*f*t)*np.exp(-t*4)*g for f,g in((1318,.4),(1976,.35),(2637,.12)))
# --- score: one mood per reel (bpm, root, scale, chords as scale steps) ---
M={'chase':(152,55.0,[0,1,4,5,7,8,11],[0,0,3,1]),'betray':(92,49.0,[0,1,3,6,7,8,11],[0,5,0,1]),'fight':(144,51.9,[0,2,3,5,7,8,10],[0,5,3,4]),'mystery':(84,46.2,[0,2,3,6,7,8,11],[0,0,5,1]),'proud':(120,58.3,[0,2,4,7,9],[0,3,4,0]),'wonder':(100,55.0,[0,2,4,7,9],[0,3,4,0]),'tender':(76,49.0,[0,2,3,5,7,8,10],[0,5,2,6])}
bpm,root,sc,prog=M[E['mood']]; bt=60/bpm; music=np.zeros((2,N)); fx=np.zeros((2,N)); vox=np.zeros((2,N)); note=lambda k,o=1:root*2**o*2**((sc[k%len(sc)]+12*(k//len(sc)))/12)
B=E['beats']; hookEnd=max(b['f0']+b['n'] for b in B if b.get('hook'))/FPS; cta=[b for b in B if b.get('cta')][0]['f0']/FPS; peak=[b['f0']/FPS for b in B if b.get('beat') or b.get('fx')=='boom']; full=peak[0] if peak else hookEnd
freeze=[(b['f0']/FPS,(b['f0']+b['n'])/FPS) for b in B if b.get('black')]; hq=[b for b in B if b.get('hook')][1]['f0']/FPS
stop=lambda t:(E['mood']!='proud' and hq<=t<hookEnd) or any(a<=t<b for a,b in freeze)
bar=0; t=0. if not E.get('song') else T
while t<T:
    c=prog[bar%4]; lv=.55 if t<hookEnd else .8 if t<full else 1.
    if not stop(t): p=pad([note(c),note(c+2),note(c+4)],4*bt+.4); i=int(t*SR); n=min(p.shape[1],N-i); music[:,i:i+n]+=p[:,:n]*.30*lv
    for k in range(16):
        u=t+k*bt/4
        if u>T-.2 or stop(u): continue
        slow=E['mood'] in('betray','mystery','tender')
        if slow:
            if k in(0,2): add(music,KICK,u,.75*lv if k==0 else .5*lv)
            if k%4==0 or k in(6,14): add(music,pluck(note(c+[0,4,2,5,7,4,2,1][k//2],2),.9),u,.22*lv,.35 if k%8 else -.35)
            if u>=full and k in(8,11,14): add(music,CH[2],u,.28)
        else:
            if k%4==0: add(music,KICK,u,.72*lv)
            add(music,pluck(note(c+[0,2,4,2,7,4,2,4][k%8],2 if k%8<6 else 3),.3),u,.15*lv,.4*(-1)**k)
            if u>=hookEnd:
                if k in(0,3,6,8,10,11,14): add(music,CH[(k*7)%2],u,(.34 if k%4==0 else .22)*lv,.25)
                if k in(4,12): add(music,CH[2],u,.42*lv,-.2)
                if k%4==2: add(music,ILA,u,.16*lv)
                if u>=full and k%2: add(music,CH[1],u,.17,-.3)
        if k in(0,6,10) and u>=hookEnd: b=tl(.5); add(music,np.tanh(2*np.sin(2*np.pi*note(c,0)*b))*np.exp(-b*4)*np.minimum(1,b*200),u,.34*lv)
    bar+=1; t+=4*bt
# --- accents that follow the cuts ---
add(fx,BOOM,0,.95); add(fx,riser(min(1.4,hq)),hq-min(1.4,hq),.4)
for f,k in E['cuts']:
    t=f/FPS
    if k=='scratch': add(fx,scratch(),t,.6); add(fx,BOOM,t,.5)
    elif k=='rewind': add(fx,rewind(),t-.05,.5)
    elif k=='flash': add(fx,whoosh(),t-.25,.5); add(fx,KICK,t,.6)
    elif k=='boom': add(fx,riser(1.1),t-1.1,.42); add(fx,BOOM,t,.95)
    elif t>0: add(fx,whoosh(.3),t-.18,.16)
for b in B:
    if b.get('fx')=='boom': add(fx,riser(1.1),b['f0']/FPS-1.1,.42); add(fx,BOOM,b['f0']/FPS,.95)
    if b.get('black'): add(fx,thunder(),b['f0']/FPS,.8)
add(fx,riser(1.2),cta-1.2,.4); add(fx,BOOM,cta,.8); add(fx,ding(),cta+.05,.35)
# --- a real song under the reel: muffled while the hook is spoken, one half beat of air, then wide open exactly on the drop ---
SONG=E.get('song')
if SONG:
    raw=subprocess.run(['ffmpeg','-v','error','-i',f"reels/music/{SONG.get('file','song')}.mp3",'-vn','-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout; s=np.frombuffer(raw,np.float32).astype(float).reshape(-1,2).T; drop=SONG['f']/FPS; a=int((SONG['at']-drop)*SR); assert a>=0,'song starts too late'
    s=s[:,a:a+N]; music[:,:s.shape[1]]=s; music/=np.sqrt((music[:,int(drop*SR):int((drop+4)*SR)]**2).mean()); music*=.20; d=int(drop*SR); low=np.stack([filt(c,hi=750,o=2)*1.25+c*.10 for c in music]); x=np.zeros(N); x[d:]=1.; music=low*(1-x)+music*x; g=np.ones(N); h=int(SONG.get('beat',.4311)/2*SR); g[d-h:d-int(.01*SR)]=.12; r=int(.02*SR); g=fftconvolve(g,np.ones(r)/r,'same'); music*=g; i=int(T*SR); f=int(.7*SR); music[:,i-f:i]*=np.linspace(1,0,f)**1.5; music[:,i:]=0; add(fx,riser(1.3),drop-1.3,.35)
last={}
for f,k,v in E['ev']:
    t=f/FPS
    if t-last.get(k,-9)<{'static':.35,'step':.2,'thunder':1.2}.get(k,.07): continue
    if k in('engine','static') and v<.12: continue
    if k=='engine': continue
    last[k]=t
    if k=='punch': add(fx,punch(),t,.75)
    elif k=='thud': add(fx,drum(120,42,.5,.5,8),t,.6)
    elif k in('whoosh','swing'): add(fx,whoosh(.28),t-.05,.32)
    elif k=='thunder': add(fx,thunder(),t,.7)
    elif k=='static': add(fx,zap(.4),t,.32*min(1,v))
    elif k=='smash': add(fx,filt(R.standard_normal(int(.5*SR)),1500,9000)*np.exp(-tl(.5)*11),t,.5)
    elif k=='clink': add(fx,ding()[:SR//2]*np.exp(-tl(.5)*8),t,.25)
eng=np.zeros(N)
for f,k,v in E['ev']:
    if k=='engine': i=int(f/FPS*SR); eng[i:i+SR//FPS]=min(1,abs(v))
if eng.any():
    from scipy.ndimage import uniform_filter1d as uf
    e=uf(eng,SR//6); ph=np.cumsum(38+34*e)/SR; x=filt(np.tanh(3*np.sin(2*np.pi*ph)+1.5*np.sin(2*np.pi*2*ph+1))+.25*R.standard_normal(N),60,1400)*np.minimum(1,e*2); fx+=x*.10
# --- voices ---
def bright(x): x=filt(x,85); x=x+.55*filt(x,2600); act=x[np.abs(x)>.02]; x=x/(np.sqrt((act**2).mean())+1e-6)*.17; return np.tanh(x*1.25)/1.1
# Smooth narrator: a little chest, less nose, softened s-sounds, even loudness, then a touch of tape warmth and no harsh top.
def smooth(x):
    from scipy.ndimage import uniform_filter1d as uf
    env=lambda y,ms: np.sqrt(uf(y**2,int(ms*SR/1000))+1e-12)
    x=filt(x,75); x=x/(np.sqrt((x[np.abs(x)>.02]**2).mean())+1e-9)*.17
    x=x+.28*filt(x,110,260)-.16*filt(x,800,1400)+.18*filt(x,2600,5200)
    s=filt(x,5200,10500); ratio=env(s,6)/(env(x,30)+1e-4); x=x-s*(1-np.minimum(1,.20/np.maximum(ratio,1e-3)))*.8
    e=uf(env(x,20),int(.03*SR)); x=x*np.minimum(1,(.14/np.maximum(e,1e-4)))**.5
    x=np.tanh(1.5*x+.06)-np.tanh(.06); x=filt(filt(x,40),hi=14000); return x/(np.sqrt((x[np.abs(x)>.02]**2).mean())+1e-9)*.17
for b in B:
    if not(b.get('say') or b.get('line')): continue
    x=load(f"reels/voice/{b['say']}.wav" if b.get('say') else f"public/voices/{b['line']}.mp3"); x=smooth(x) if SONG and SONG.get('file') else bright(x); add(vox,x,b['f0']/FPS,1.)
FEEL={'tense':(.5,1.),'soft':(.45,.88),'warm':(.25,.96),'hot':(.18,1.06),'cta':(.18,1.04)}   # room echo and loudness for each feeling
send=vox*.22
for b in B:
    if b.get('say') and b.get('feel'): i,j=int(b['f0']/FPS*SR),int((b['f0']+b['n'])/FPS*SR); e,l=FEEL[b['feel']]; vox[:,i:j]*=l; send[:,i:j]=vox[:,i:j]*e
# No narrator in this reel yet: the words land with a soft click and a low swell instead.
if any(b.get('text') and not b.get('say') for b in B):
    for b in B:
        if b.get('text') and not b.get('say'): add(fx,pop(),b['f0']/FPS+.02,.22)
ir=np.stack([R.standard_normal(int(1.5*SR))*np.exp(-tl(1.5)*4.2) for _ in(0,1)]); ir=np.stack([filt(c,300,6000) for c in ir]); ir/=np.sqrt((ir**2).sum(1,keepdims=True)); wet=np.stack([fftconvolve(.5*music[c]+fx[c]*.8+send[c],ir[c])[:N] for c in(0,1)])
env=np.abs(vox).max(0); k=int(.18*SR); from_=np.convolve; env=fftconvolve(env,np.ones(k)/k,'same'); duck=1-.62*np.clip(env/.05,0,1)
mono=lambda x:float(np.sqrt((x**2).mean()))
mix=music*.62*duck+fx*.62*(1-.4*np.clip(env/.05,0,1))+wet*.16*duck+vox*1.55
if SONG: mix=music*(1-.70*np.clip(env/.05,0,1))+fx*.34*(1-.5*np.clip(env/.05,0,1))+np.stack([fftconvolve(send[c],ir[c])[:N] for c in(0,1)])*.14+vox*1.55
mix=mix[:,:int(T*SR)]; fade=np.minimum(1,(len(mix[0])-np.arange(len(mix[0])))/(SR*.12)); mix=np.tanh(mix*fade*.9)
w=wave.open(f'reels/_raw/{rid}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix,-1,1).T*32000).astype('<i2').tobytes()); w.close()
name=E['name']; os.makedirs('reels/out',exist_ok=True); src=f'reels/_raw/{rid}.wav'
j=subprocess.run(['ffmpeg','-hide_banner','-i',src,'-af','loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json','-f','null','-'],capture_output=True,text=True).stderr; m=json.loads(j[j.rindex('{'):j.rindex('}')+1])
subprocess.run(['ffmpeg','-v','error','-y','-i',f'reels/_raw/{name}.mp4','-i',src,'-af',f"loudnorm=I=-14:TP=-1.5:LRA=9:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']},aresample=48000",'-c:v','libx264','-preset','medium','-crf','20','-maxrate','14M','-bufsize','28M','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-threads','5','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',f'reels/out/{name}.mp4'],check=True)
v=vox[:,:int(T*SR)]*1.55; a=env[:int(T*SR)]>.02; bed=mix-np.tanh(v*.9); print(name,f'{T:.1f}s') if not a.any() else print(name,f'{T:.1f}s  voice over music while speaking: {20*np.log10(mono(v[:,a])/mono(bed[:,a])):.1f} dB  loudness in {m["input_i"]}')
