import sight as s
import numpy as np,cv2 as cv
from stock_sync import Sweep,Register
rng=np.random.default_rng(42)
full=rng.integers(0,255,(600,256),dtype=np.uint8)
a=full[:384];b=full[128:512]
scan=Sweep()
assert scan.add(a,[('Nuts',40,180)])['items']=={'Nuts':1}
assert scan.add(a,[('Nuts',40,180)])['items']=={'Nuts':1}
assert scan.add(b,[('Nuts',40,52),('Nuts',50,300)])['items']=={'Nuts':2}
assert scan.add(np.zeros_like(a),[('Nuts',30,150)])['items']=={'Nuts':2}
raw={};r=Register(raw);r.configure({'syncRequest':'1796670200000'},1796670201)
r.ingest('Beute',a,[('Nuts',1,1)],1796670202)
assert 'latest' not in raw['stockSync']
r.ingest('Lager',a,[('Nuts',1,1)],1796670202)
assert raw['stockSync']['latest']['Lager|Nuts']['qty']==1
r.configure({'syncAuto':False},1796670203)
r.ingest('Lager',b,[('Water',1,1)],1796670204)
assert len(raw['stockSync']['latest'])==1
r.configure({'syncRequest':'1796670210000'},1796670211)
assert not raw['stockSync']['manual']['areas']
r.configure({'syncRequest':'1796670210000'},1796672211)
assert not r.active
api=s.engine();img=np.zeros((1080,1920),np.uint8)
for word,x,y in [('STASH',1280,78),('Ratchet',850,300),('Humpback',1400,350),('Humpback',1400,520),('AI-2',1400,700)]:
    cv.putText(img,word,(x,y),cv.FONT_HERSHEY_SIMPLEX,.8,235,2,cv.LINE_AA)
out=[];s.analyze(api,img,'Inventar',out);print([(x,z) for x,y,z in out]);assert len([n for n,x,y in out[0][2] if n=='Humpback'])==2
print('sync OK')
