import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W,H,CELL,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
FT=float(sys.argv[5]) if len(sys.argv)>5 else .30   # top fade
FB=float(sys.argv[6]) if len(sys.argv)>6 else .10   # bottom fade
LAY=sys.argv[7] if len(sys.argv)>7 else 'wide'
SS=2; PAPER=(246,247,250)
INK=(22,27,72); COB=(52,74,190); MARI=(255,178,38); CORAL=(226,88,66); TEAL=(18,120,100); CREAM=(255,243,220); PLUM=(96,52,110)
def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
def build(skip):
    hz=int(H*.70)
    img=Image.new('RGB',(W*SS,H*SS)); d=ImageDraw.Draw(img)
    stops=[(0,(176,198,240)),(.45,(204,216,246)),(.72,(255,226,190)),(1,(255,200,150))]
    def grad(t):
        for (a,ca),(b,cb) in zip(stops,stops[1:]):
            if t<=b: return lerp(ca,cb,(t-a)/(b-a))
        return stops[-1][1]
    for y in range(H*SS): d.line([(0,y),(W*SS,y)],fill=grad(min(1,y/(hz*SS))))
    sx,sy=(W*.5,hz-H*.20) if LAY=='wide' else (W*.5,hz-H*.22)
    g=np.array(img).astype(float); yy,xx=np.mgrid[0:H*SS,0:W*SS]; r=np.hypot((xx-sx*SS)*.8,yy-sy*SS)/(max(W*.30,260)*SS)
    k=np.clip(1-r,0,1)[...,None]**1.8; img=Image.fromarray((g*(1-k*.9)+np.array([255,236,190])*k*.9).astype('uint8')); d=ImageDraw.Draw(img)
    def P(pts,f): d.polygon([(x*SS,y*SS) for x,y in pts],fill=f)
    def R(x,y,w,h,f): d.rectangle([x*SS,y*SS,(x+w)*SS,(y+h)*SS],fill=f)
    def E(x,y,rx,ry,f): d.ellipse([(x-rx)*SS,(y-ry)*SS,(x+rx)*SS,(y+ry)*SS],fill=f)
    def ridge(base,amp,seed,f):
        rnd=random.Random(seed); ph=[rnd.random()*6.28 for _ in range(3)]
        P([(0,H)]+[(x,base-amp*(.5+.5*math.sin(x/W*4.2+ph[0]))-amp*.35*math.sin(x/W*11+ph[1])-amp*.1*math.sin(x/W*37+ph[2])) for x in range(0,W+4,4)]+[(W,H)],f)
    ridge(hz-H*.01,H*.10,5,(198,200,236)); ridge(hz+2,H*.07,9,(166,176,226))
    rnd=random.Random(11); x=-20; U=H
    while x<W+40:
        w=rnd.randint(int(U*.05),int(U*.11)); h=rnd.randint(int(U*.05),int(U*.12)); c=lerp((128,142,210),(160,160,214),rnd.random())
        R(x,hz+10-h,w,h+40,c)
        if rnd.random()<.75: P([(x-5,hz+10-h),(x+w*.5,hz+10-h-U*.03),(x+w+5,hz+10-h)],lerp(c,(196,110,110),.45))
        for q in range(int(w//16)):
            if rnd.random()<.5: R(x+6+q*15,hz+18-h,5,7,(255,220,150))
        x+=w+rnd.randint(-4,10)
    for y in range(int(hz+8)*SS,H*SS):
        t=(y/SS-hz-8)/(H-hz-8); d.line([(0,y),(W*SS,y)],fill=lerp((255,218,166),(240,176,130),min(1,t)))
    def canopy(cx,top,rad,c1,c2,ground):
        R(cx-rad*.014,top,rad*.028,ground-top,INK)
        n=8
        def pt(u,a): 
            s=math.sin(a*math.pi/2)
            return (cx+rad*s*math.sin(u*math.pi/2), top+rad*.44*(1-math.cos(u*math.pi/2))+rad*.05*(1-abs(s))*u)
        # underside shadow
        P([pt(1,-1+2*i/24) for i in range(25)]+[(cx+rad*.0,top+rad*.40)],lerp(c1,INK,.6))
        for i in range(n):
            a0=-1+2*i/n; a1=-1+2*(i+1)/n; f=c1 if i%2==0 else c2
            light=max(0,1-abs((i+.5)/n-.38)*2.1); sh=lerp(lerp(f,INK,.34),f,light)
            L=[pt(u/12,a0) for u in range(13)]; Rr=[pt(u/12,a1) for u in range(13)]
            mid=pt(1,(a0+a1)/2)
            P(L+[(mid[0],mid[1]+rad*.055)]+Rr[::-1],sh)
        E(cx,top-rad*.02,rad*.022,rad*.03,INK)
    def fruit(x,y,s,col):
        for (dx,dy) in [(0,0),(1,0),(2,0),(.5,-.8),(1.5,-.8),(1,-1.6)]: E(x+dx*s,y+dy*s,s*.56,s*.56,lerp(col,INK,.08*(dx))); 
    def stall(cx,y,w,h,f):
        R(cx-w/2,y,w,h,lerp(f,INK,.30))
        for q in range(6):
            if q%2: R(cx-w/2+q*w/6,y,w/6,h,lerp(CREAM,INK,.16))
        R(cx-w/2-w*.03,y-h*.16,w*1.06,h*.18,lerp(f,INK,.62))
        s=w*.034; rr=random.Random(int(cx*3)); xx=cx-w*.44
        while xx<cx+w*.36: fruit(xx,y-h*.16-s*.5,s,rr.choice([MARI,CORAL,TEAL,(250,206,70),(206,62,58)])); xx+=s*3.4
    def person(x,y,h,top,wrap):
        E(x,y-h*.91,h*.075,h*.088,(74,44,40)); E(x,y-h*.965,h*.10,h*.06,wrap)
        P([(x-h*.06,y-h*.82),(x-h*.15,y-h*.74),(x-h*.17,y-h*.44),(x+h*.17,y-h*.44),(x+h*.15,y-h*.74),(x+h*.06,y-h*.82)],top)
        P([(x-h*.14,y-h*.46),(x-h*.20,y),(x+h*.20,y),(x+h*.14,y-h*.46)],wrap)
    if LAY=='wide':
        S=[(.385,.555,.055,COB,CREAM),(.625,.55,.058,TEAL,CREAM),(.245,.48,.088,MARI,CREAM),(.765,.475,.092,CORAL,CREAM),(.065,.40,.125,CORAL,CREAM),(.94,.395,.13,COB,CREAM)]
    else:
        S=[(.36,.60,.13,COB,CREAM),(.70,.595,.135,TEAL,CREAM),(.06,.50,.27,CORAL,CREAM),(.98,.49,.28,MARI,CREAM)]
    for k_i,(cx,t,rr,a,b) in enumerate(S):
        cx*=W; rad=rr*W; gr=hz+8+rad*.66; top=t*H
        person(cx-rad*.50,gr-rad*.02,rad*.86,lerp(a,CREAM,.25),lerp(PLUM,INK,.2))
        if rad>70: person(cx+rad*.62,gr+rad*.10,rad*.92,MARI if a!=MARI else TEAL,lerp(COB,INK,.3))
        stall(cx,gr-rad*.24,rad*1.25,rad*.30,a)
        if k_i in skip: R(cx-rad*.014,top+rad*.3,rad*.028,gr+rad*.06-top-rad*.3,INK)
        else: canopy(cx,top,rad,a,b,gr+rad*.06)
        P([(cx-rad*.75,gr+rad*.06),(cx+rad*.75,gr+rad*.06),(cx+rad*1.05,gr+rad*.14),(cx-rad*.5,gr+rad*.14)],(222,150,116))

    return img,hz

gw,gh=W//CELL,H//CELL
PALs=None
def quant(img):
    a=np.array(img.filter(ImageFilter.GaussianBlur(.8*SS)).resize((gw,gh),Image.BOX)).astype(float)
    PAL=np.array([INK,COB,(96,116,212),(150,168,228),(186,200,240),(212,220,246),MARI,(255,206,120),(255,226,184),(255,238,212),CORAL,(240,150,110),(244,188,146),TEAL,(90,160,140),PLUM,(74,44,40),(255,243,224),(160,60,56)],float)
    res=np.zeros((gh,gw,3),int); buf=a.copy()
    for j in range(gh):
        rs=range(gw) if j%2==0 else range(gw-1,-1,-1); sg=1 if j%2==0 else -1
        for i in rs:
            c=buf[j,i]; p=PAL[(((PAL-c)**2)*[.9,1.3,.7]).sum(1).argmin()]; res[j,i]=p; e=(c-p)*.82
            for di,dj,w in((sg,0,7/16),(-sg,1,3/16),(0,1,5/16),(sg,1,1/16)):
                if 0<=i+di<gw and j+dj<gh: buf[j+dj,i+di]+=e*w
    return res
def sm(x): x=min(1,max(0,x)); return x*x*(3-2*x)
s=CELL*2
def paint(res,out):
    rng=np.random.default_rng(2)
    o=Image.new('RGB',(gw*s,gh*s),PAPER); od=ImageDraw.Draw(o)
    for j in range(gh):
        ft=sm((j/gh)/FT) if FT>0 else 1; fb=sm((1-j/gh)/FB) if FB>0 else 1
        for i in range(gw):
            cov=min(ft,fb); n=rng.random(); cov=cov*1.12-(1-cov)*.42*n
            if cov<=.06: continue
            side=int(round((s-1)*min(1,max(.0,cov))/2))*2
            if side<2: continue
            m=(s-side)//2; od.rectangle([i*s+m,j*s+m,i*s+m+side-1,j*s+m+side-1],fill=tuple(int(q) for q in res[j,i]))
    o.quantize(64,method=Image.MEDIANCUT,dither=Image.NONE).save(out,optimize=True)
full,hz=build(set()); fr=quant(full)
paint(quant(build({3,4,5})[0]),'L-base.png')
import itertools
def diffmask(k):
    a=np.array(build(set())[0].resize((gw,gh),Image.BOX)).astype(int); b=np.array(build({k})[0].resize((gw,gh),Image.BOX)).astype(int)
    return np.abs(a-b).sum(2)>60
for k,n in ((4,'left'),(3,'mid'),(5,'right')):
    m=diffmask(k); ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    im=Image.new('RGBA',((x1-x0)*s,(y1-y0)*s),(0,0,0,0)); dd=ImageDraw.Draw(im)
    for j,i in zip(ys,xs): dd.rectangle([(i-x0)*s,(j-y0)*s,(i-x0)*s+s-2,(j-y0)*s+s-2],fill=tuple(int(q) for q in fr[j,i])+(255,))
    im.save(f'L-{n}.png',optimize=True); print(n,'x%',x0/gw*100,'y%',y0/gh*100,'w%',(x1-x0)/gw*100,'h%',(y1-y0)/gh*100)
unit=max(3,round(H*.026/CELL)); sx,sy=W*.5,hz-H*.20; fx=int(sx/CELL-unit*3.5); fy=int(sy/CELL-unit*3.5)
print('sun x%',fx/gw*100,'y%',fy/gh*100,'w%',unit*7/gw*100,'hz%',hz/H*100,'cells',gw,gh)
