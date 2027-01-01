import numpy as np; from lm import *
V=np.load('corr_V.npy'); O={}
for a in (0,-35,35):
    L=find(Image.open(f'corr{a}.jpg')); print(a,L is not None); O[str(a)]=L; draw(Image.open(f'corr{a}.jpg'),L).save(f'cd{a}.jpg')
np.savez('corr_lm.npz',**O)
