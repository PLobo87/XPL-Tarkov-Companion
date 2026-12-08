"""Bounded visual inventory observations. Never persist pixels or raw OCR."""
from collections import Counter
import re
import cv2 as cv
import numpy as np

def hits(api,scale,pattern,lookup):
    rows=[]
    for row in api.GetTSVText(0).splitlines():
        v=row.split('\t',11)
        if len(v)!=12 or v[0]!='5' or float(v[10])<45: continue
        x,y,w,h=[int(float(t)/scale) for t in v[6:10]]
        rows.append((x,y,w,h,v[11]))
    out=[]
    for i,(x,y,w,h,t) in enumerate(rows):
        if i and x<rows[i-1][0]+rows[i-1][2]+18 and x>rows[i-1][0] and abs(y-rows[i-1][1])<7 and (rows[i-1][4]+' '+t).lower() in lookup:continue
        if i+1<len(rows):
            a,b,_,_,u=rows[i+1]
            if 0<a-x<w+18 and abs(y-b)<7 and (t+' '+u).lower() in lookup:t+=' '+u
        t=t.strip(' |:()[]').lower()
        if t in lookup and t not in ('ref','cat','technical','filter','master','fuel','tube','tape','search'):
            out.append((lookup[t],x,y))
    return out

def shift(old,new):
    if old is None or old.shape!=new.shape:return None
    if np.mean(cv.absdiff(old,new))<2:return 0
    h,w=new.shape
    candidates=[]
    for y in (0,h//3,2*h//3):
        a=old[y:y+h//3,4:w-4]
        if a.std()<14:continue
        score=cv.matchTemplate(new[:,4:w-4],a,cv.TM_CCOEFF_NORMED)[:,0]
        j=int(score.argmax())
        if score[j]<.88:continue
        score[max(0,j-3):j+4]=-1
        if score.max()<.84:candidates.append(y-j)
    return candidates[0] if candidates and max(candidates)-min(candidates)<=2 else None

class Sweep:
    def __init__(self):
        self.last=None;self.dy=0;self.seen=[];self.high={};self.frames=0;self.gaps=0
    def add(self,img,items):
        h,w=img.shape
        small=cv.resize(img,(256,384),interpolation=cv.INTER_AREA)
        delta=shift(self.last,small)
        if delta is None:
            if self.last is not None:self.gaps+=1
            self.dy=0;self.seen=[]
        else:self.dy+=delta
        self.last=small;self.frames+=1
        for name,x,y in items:
            a,b=x*256/w,y*384/h+self.dy
            if len(self.seen)<1500 and not any(n==name and abs(c-a)<10 and abs(d-b)<8 for n,c,d in self.seen):
                self.seen.append((name,a,b))
        for n,k in Counter(p[0] for p in self.seen).items():self.high[n]=max(self.high.get(n,0),k)
        return dict(items=self.high.copy(),frames=self.frames,gaps=self.gaps)

class Register:
    def __init__(self,data):
        self.data=data.setdefault('stockSync',{})
        self.auto={};self.manual={};self.last=0;self.token=None
    def configure(self,book,now):
        token=book.get('syncRequest') or ''
        if not isinstance(token,str) or not re.fullmatch(r'\d{13}',token) or now-int(token[:10])>=1800:token=''
        self.active=token
        self.enabled=book.get('syncAuto',True)
        if token and token==book.get('relayRun') and self.data.get('finished')==token:self.active=''
        if token!=self.token:
            self.token=token;self.manual={}
            if token and self.data.get('manual',{}).get('id')!=token:
                self.data['manual']={'id':token,'areas':{}}
            return True
        return False
    def ingest(self,side,img,items,now):
        if side not in ('Lager','Junkbox'):return
        if now-self.last>90:self.auto={}
        self.last=now
        for bucket,scans,on in [('manual',self.manual,self.active),('auto',self.auto,self.enabled)]:
            if not on:continue
            scan=scans.setdefault(side,Sweep())
            result=scan.add(img,items)
            dest=self.data.setdefault(bucket,{}).setdefault('areas',{})
            old=dest.get(side,{})
            if bucket=='manual' and old.get('frames',0)>=result['frames'] and not hasattr(scan,'resumed'):
                scan.resumed=True;scan.frames+=old.get('frames',0);scan.gaps+=old.get('gaps',0)+1
                for name,k in old.get('items',{}).items():scan.high[name]=max(scan.high.get(name,0),k)
                result.update(items=scan.high.copy(),frames=scan.frames,gaps=scan.gaps)
            if bucket=='auto':
                for n,k in result['items'].items():
                    if any(t[0]==n for t in items):self.data.setdefault('latest',{})[side+'|'+n]={'qty':k,'at':now}
            dest[side]=dict(result,at=now)


