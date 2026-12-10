import sight as s
import numpy as np
import cv2 as cv
a=s.engine()
img=np.zeros((1080,1920),np.uint8)
for j,line in enumerate(['DAILY TASKS','Find in raid Screwdriver 1/2','Hand over Matches 0/2','Time left 02:10:25']):
    cv.putText(img,line,(200,150+120*j),cv.FONT_HERSHEY_SIMPLEX,1.15,245,2,cv.LINE_AA)
r=s.analyze(a,img,'Aufgaben')
print(r)
assert len(r['tasks'])==2 and r['tasks'][0]['fir'] and r['tasks'][0]['goal']==2
assert not s.parse(['Matches','Screwdriver'],'Aufgaben')['tasks']
img.fill(0)
for word,x,y in [('LOOT',1280,78),('Ratchet',850,300),('Poxeram',1400,350)]:
    cv.putText(img,word,(x,y),cv.FONT_HERSHEY_SIMPLEX,.8,235,2,cv.LINE_AA)
r=s.analyze(a,img,'Inventar')
print(r)
assert 'Poxeram' in r['other'] and 'Poxeram' not in r['items']

raid_result=s.analyze(a,img,'Inventar',raid=True)
entries=list(s.sighting_rows(raid_result,True))
assert entries[-1][1]=='Beute · Poxeram',entries
assert all('Poxeram' not in label for key,label,_ in entries if key=='inventory')
assert len(list(s.sighting_rows(r,False)))==1
