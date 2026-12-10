"""Build the XPL rotorcraft from solid rings, pitched blades and a bevelled hull.
Bake a seamless cycle once so the desktop widget needs no GPU context."""
from math import sin,cos,tau
from PIL import Image,ImageDraw
from pathlib import Path
N=120
W,H=144,100
def frame(i,scale=1):
    t=tau*i/N
    yaw=.33*sin(t)+.09*sin(2*t)
    pitch=.45+.115*cos(2*t+.45)
    bank=.115*sin(2*t-.3)
    ca,sa,cb,sb,cc,sc=cos(yaw),sin(yaw),cos(pitch),sin(pitch),cos(bank),sin(bank)
    def project(p):
        x,y,z=p
        x,z=ca*x+sa*z,-sa*x+ca*z
        y,z=cb*y-sb*z,sb*y+cb*z
        x,y=cc*x-sc*y,sc*x+cc*y
        k=165/(12-z)
        return 216+k*x,144-k*y,z
    out=Image.new('RGBA',(3*W,3*H))
    draw=ImageDraw.Draw(out)
    def render(polys):
        order=[]
        for points,color in polys:
            v=[project(p) for p in points]
            order.append((sum(p[2] for p in v)/len(v),[(round(x),round(y)) for x,y,z in v],color))
        for _,pts,col in sorted(order,key=lambda p:p[0]):draw.polygon(pts,col)
    def ring(x,y,r,steps=36):
        return [(x+r*cos(a*tau/steps),y,r*sin(a*tau/steps)) for a in range(steps)]
    def bridge(a,b,c):
        for j in range(len(a)):
            yield [a[j-1],a[j],b[j],b[j-1]],c(j) if callable(c) else c
    def metal(j):
        k=round(37+23*cos(tau*j/36+1.6*yaw)+10*sin(j*1.03))
        return k,k+7,k+12
    for side in (-1,1):
        x=side*6.37
        polys=[]
        a,b,d,e=ring(x,-.56,3.8),ring(x,.72,3.8),ring(x,.86,3.6),ring(x,.86,3.25)
        polys.extend(bridge(a,b,metal))
        polys.extend(bridge(b,d,lambda j:'#ffb856' if j%18 in (5,6,7) else '#a6afa9'))
        polys.extend(bridge(d,e,lambda j:'#dd8125' if j%18 in (5,6,7) else '#53616b'))
        polys.extend(bridge(e,ring(x,-.56,3.25),'#121f27'))
        polys.extend(bridge(a,ring(x,-.74,3.58),'#111b24'))
        for j in range(7):
            angle=tau*j/7+side*t*29/7
            def tip(r,offset,h):return x+r*cos(angle+offset),h,r*sin(angle+offset)
            polys.append(([tip(.45,-.08,.14),tip(3.21,.12,.28),tip(3.21,.51,-.08),tip(.45,.32,-.06)],'#46535d'))
            polys.append(([tip(.48,-.08,.15),tip(3.21,.12,.29),tip(3.21,.19,.24)],'#9daaad'))
        top=ring(x,.63,.79,16)
        polys.extend(bridge(ring(x,-.15,.84,16),top,'#131d24'))
        polys.append((top,'#a46a33'))
        polys.append((ring(x,.69,.59,16),'#5f6b70'))
        render(polys)
    def section(z,w,h):
        return [(x*w,y*h,z) for x,y in [(-.55,1),(.55,1),(1,.48),(1,-.38),(.62,-1),(-.62,-1),(-1,-.38),(-1,.48)]]
    hull=[]
    seq=[section(-3,2.7,1.65),section(-2.2,3.64,2.32),section(1.7,3.58,2.29),section(2.44,2.95,1.76)]
    for j,(a,b) in enumerate(zip(seq,seq[1:])):
        hull.extend(bridge(a,b,lambda k:['#b66723','#556575','#eb912b','#945016','#293441','#18212a','#263039','#384450'][k] if j==1 else ['#df913a','#85939a','#ffbd5a','#594430','#15222b','#10171e','#28323a','#313d47'][k]))
    render(hull)
    render([(seq[-1],'#111c24')])
    for j in range(5):
        z=-1.85+j*.5
        render([([(-1.22,2.34,z),(1.22,2.34,z),(1.22,2.34,z+.23),(-1.22,2.34,z+.23)],'#111a20')])
    def lens(r,z,col,x=0,y=-.32):
        render([([(x+r*cos(a*tau/40),y+r*sin(a*tau/40),z) for a in range(40)],col)])
    for r,z,col in [(1.98,2.48,'#46525a'),(1.81,2.57,'#0a1119'),(1.6,2.66,'#9b7955'),(1.48,2.72,'#071219'),(1.24,2.76,'#008790'),(1.04,2.79,'#55fff0'),(.82,2.82,'#054859'),(.65,2.84,'#081d30')]:lens(r,z,col)
    lens(.22,2.87,'#e1ffff',-.29,.03)
    lens(.11,2.9,'#52dcec',.3,-.56)
    return out.resize((W*scale,H*scale),Image.Resampling.LANCZOS)
def bake(scale=1):
    w,h=W*scale,H*scale
    atlas=Image.new('RGBA',(w*10,h*(N//10)))
    for i in range(N):atlas.paste(frame(i,scale),(w*(i%10),h*(i//10)))
    name='drone-frames.png' if scale==1 else f'drone-frames-{scale}x.png'
    atlas.save(Path(__file__).parent/'dist'/name,compress_level=3)
if __name__=='__main__':bake()
