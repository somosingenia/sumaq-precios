import numpy as np, potrace
from PIL import Image, ImageFilter
K=8
def trazar(origen,destino,color=None):
    im=Image.open(origen).convert('RGBA'); W,H=im.size
    px=np.array(im); opacos=px[px[:,:,3]>230][:,:3]
    color=color or '#%02x%02x%02x'%tuple(int(v) for v in np.median(opacos,axis=0))
    a=im.split()[3]; pad=4
    c=Image.new('L',(W+2*pad,H+2*pad),0); c.paste(a,(pad,pad))
    g=c.resize((c.width*K,c.height*K),Image.BICUBIC).filter(ImageFilter.GaussianBlur(K*.68))
    m=np.array(g)>118
    camino=potrace.Bitmap(Image.fromarray(np.where(m,0,255).astype(np.uint8))).trace(turdsize=60,alphamax=1.25,opticurve=True,opttolerance=1.2)
    f=lambda p:'%.2f %.2f'%(p.x/K-pad,p.y/K-pad)
    d=''
    for cur in camino:
        d+='M'+f(cur.start_point)
        for s in cur.segments:
            d+=('L'+f(s.c)+'L'+f(s.end_point)) if s.is_corner else ('C'+f(s.c1)+' '+f(s.c2)+' '+f(s.end_point))
        d+='Z'
    open(destino,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W*K}" height="{H*K}" viewBox="0 0 {W} {H}"><path fill="{color}" fill-rule="evenodd" d="{d}"/></svg>')
    print(destino,color,len(d))
trazar('sol.png','sol.svg')
trazar('palabra.png','palabra.svg')
trazar('palabra_clara.png','palabra_clara.svg','#f3ebe0')
