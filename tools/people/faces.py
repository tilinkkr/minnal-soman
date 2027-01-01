# The fifteen people, each matched to a concept sheet by eye. python faces.py joy,biji 0,35,80 renders those angles to out/.
import sys,time; t0=time.time()
from person import *
X='expression/units/caucasian/'; np_=np.array
def lr(n,w): return {n.replace('@','r'):w,n.replace('@','l'):w}
def ex(n,w): return {X+n.replace('@','right'):w,X+n.replace('@','left'):w} if '@' in n else {X+n:w}
def J_(*d):
    o={}; [o.update(x) for x in d]; return o
SMILE=lambda k,part=.55:J_(ex('mouth-corner-puller',.9*k),ex('mouth-upward-retraction',part),ex('eye-@-slit',.15*k))
STERN=lambda k:J_(ex('eyebrows-@-down',.8*k),ex('eye-@-slit',.25*k),ex('mouth-compression',.3*k))
SAD=lambda k:J_(ex('eyebrows-@-inner-up',.8*k),ex('eye-@-slit',.35*k),ex('mouth-depression',.35*k))
wave=lambda p,k=1.:k*(3.1*p[0]+2.2*np.sin(2.3*p[1])+1.7*p[2])
def swept(side=.55,back=.9,up=.25,lt=.6,ls=.2,vol=.2,quiff=.14,curl=.2,mess=.12,turns=.9,wid=.13,y0=8.72):
    def f(p):
        x,y,z=p; top=sm(y0,y0+.28,y); fr=sm(.6,1.3,z)*top; s=np.sign(x) or 1
        return dict(dir=np_([side,up,-back])*top+np_([.05*s,-.75,-.75])*(1-top),len=ls+lt*top,vol=.05+vol*top+quiff*fr,curl=curl*(.3+.7*top),turns=turns,wid=wid-.02*(1-top),grav=.05+.25*(1-top),mess=mess*(.4+.3*top),ph=wave(p))
    return f
def mop(l=.8,vol=.3,curl=.6,turns=1.4,mess=.45,grav=.5,wid=.12,part=.15,fringe=.7,lside=None):
    def f(p):
        x,y,z=p; d=np_([x-part*.3,(y-9.25)*.8,z-.45]); fr=sm(.75,1.2,z); d=unit(d)*np_([1+.8*fr,1,1]); top=sm(8.4,8.9,y); L=l*(.45+.55*top) if lside is None else lside+(l-lside)*top
        return dict(dir=d,len=L*(1-(1-fringe)*fr),vol=.07+vol*(.35+.65*top),curl=curl,turns=turns,wid=wid,grav=grav,mess=mess,ph=wave(p,1.6))
    return f
def tied(pt,part=False,slack=.02,wid=.11,curl=.03):
    def f(p):
        q=np_(pt[0] if p[0]<0 and len(pt)>1 else pt[-1]); d=q-np_(p); L=np.linalg.norm(d); d=d/L
        if part: d=d+np_([np.sign(p[0])*1.1,0,0])*sm(8.5,9.1,p[1])
        return dict(dir=d,len=L*1.02,vol=slack,curl=curl,turns=1,wid=wid,grav=.0,mess=.03,tie=q*1.)
    return f
GREY='#8f8c88'; BLK='#201813'; M='skin_young_caucasian_male.jpg'; MM='skin_middleage_caucasian_male.jpg'; OM='skin_old_caucasian_male.jpg'; F_='skin_young_caucasian_female.jpg'; OF='skin_old_caucasian_female.jpg'
low=lambda d:[d]*12
IND=J_(lr('eyes/@-eye-scale-incr',.75),lr('eyes/@-eye-height2-incr',.25),{'nose/nose-scale-horiz-incr':.3,'nose/nose-point-width-incr':.25,'forehead/forehead-scale-vert-decr':.55,'head/head-round':.2})
RECD=[.0,.10,.25,.25,.1,0,0,0,0,0,0,0]
P={
'joy':dict(m=('male',28,.62,.5),t=J_(SMILE(.95,.6),lr('cheek/@-cheek-volume-incr',.25),{'head/head-oval':.3,'nose/nose-hump-incr':.15,'mouth/mouth-scale-horiz-incr':.3,'chin/chin-width-incr':.25,'chin/chin-bones-incr':.25}),
  skin=M,tone='#b47e5f',hair=BLK,stub=.45,mous=(.31,-.01,.95),ml=.10,browp=(0,0,1.15),hl=[-.16,-.16,-.16,-.10]+[0]*8,st=swept(.75,.55,.30,.95,.24,.30,.22,.55,.10,1.0,.16),n=1150,K=9,cl=11,ti=.85),
'divakaran':dict(mk=0,m=('male',39,.55,.36),t=J_(SAD(.9),lr('eyes/@-eye-bag-incr',.6),{'head/head-rectangular':.35,'nose/nose-hump-incr':.5,'nose/nose-scale-vert-incr':.3,'head/head-fat-decr':.4}),
  skin=MM,tone='#a17558',hair='#211a15',stub=1.1,mous=(.31,.03,.9),ml=.07,beard=(.06,900),browp=(0,0,1.1),hl=[-.05]*4+[0]*8,st=mop(1.35,.34,1.05,1.1,.22,.42,.16,.2,.62),n=900,cl=10,ti=.85,K=10),
'kanal':dict(mk=0,m=('male',39,.66,.36),t=J_(STERN(1.1),lr('eyes/@-eye-bag-incr',.7),{'head/head-rectangular':.35,'nose/nose-hump-incr':.5,'nose/nose-scale-vert-incr':.3,'head/head-fat-decr':.55}),
  skin=MM,tone='#a87659',hair='#211a15',stub=1.1,mous=(.31,.03,.9),ml=.07,beard=(.06,900),browp=(0,0,1.25),hl=[-.05]*4+[0]*8,st=mop(1.4,.42,1.1,1.2,.28,.35,.16,.2,.5),n=900,cl=10,ti=.85,K=10,wound=True),
'biji':dict(m=('female',27,.6,.42),t=J_(STERN(.75),{'head/head-oval':.3,'mouth/mouth-scale-horiz-decr':.1}),skin=F_,tone='#ad7656',hair='#1f1511',lip='#9c6453',browp=(.0,.06,.85),hl=low(-.10),st=tied([(-.14,7.98,-.50)],True,.06),n=900,pony=True,loose=26),
'josemon':dict(calm=.5,m=('male',9,.5,.5),t=J_(J_(SMILE(.62,.5),lr('eyes/@-eye-scale-incr',.3)),{'head/head-round':.3}),skin=M,tone='#b37b59',hair=BLK,browp=(0,0,.95),hl=low(-.10),st=mop(.62,.2,.5,.9,.26,.25,.13,.2,.85),n=850,orbit=.5),
'sajan':dict(m=('male',43,.5,.68),t=J_(STERN(.6),{'head/head-round':.5,'head/head-fat-incr':.95,'neck/neck-scale-horiz-incr':.5,'neck/neck-double-incr':.3,'nose/nose-scale-horiz-incr':.5}),skin=MM,tone='#b0805f',hair=BLK,stub=.55,mous=(.33,.03,1.45),ml=.115,browp=(0,0,1.45),hl=low(0),st=swept(.4,.9,.1,.25,.15,.06,.02,.05,.08),n=900),
'vasuchettan':dict(m=('male',53,.5,.66),t=J_(SMILE(1,.6),{'head/head-round':.55,'head/head-fat-incr':.85,'neck/neck-scale-horiz-incr':.4,'neck/neck-double-incr':.25,'nose/nose-scale-horiz-incr':.5}),skin=MM,tone='#a97858',hair='#2a2420',stub=.55,mous=(.32,.02,1.1),ml=.11,browp=(0,0,1.15),hl=low(0),bald=8.58,st=swept(.1,.9,0,.1,.24,.05,0,.1,.12),n=750,grey=.35),
'suresh':dict(m=('male',27,.6,.5),t=J_(SMILE(.95,.55),{'head/head-oval':.25,'chin/chin-width-incr':.2}),skin=M,tone='#9c6a4c',hair=BLK,stub=1.0,mous=(.30,-.01,.6),ml=.05,beard=(.035,800),browp=(0,0,1.15),hl=[-.10]*4+[0]*8,st=swept(.45,.65,.35,.62,.18,.22,.18,.35,.10,.9,.15),n=1100,K=8,cl=10,ti=.8),
'saraswathi':dict(specs=1,orbit=.25,m=('female',74,.35,.45),t=J_(SMILE(.6,0),{'head/head-oval':.2}),skin=OF,tone='#a3745a',hair='#c9c6c1',lip='#8a5348',browp=(0,0,.5),brow='#a39c94',hl=low(.02),st=tied([(0,8.30,-.50)],True,.05,.08),tv=.14,wd=.085,K=10,n=1500,bun=True,ulit=.85,under=.95,bindi=True),
'anish':dict(m=('male',19,.45,.35),t=J_(SMILE(.35,0),{'head/head-oval':.35,'head/head-fat-decr':.2}),skin=M,tone='#b07b5b',hair=BLK,stub=.2,mous=(.27,0,.5),ml=.045,mn=520,browp=(0,0,1.05),hl=low(-.06),st=mop(1.15,.46,1.35,1.3,.2,.2,.15,.1,.62,.45),n=880,cl=9,ti=.9,K=10),
'varghese':dict(specs=1,orbit=.25,m=('male',67,.45,.45),t=J_({'head/head-oval':.3,'nose/nose-hump-incr':.3}),skin=OM,tone='#ab8166',hair='#aaa6a0',stub=.2,mous=(.33,.0,1.25),ml=.19,mn=1700,mcol='#e6e0d6',browp=(-.035,0,.62),brow='#7a7068',hl=[0,.05,.1,.1]+[0]*8,st=swept(.6,.75,.15,.75,.22,.17,.10,.06,.03,.9,.12),tv=.15,n=1300,K=8,cl=11,ti=.85,ulit=.45,under=.75),
'dasan':dict(m=('male',37,.6,.4),t=J_(SAD(.25),{'head/head-rectangular':.3,'head/head-fat-decr':.25,'nose/nose-scale-vert-incr':.2}),skin=M,tone='#a87957',hair=BLK,stub=.5,mous=(.31,.02,1.2),ml=.10,browp=(0,0,1.2),hl=[-.05]*4+[0]*8,st=swept(.85,.40,.22,.85,.24,.24,.18,.45,.08,1,.16),n=1100,K=9,cl=11,ti=.85),
'sasi':dict(m=('male',56,.45,.28),t=J_(SMILE(1.05,.6),{'head/head-fat-decr':.6,'head/head-oval':.3,'nose/nose-scale-horiz-incr':.4}),skin=OM,tone='#a06f4e',hair='#3a332e',stub=.7,mous=(.31,.01,1.0),ml=.10,browp=(0,0,1.0),hl=[.22,.28,.38,.38,.2,0,0,0,0,0,0,0],st=mop(.5,.14,.4,1.1,.45,.25,.11,.2,.9,.3),n=560,grey=.35,under=.7),
'kurian':dict(m=('male',49,.5,.74),t=J_(STERN(.55),{'head/head-round':.45,'head/head-fat-incr':1.05,'neck/neck-scale-horiz-incr':.6,'neck/neck-double-incr':.4,'nose/nose-scale-horiz-incr':.45}),skin=MM,tone='#b9875f',hair=BLK,stub=.6,mous=(.32,.02,1.45),ml=.105,browp=(0,0,1.45),hl=[0,0,.04,.08]+[0]*8,st=swept(.4,.95,.12,.85,.24,.13,.07,.22,.05,.8,.16),n=1100,K=8,cl=11,ti=.85),
'meenakshi':dict(m=('female',11,.45,.42),t=J_(SMILE(.4,0),{'head/head-round':.4},lr('eyes/@-eye-scale-incr',.4)),skin=F_,tone='#b9835f',hair=BLK,lip='#a8705e',browp=(.01,-.05,.7),hl=low(-.12),st=tied([(-.60,7.72,.28),(.60,7.72,.28)],True,.04),n=1000,braid=True,orbit=.4),
# The story's own people who have no drawing: no fit file, shaped by these words alone.
'amma':dict(m=('female',56,.45,.50),t=J_(SMILE(.6,0),{'head/head-oval':.3,'cheek/l-cheek-volume-incr':.2,'cheek/r-cheek-volume-incr':.2}),skin='skin_middleage_caucasian_female.jpg',tone='#a5745a',hair='#2a2421',lip='#8f564a',browp=(0,0,.7),hl=low(-.12),st=tied([(0,8.20,-.50)],True,.06),n=1000,bun=True,grey=.07,under=.4,orbit=.3),
'meera':dict(m=('female',22,.45,.42),t=J_(SMILE(.55,0),{'head/head-oval':.35,'nose/nose-scale-horiz-decr':.15},lr('eyes/@-eye-scale-incr',.2)),skin=F_,tone='#b9835f',hair=BLK,lip='#a55f54',browp=(0,0,.85),hl=low(-.10),st=tied([(0,7.95,-.52)],True,.06),n=1000,orbit=.35),
'shaji':dict(m=('male',27,.5,.58),t=J_(SMILE(.5,0),{'head/head-round':.3,'nose/nose-scale-horiz-incr':.35}),skin=M,tone='#94644a',hair=BLK,stub=.7,mous=(.30,0,1.0),ml=.085,browp=(0,0,1.1),hl=low(-.06),st=mop(.95,.40,1.5,1.6,.2,.2,.14,.1,.6),n=900,cl=9,ti=.9,K=10),
'unni':dict(m=('male',19,.45,.38),t=J_(SMILE(.55,0),{'head/head-oval':.3,'nose/nose-point-width-incr':.2},lr('eyes/@-eye-scale-incr',.15)),skin=M,tone='#b07b5b',hair=BLK,stub=.1,browp=(0,0,.95),hl=low(-.08),st=mop(1.0,.26,.5,.9,.24,.35,.13,.2,.85),n=900,cl=9,ti=.85,K=9),
'vasu':dict(mk=1,m=('male',37,.72,.66),t=J_(STERN(.9),{'head/head-square':.4,'chin/chin-width-incr':.4,'nose/nose-scale-horiz-incr':.5,'nose/nose-hump-incr':.25}),skin=MM,tone='#875a44',hair=BLK,stub=1.1,mous=(.34,.01,1.6),ml=.13,browp=(0,0,1.5),hl=[0,0,.05,.08]+[0]*8,st=swept(.25,.95,.12,.6,.2,.12,.05,.2,.05,.8,.14),n=1100,K=8,cl=11,ti=.85),
'goona':dict(m=('male',26,.55,.36),t=J_(STERN(.7),{'head/head-oval':.3,'head/head-fat-decr':.4,'nose/nose-hump-incr':.3}),skin=M,tone='#99694f',hair=BLK,stub=.9,mous=(.27,.01,.7),ml=.055,browp=(0,0,1.15),hl=low(-.06),st=mop(.9,.30,.8,1.1,.24,.3,.14,.3,.7),n=900,cl=9,ti=.85,K=9),
'goonb':dict(m=('male',33,.70,.60),t=J_(STERN(.8),{'head/head-rectangular':.35,'nose/nose-scale-horiz-incr':.4,'nose/nose-scale-vert-incr':.2}),skin=M,tone='#a77659',hair=BLK,stub=1.3,mous=(.31,.02,1.0),ml=.07,beard=(.07,1500),browp=(0,0,1.25),hl=[.02,.04,.08,.08]+[0]*8,st=swept(.2,.6,.5,.45,.14,.16,.1,.3,.1,1,.13),n=1000,K=8,cl=10,ti=.85),
'contractor':dict(m=('male',48,.45,.74),t=J_(STERN(.45),{'head/head-round':.4,'head/head-fat-incr':.8,'neck/neck-double-incr':.4,'nose/nose-scale-horiz-incr':.35}),skin=MM,tone='#ab7a5c',hair=BLK,stub=.3,mous=(.30,.01,.8),ml=.06,browp=(0,0,1.1),hl=[.10,.14,.18,.16]+[0]*8,st=swept(.3,1.0,.08,.8,.22,.08,.03,.1,.04,.7,.14),n=1100,K=8,cl=11,ti=.85),
}
def cards_along(C,pts,rad,n,r,wid,seg=None):
    """a lock of hair: cards laid round a centre line"""
    pts=np.array(pts); D=unit(np.gradient(pts,axis=0)); A=unit(np.cross(D,np.tile([.13,.2,1.],(len(pts),1)))); B_=np.cross(D,A); rad=np.broadcast_to(rad,len(pts))[:,None]
    for k in range(n):
        a=k/n*6.283+r.uniform(-.2,.2); m=A*np.cos(a)+B_*np.sin(a); C.add(pts+m*rad*r.uniform(.8,1.05),unit(np.cross(D,m)),m,wid,r.choice([0,0,1]),r.uniform(.7,1.1))
def build(name):
    c=P[name]; T=hum.macro(*c['m'],(.15,.15,.7)); 
    for k,v in J_(IND,).items(): T[k]=T.get(k,0)+v
    for k,v in c['t'].items(): T[k]=T.get(k,0)+v
    fit=Fit(name) if os.path.exists(FIT+name+'.npz') else None; c['fit']=fit
    if fit is not None and fit.tone is not None: c['brow']=c.get('brow',c['hair']); c['mcol']=c.get('mcol',c['hair']); c['tone']=hx_(fit.tone); c['hair']=hx_(fit.hairc)
    H=Head(hum.shape(T) if fit is None else fit.V); V=H.V; H.W=V; line_=lambda p:scalp(p,c['hl']) if fit is None else fit.hairline(p,c['hl'])
    r=np.random.default_rng(5); C=Cards(); st=c['st']
    # comb points are given on the neutral head; move them with this one
    base=sorted(set(TR.ravel())); off=V[base].mean(0)-NEU[base].mean(0); hc=V[[i for i in base if NEU[i,1]>7]]; hn=NEU[[i for i in base if NEU[i,1]>7]]; sc=(hc.max(0)-hc.min(0))/(hn.max(0)-hn.min(0)); mv=lambda p:(np_(p)-hn.mean(0))*sc+hc.mean(0)
    if 'tie' in st((0.1,9,1)):
        f0=st; st=lambda p:(lambda d:(d.update(tie=mv(d['tie'])),d)[1])(f0(p))
    tie='tie' in st((.1,9,1))
    HH=H
    if fit is not None:
        # the whole scalp is lifted towards the drawn outline and the locks lie on it; loose hair keeps a part of the height for itself
        W_=V.copy(); u_=np.unique(TR); e_=np.array([fit.rise(V[i]) for i in u_]); d_=sm(.65,1.,fit.hairline(NEU[u_],c['hl']))*baldm(NEU[u_],c)*sm(0,.45 if tie else .30,NEU[u_,1]-np.interp(np.arctan2(np.abs(NEU[u_,0]),NEU[u_,2]-.45),TH,HL)+.12); W_[u_]+=H.nv[u_]*(e_*d_*(1 if tie else .72))[:,None]; HH=Head(W_); H.W=V.copy(); H.W[u_]+=H.nv[u_]*(e_*d_*(.80 if tie else .50))[:,None]
        if not tie: f1=st; st=lambda p:dict(f1(p),volf=lambda q:.10+.22*fit.rise(q))
    grow(HH,HH.sample(lambda p:line_(p)*baldm(p,c)*(1-sm(.45,.6,p[...,2])*sm(8.42,8.32,p[...,1]) if tie else 1),c['n'],r),dict(f=st,tv=c.get('tv',.34),clump=9 if tie else c.get('cl',7),tight=.3 if tie else c.get('ti',.6)),r,C,K=c.get('K',7))
    # a short undercoat, so no scalp shows between the longer locks
    uc=lambda p:(lambda d:dict({k:v for k,v in d.items() if k!='volf'},len=.20,vol=.0,curl=.03,wid=.13,mess=.10))(st(p))
    if 'tie' not in st((0.1,9,1)): grow(HH,HH.sample(lambda p:line_(p)*baldm(p,c),230,r),dict(f=uc,clump=3,tight=.2),r,C,K=4)
    else: uc2=lambda p:(lambda d:dict({k:v for k,v in d.items() if k not in('tie','volf')},len=.45,vol=.0,wid=.14))(st(p)); grow(HH,HH.sample(lambda p:line_(p)*(p[...,1]>8.75),260,r),dict(f=uc2,clump=3,tight=.2),r,C,K=5)
    if c.get('loose'):
        g=lambda p:dict(dir=np_([np.sign(p[0])*.6,-1,.35]),len=.85,vol=.12,curl=.25,turns=.8,wid=.07,grav=.6,mess=.15,fine=1)
        grow(H,H.sample(lambda p:line_(p)*(p[...,2]>1.0)*(np.abs(p[...,0])>.2)*(p[...,1]<8.95),c['loose'],r),dict(f=g,clump=1,tight=.1),r,C)
    if c.get('pony'):
        a=mv((-.14,7.98,-.46)); t=np.linspace(0,1,8)[:,None]; 
        for k in range(46):
            j=r.normal(0,.07,3); e=r.normal(0,.13,3)*[1,.5,1]; L=r.uniform(1.0,1.5); pp=a+j*.5+np_([-.30,.05,-.30])*np.sin(t*1.8)+np_([0,-1,0])*L*t**1.5+e*t+np_([.05,0,0])*np.sin(t*6+r.uniform(0,6)); N_=unit(pp-a-np_([0,-.5,0.1])); C.add(pp,unit(np.cross(unit(np.gradient(pp,axis=0)),N_)),N_,.13,r.choice([0,1,1,2]),r.uniform(.7,1.1))
    if c.get('bun'):
        a=mv((0,8.30,-.46)); 
        for k in range(70):
            u=r.uniform(0,6.28); v=r.uniform(.15,1.5); t=np.linspace(0,1,8); w=u+t*2.6; rr=.33*np.sin(v+t*.25); Q=a+np.c_[rr*np.cos(w),rr*np.sin(w),-.26*np.cos(v+t*.25)]; m=unit(Q-a-np_([0,0,.05])); C.add(Q,unit(np.cross(unit(np.gradient(Q,axis=0)),m)),m,.13,r.choice([0,0,1]),r.uniform(.7,1.1))
    if c.get('braid'):
        def path(a,s,t):
            Q=a+np.c_[-s*.22*np.sin(t*1.5),-2.0*t,.62*np.sin(np.minimum(t*3,1.57))]
            for i in range(len(Q)):
                q,m=H.near(Q[i]); e=(Q[i]-q)@m
                if e<.11: Q[i]+=m*(.11-e)
            return Q
        for s in (-1,1):
            a=mv((s*.60,7.74,.28)); t=np.linspace(0,1,34)
            for k in range(3):
                ph=t*5*6.283+k*2.094; R=.085*(1-.45*t); cen=path(a,s,t); ln=cen+np.c_[R*1.1*np.sin(ph),0*t,R*.7*np.sin(2*ph)]; cards_along(C,ln,R*.75,7,r,.10)
            e=path(a,s,t)[-1]; [cards_along(C,e+np.c_[np.linspace(0,x_,5),np.linspace(0,-.28,5),np.linspace(0,z_,5)],.02,2,r,.07) for x_,z_ in r.normal(0,.07,(8,2))]
    B=Cards(); bw=c['browp'][2]
    fur(H,lambda p:np.clip(brow_d(p,*c['browp'])*1.6,0,1) if fit is None else fit.at('brow',p),int(900*bw**.5),lambda p:np_([np.sign(p[0]),.55-1.15*min(1,abs(p[0])/.5),-.15]),.058,.012,r,B,.10,cols=(1,2))
    Mo=Cards()
    if c.get('mous') and (fit is None or c.get('mk',1)): fur(H,lambda p:np.clip(mous_d(p,*c['mous'][:3]),0,1) if fit is None else fit.at('mous',p),c.get('mn',int(900*c['mous'][2])),lambda p:np_([p[0]*3.6,-.8,0]),c['ml']*(.44 if fit is not None else 1),.020,r,Mo,.20,cols=(0,1,1,2))
    if c.get('beard'): fur(H,beard_m if fit is None else (lambda p:fit.at('stub',p)),c['beard'][1],lambda p:np_([p[0]*.5,-1,0]),c['beard'][0],.014,r,Mo,.3,cols=(3,))
    return c,H,C,B,Mo,mv
def scene(name):
    c,H,C,B,Mo,mv=build(name); reset(); V=H.V; tx=hum.B+f'out/{name}_skin.png'; os.makedirs(hum.B+'out',exist_ok=True)
    mesh('body',H.W,HF,hum.T0,HFT,mat('skin',paint(c,tx,c['fit']),.55,.08,.5,spec=.4),sub=1)
    proxy('eyes_high-poly',V,mat('eye',hum.B+'eyes_dark.png',.08,alpha=True,spec=.6)); proxy('teeth_teeth_base',V-np_([0,.065,-.01])*(.35 if c['m'][1]<12 else 1),mat('teeth',TEX+'teeth_teeth_base.png',.3,tint=(1.25,1.17,1.05)))
    if 12<c['m'][1]<60: proxy('eyelashes_eyelashes01',V,mat('lash',TEX+'eyelashes_eyelashes01.png',.8,alpha=True))
    hm=hairmat(c['hair'],grey=c.get('grey',0)); cardmesh('hair',C,hm); cardmesh('brow',B,hairmat(c.get('brow',c['hair'])))
    if Mo.n: cardmesh('mous',Mo,hairmat(c.get('mcol',c['hair']),grey=c.get('grey',0)))
    return c,H,C,B,Mo,mv
if __name__=='__main__':
    for name in sys.argv[1].split(','):
        c,H,C,B,Mo,mv=scene(name); q=mv((0,8.1,.55)); t=(0,-q[2]*.1,q[1]*.1+.01); lights(t)
        angs=[int(a) for a in (sys.argv[2] if len(sys.argv)>2 else '0,40,90').split(',')]
        W=Image.new('RGB',(360*len(angs),440))
        for i,a in enumerate(angs): render(f'{hum.B}out/{name}{i}.jpg',camera(t,a,1.02),360,440,20); W.paste(Image.open(f'{hum.B}out/{name}{i}.jpg'),(360*i,0))
        W.save(f'{hum.B}out/{name}.jpg'); print(name,'tris',2*len(C.F),2*(len(B.F)+len(Mo.F)),round(time.time()-t0,1),flush=True)
