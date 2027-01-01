import sys,os,numpy as np,mediapipe as mp; from PIL import Image,ImageDraw; from sk import SK
from mediapipe.tasks.python import vision,BaseOptions
V=vision; FL=V.FaceLandmarker.create_from_options(V.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='face_landmarker.task'),min_face_detection_confidence=.1,min_face_presence_confidence=.1,output_face_blendshapes=True))
SG=V.ImageSegmenter.create_from_options(V.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path='selfie_multiclass_256x256.tflite'),output_category_mask=True))
def find(im,bs=False):
    r=FL.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.asarray(im.convert('RGB')).copy()))
    if not r.face_landmarks: return None
    L=np.array([[p.x,p.y,p.z] for p in r.face_landmarks[0]])*im.size[0]; return (L,{c.category_name:c.score for c in r.face_blendshapes[0]}) if bs else L
def seg(im): return np.squeeze(SG.segment(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.asarray(im.convert('RGB')).copy())).category_mask.numpy_view())
def crop(k,S=960,m=1):
    f,(x,y,h)=SK[k]; h*=m; return Image.open(f).convert('RGB').crop((int(x-h),int(y-h),int(x+h),int(y+h))).resize((S,S),Image.LANCZOS)
CON=V.FaceLandmarksConnections; ED=[(c.start,c.end) for c in CON.FACE_LANDMARKS_CONTOURS]+[(168,6),(6,197),(197,195),(195,5),(5,4),(4,1),(98,97),(97,2),(2,326),(326,327)]
def draw(im,L,col=(0,255,60),w=3):
    D=ImageDraw.Draw(im); [D.line([tuple(L[j,:2]) for j in s],fill=col,width=w) for s in ED]; [D.ellipse([*(L[j,:2]-3),*(L[j,:2]+3)],fill=(255,0,0)) for j in (468,473)]; return im
if __name__=='__main__':
    O={}; W=Image.new('RGB',(5*400,3*400)); PAL=np.array([[0,0,0],[255,160,0],[90,60,40],[230,180,140],[60,90,200],[200,0,200]],'u1'); W2=W.copy()
    for i,k in enumerate(SK):
        im=crop(k); g=seg(im); L=find(im)
        if L is None: print('none',k)
        else: O[k]=L; draw(im,L)
        W.paste(im.resize((400,400)),(400*(i%5),400*(i//5))); W2.paste(Image.fromarray(PAL[g]).resize((400,400)),(400*(i%5),400*(i//5)))
    W.save('lm.jpg'); W2.save('sg.jpg'); np.savez('sk_lm.npz',**O)
