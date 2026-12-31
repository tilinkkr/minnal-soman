"""python reels/lips.py   Exact mouth shapes for reels 11-18. Learns how each Malayalam sound is spoken in these voices (a small hidden Markov
aligner trained on every recorded line of the four characters), finds when each sound is heard, and writes reels/voice/lips.json at 30 frames a second."""
import json, subprocess, os, re, numpy as np, librosa
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); SR=16000; H=160
JS="""import('./reels/script.js').then(async a=>{const {LINES}=await import('./src/story/script.js'),fs=await import('node:fs');const o={};const V={r11:'S',r12:'R',r13:'A',r14:'K',r15:'S',r16:'R',r18:'A'},W={'സോമൻ':'S','രാഘവൻ':'R','അമ്മ':'A','കോൺട്രാക്ടർ':'K'};for(const k in a.VO)if(V[k.slice(0,3)])o[k]=['reels/voice/'+k+'.wav',a.VO[k][0],V[k.slice(0,3)],1];for(const k in LINES)if(/^(hook|follow|strike|after|town|ember|forge|bridge|duel|clash|bout|rise|sky|fall|outro|scar)_/.test(k)&&W[LINES[k][0]]&&fs.existsSync('public/voices/'+k+'.mp3'))o[k]=['public/voices/'+k+'.mp3',LINES[k][1],W[LINES[k][0]],['duel_4','ember_4','clash_1','outro_4','bout_1','bout_2','rise_1','rise_2','rise_3','rise_4','fall_1','fall_2','sky_3','sky_4'].includes(k)?1:0];console.log(JSON.stringify(o))})"""
job=json.loads(subprocess.run(['node','-e',JS],capture_output=True,encoding='utf8',check=True).stdout)
# letter -> (sound class, natural length in 10 ms, mouth open / wide / round)
VS={'ാ':'A','ആ':'A','അ':'a','ി':'i','ഇ':'i','ീ':'I','ഈ':'I','ു':'u','ഉ':'u','ൂ':'U','ഊ':'U','െ':'e','എ':'e','േ':'E','ഏ':'E','ൊ':'o','ഒ':'o','ോ':'O','ഓ':'O','ൈ':'E','ഐ':'E','ൗ':'O','ഔ':'O','ൃ':'u'}
VM={'a':(7,.72,.12,0),'A':(13,1,.1,0),'i':(6,.34,.85,0),'I':(12,.34,1,0),'u':(6,.28,0,.85),'U':(12,.3,0,1),'e':(7,.52,.6,0),'E':(12,.58,.7,0),'o':(7,.6,0,.7),'O':(13,.66,0,.85),'@':(4,.3,.1,.1)}
CS={}
for ks,c in (('കഖഗഘഹ','k'),('ചഛജഝ','c'),('ടഠഡഢ','t'),('തഥദധ','t'),('റരഴ','r'),('ലള','l'),('നണഞങ','n'),('സശഷ','s'),('യ','y'),('വ','v'),('മ','m'),('പഫബഭ','p')):
    for k in ks: CS[k]=c
CM={'k':(6,.30,.1,0),'c':(8,.16,.45,.1),'t':(6,.20,.2,0),'r':(4,.28,.1,0),'l':(6,.30,.15,0),'n':(7,.20,.15,0),'s':(10,.12,.55,0),'y':(5,.28,.7,0),'v':(5,.10,.05,.35),'m':(7,0,0,.12),'p':(8,0,0,.15)}
CHIL={'ൻ':'n','ർ':'r','ൽ':'l','ൾ':'l','ൺ':'n','ം':'m'}
def phones(t):
    o=[('sil',10)]; i=0
    while i<len(t):
        k=t[i]; nx=t[i+1] if i+1<len(t) else ''
        if k in VS: o.append((VS[k],))
        elif k in CHIL: o.append((CHIL[k],))
        elif k in CS:
            if o[-1][0]==CS[k] and CM[CS[k]][1]<.31 and t[i-1:i]=='്': o[-1]=(CS[k],1.6)   # doubled consonant: one longer closure
            else: o.append((CS[k],))
            if nx=='്':
                i+=1; nn=t[i+1] if i+1<len(t) else ' '
                if nn not in CS: o.append(('@',))
            elif nx not in VS: o.append(('a',))
        elif k in ' ' : o.append(('gap',))
        elif k in '.,?!' and o[-1][0]!='sil': o.append(('sil',10))
        i+=1
    r=[]
    for p in o:
        if r and p[0]=='gap' and r[-1][0]=='sil': continue
        if p[0]=='sil' and r and r[-1][0]=='gap': r.pop()
        r.append(p)
    return r+([('sil',10)] if r[-1][0]!='sil' else [])
D={}
for id,(path,text,sp,use) in job.items():
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',path,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout,np.float32); x=x/np.abs(x).max()*.8
    M=librosa.feature.melspectrogram(y=x,sr=SR,n_fft=400,hop_length=H,n_mels=30,fmin=80,fmax=7600); C=librosa.feature.mfcc(S=np.log(M+1e-6),n_mfcc=13); F=np.vstack([C,librosa.feature.delta(C,width=5)]).T
    e=np.sqrt(M.sum(0)); L=np.clip(e/np.percentile(e,92),0,1.2); hf=np.log(M[22:].sum(0)+1e-6)-np.log(M[2:14].sum(0)+1e-6); D[id]=dict(F=F,L=L,hf=hf,ph=phones(text),sp=sp,use=use,n=len(L))
for sp in 'SRAK':
    ids=[i for i in D if D[i]['sp']==sp]; Z=np.concatenate([D[i]['F'][D[i]['L']>.15] for i in ids]); mu,sd=Z.mean(0),Z.std(0)+1e-6
    for i in ids: D[i]['Z']=np.clip((D[i]['F']-mu)/sd,-5,5)
CL=['sil']+list(VM)+list(CM); G=None
def info(p): return (VM.get(p[0]) or CM.get(p[0]) or (3,0,0,0))
def align(d):
    ph=d['ph']; n=d['n']; L=d['L']; sil=2.2*np.clip(L/.12,0,6)-1.0
    if G is None: loud=lambda c:{'v':3*(L-.95)**2,'c':3*(L-.5)**2,'s':3*(L-.4)**2-1.2*np.clip(d['hf'],-1,1.5)}['v' if c in VM else 's' if c in 'sc' else 'c']; em={c:loud(c) for c in CL if c!='sil'}
    else: em={c:np.minimum(60,(.5*((d['Z']-m)**2/v).sum(1)+.5*np.log(v).sum()))*.22 for c,(m,v) in G.items()}
    base=np.min(np.stack(list(em.values())),0); em={c:e-base for c,e in em.items()}; spoken=sum(info(p)[0]*(p[1] if len(p)>1 else 1) for p in ph if p[0] not in('sil','gap')); sc=(L>.12).sum()/spoken
    best=np.full(n+1,1e18); best[0]=0; back=[]
    for p in ph:
        c=p[0]
        if c in('sil','gap'): e=sil; nom,lo,hi,w=(12,0,140,.05) if c=='sil' else (2,0,60,.25)
        else: e=em[c]+3*(L<.05); nom=info(p)[0]*(p[1] if len(p)>1 else 1)*sc; lo,hi,w=2,int(nom*3.5)+4,1.6
        cs=np.concatenate([[0],np.cumsum(e)]); nb=np.full(n+1,1e18); bk=np.zeros(n+1,int)
        for m in range(lo,min(hi,n)+1):
            t=best[:n+1-m]+cs[m:]-cs[:n+1-m]+w*np.log(max(m,.6)/nom)**2; q=t<nb[m:]; nb[m:][q]=t[q]; bk[m:][q]=m
        best=nb; back.append(bk)
    j=n; cut=[]
    for bk in back[::-1]: m=bk[j]; cut.append((j-m,j)); j-=m
    assert j==0; return cut[::-1]
def check():   # hiss heard inside s/sh/ch sounds compared with everywhere else: the aligner is never told this after the first pass
    a=[];b=[]
    for d in D.values():
        for p,(s,e) in zip(d['ph'],d['cut']):
            if p[0] in('sil','gap') or e<=s: continue
            (a if p[0]=='s' else b).append(d['hf'][s:e].max())
    return np.mean(a)-np.mean(b)
def spread():  # tongue-front energy: ee should sit far above oo
    f={}
    for d in D.values():
        for p,(s,e) in zip(d['ph'],d['cut']):
            if p[0] in VM and e-s>2: m=(s+e)//2; f.setdefault(p[0].lower(),[]).append(d['F'][m-1:m+2].mean(0))
    f={k:np.array(v) for k,v in f.items()}; q=lambda a,b:np.linalg.norm((f[a].mean(0)-f[b].mean(0))/np.sqrt((f[a].var(0)+f[b].var(0))/2)); return q('i','u'),q('a','i'),q('a','u')
for it in range(12):
    for d in D.values(): d['cut']=align(d)
    if it in(0,3,11): print('pass',it,'hiss contrast %.2f'%check(),'vowel separation ee/oo %.1f a/ee %.1f a/oo %.1f'%spread())
    if it==11: break
    acc={c:[] for c in CL if c!='sil'}
    for d in D.values():
        for p,(s,e) in zip(d['ph'],d['cut']):
            if p[0] in acc and e>s: k=(e-s)//4 if e-s>5 else 0; acc[p[0]].append(d['Z'][s+k:e-k])
    al=np.concatenate(sum(acc.values(),[])); m0,v0=al.mean(0),al.var(0); G={}
    for c,z in acc.items(): z=np.concatenate(z) if z else al; w=len(z)/(len(z)+25); m=w*z.mean(0)+(1-w)*m0; G[c]=(m,np.maximum(.15,w*z.var(0)+(1-w)*v0))
out={}; words={}; bad=0
for id,d in D.items():
    if not d['use']: continue
    n=d['n']; L=d['L']; C=np.zeros((n,3)); lip=[]; words[id]=[round(z*.01,3) for p,(a,z) in zip(d['ph'],d['cut']) if p[0] in('sil','gap')][:-1]
    for p,(a,z) in zip(d['ph'],d['cut']):
        if z<=a: continue
        if p[0] in('sil','gap'): C[a:z]=C[a-1]*.6 if p[0]=='gap' and a and z-a<6 else 0; continue
        _,o,w,r=info(p); C[a:z,0]=o*np.clip(.5+.62*L[a:z],0,1.12); C[a:z,1]=w; C[a:z,2]=r
        if o==0: lip.append((a,z))
    C*=np.clip((L-.03)/.10,0,1)[:,None]; ker=np.hanning(9)[1:-1]; ker/=ker.sum(); C=np.stack([np.convolve(C[:,i],ker,'same') for i in range(3)],1); m=int(np.ceil(n*.3))+1; R=[]
    for i in range(m):
        t=i/30*100; a=min(n-1,int(t)); v=C[a:min(n,a+3)].mean(0)
        R.append(v)
    for a,z in lip: i=min(m-1,int(round((a+z)/2*.3))); R[i]=np.array([0,0,.12])          # lips truly touch on m, b, p
    out[id]=[[round(float(q),3) for q in v] for v in R]; O=np.array(R)[:,0]; Li=np.interp(np.arange(m)/.3,np.arange(n),L); quiet=(O>.1)&(Li<.03); bad+=quiet.sum(); nat=[(e-s) for p,(s,e) in zip(d['ph'],d['cut']) if p[0] in VM]; print(f"{id:9} {n/100:5.2f}s sounds {len(nat):3} longest vowel {max(nat)*10} ms, lips touch {len(lip)}x, open in silence {quiet.sum()}")
json.dump({'lips':out,'words':words},open('reels/voice/lips.json','w')); print('done, frames open in silence:',bad)
