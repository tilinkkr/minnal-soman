# which point of the mesh each of the 478 landmarks is: seen on renders of a neutral head
from person import *
import hum,subprocess
X='expression/units/caucasian/'; T=hum.macro('male',27,.55,.5,(.15,.15,.7)); T[X+'mouth-part-later']=.45; V=hum.shape(T); np.save('corr_V.npy',V)
reset(); mesh('body',V,HF,hum.T0,HFT,mat('skin',TEX+'skin_young_caucasian_male.jpg',.6,.05),sub=1); proxy('eyes_high-poly',V,mat('eye',TEX+'eyes_brown.png',.1,alpha=True)); proxy('eyebrows_eyebrow001',V,mat('b',TEX+'eyebrows_eyebrow001.png',.8,alpha=True))
t=(0,-.05,.80); lights(t)
for a in (0,-35,35):
    c=camera(t,a,2); c.data.type='ORTHO'; c.data.ortho_scale=.30; render(f'corr{a}.jpg',c,960,960,24)
