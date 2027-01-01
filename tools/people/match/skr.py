# the finished head, seen the way the sketch sees it, and from two more sides
from hairfit import *
def go2(n,angs=()):
    t=(0,-.05,.80); c=scene(n)[0]; lights(t); q=c['fit'].q; render(f'fitd/{n}_h.jpg',cam(q),600,600,12)
    for a in angs: render(f'fitd/{n}_a{a}.jpg',camera((0,-.05,.81),a,1.02),600,600,12)
if __name__=="__main__":
  for n in sys.argv[1].split(','): go2(n,[int(a) for a in sys.argv[2].split(',')] if len(sys.argv)>2 else ())
