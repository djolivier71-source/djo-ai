import sys, numpy as np
from PIL import Image
from scipy import ndimage
SRC=sys.argv[1]; OUT=sys.argv[2]
im=np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
H=im.shape[0]
CARDS=[('01-applications-gratuites',59,672),('02-applications-avec-cle-api',693,1308),('03-iptv-box-apk',1337,1937)]
Y1=616  # bas des cartes (au-delà : reflet sur le sol)
import io, struct
def ecrire_ico(src, chemin, tailles=(16,20,24,32,40,48,64,96,128,256)):
    # ICO Windows : images 32 bits BGRA (BMP + masque) jusqu'à 128 px, PNG pour 256 px (format recommandé par Microsoft)
    blocs=[]
    for t in tailles:
        im=src.resize((t,t),Image.LANCZOS).convert('RGBA')
        if t>=256:
            b=io.BytesIO(); im.save(b,'PNG',optimize=True); data=b.getvalue()
        else:
            px=np.asarray(im)[::-1]                      # lignes de bas en haut
            bgra=px[:,:,[2,1,0,3]].tobytes()
            rowb=((t+31)//32)*4                          # masque ET : 1 bit par pixel, lignes alignées sur 4 octets
            mask=bytearray(rowb*t)
            for y in range(t):
                for x in range(t):
                    if px[y,x,3]==0: mask[y*rowb+x//8]|=0x80>>(x%8)
            head=struct.pack('<IiiHHIIiiII',40,t,t*2,1,32,0,len(bgra)+len(mask),0,0,0,0)
            data=head+bgra+bytes(mask)
        blocs.append((t,data))
    off=6+16*len(blocs); out=[struct.pack('<HHH',0,1,len(blocs))]; corps=b''
    for t,data in blocs:
        out.append(struct.pack('<BBBBHHII',t%256,t%256,0,0,1,32,len(data),off+len(corps))); corps+=data
    open(chemin,'wb').write(b''.join(out)+corps)
for name,x0,x1 in CARDS:
    c=im[:Y1,x0:x1]; h,w=c.shape[:2]; S=max(h,w)
    sq=np.zeros((S,S,3),np.float32); oy=(S-h)//2; ox=(S-w)//2; sq[oy:oy+h,ox:ox+w]=c
    m=sq.max(2)
    # fond extérieur : zone sombre reliée aux bords (la ligne néon de la carte arrête le remplissage)
    lab,_=ndimage.label(m<150)
    edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    out=np.isin(lab,list(edge))
    alpha=np.ones((S,S),np.float32)
    a_out=np.clip(m/255.0*1.15,0,1)
    alpha[out]=a_out[out]
    rgb=sq.copy()
    nz=out&(alpha>0.004)
    rgb[nz]=np.clip(sq[nz]/alpha[nz,None],0,255)   # dé-prémultiplication : sur fond noir, identique à l'original
    rgba=np.dstack([rgb,alpha*255]).round().astype(np.uint8)
    img=Image.fromarray(rgba,'RGBA')
    img.save(f'{OUT}/{name}-source.png')
    big=img.resize((256,256),Image.LANCZOS)
    ecrire_ico(img, f'{OUT}/{name}.ico')
    big.save(f'{OUT}/{name}-256.png')
    print(name,S,'ok')
