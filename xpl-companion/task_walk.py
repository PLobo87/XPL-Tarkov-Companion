"""Explicit Character > Tasks tour. Never clicks objectives or trader actions."""
import re,time,json,ctypes as c
from ctypes import wintypes as wt
from difflib import SequenceMatcher
from pathlib import Path
ROOT=Path(__file__).resolve().parent
FILE=ROOT/'dist/task-roster.json'
TABS=('Story','Side','Operational')
def clean_title(title,kind):
    if kind=='Story' and re.fullmatch(r'Tour(?: [a-z]{1,3})?',title,re.I):return 'Tour'
    if title=='Rough Tarkav':return 'Rough Tarkov'
    return title
def checked_progress(text,bar):
    # A misread percent sign can introduce an extra digit. Cross-check the fill.
    m=re.fullmatch(r'(\d{1,3})%',text.replace(' ','').replace('O','0'))
    if not m:return None
    percent=int(m[1])
    if percent>100:return None
    if not bar.size:return None
    columns=bar.mean(axis=0)
    if columns.max()>165 or columns.min()>130:return None
    lit=columns>73
    edge=int(lit.sum())
    if (lit[:edge]==False).sum()+lit[edge:].sum()>3:return None
    fill=100*edge/len(lit)
    return percent if abs(fill-percent)<=2.5 else None
def read_percent(label,bar,line,cv):
    p=checked_progress(line(label),bar)
    if p is not None:return p
    # Separate the trailing percent sign from the digit run before OCR.
    ink=(label>128).sum(axis=0)>1
    groups=[]
    for x in ink.nonzero()[0]:
        if not groups or x-groups[-1][-1]>2:groups.append([])
        groups[-1].append(x)
    groups=[g for g in groups if len(g)>=5]
    if not 2<=len(groups)<=4:return None
    if not 13<=len(groups[-1])<=31:return None
    digits=label[:,max(0,groups[0][0]-2):groups[-2][-1]+1]
    for level in (115,145):
        tile=cv.threshold(digits,level,255,cv.THRESH_BINARY)[1]
        text=line(cv.copyMakeBorder(tile,4,4,7,7,cv.BORDER_CONSTANT,value=0))
        value=checked_progress(text.strip().replace('o','0')+'%',bar)
        if value is not None:return value
    return None

def keep_previous(rows,previous):
    prior={(r['type'],norm(r['quest'])):r for r in previous.get('rows',[]) if r.get('type')=='Side'}
    for row in rows:
        if row.get('type')!='Side' or 'progress' in row:continue
        last=prior.get(('Side',norm(row['quest'])),{})
        value=last.get('progress',last.get('previousProgress'))
        stamp=previous.get('at') if 'progress' in last else last.get('previousAt')
        if type(value) is int and 0<=value<=100 and stamp:
            row.update(previousProgress=value,previousAt=stamp)
    return rows
def norm(s):return re.sub('[^a-z0-9]','',s.lower())
def closest(s,choices,threshold=.9):
    matches=sorted(((SequenceMatcher(None,norm(s),norm(t)).ratio(),t) for t in choices),reverse=True)
    return matches[0][1] if matches and matches[0][0]>=threshold and (len(matches)==1 or matches[0][0]-matches[1][0]>.04) else s
def centers(mask):
    result=[]
    for i,n in enumerate(mask):
        if not n:continue
        if not result or i-result[-1][-1]>4:result.append([])
        result[-1].append(i)
    return [(v[0]+v[-1])//2 for v in result if 10<=v[-1]-v[0]<=37]
def snapshot(old,rows,now,key):
    completed=old.get('taskRoster',{}).get('completed',{})
    rows=[r for r in rows if r.get('type')!='Side' or r['quest'] not in completed]
    keep_previous(rows,old.get('taskRoster',{}))
    titles={norm(r['quest']) for r in rows if r['type']!='Operational'}
    facts=[dict(f,at=now,observedAt=f.get('observedAt',f.get('at'))) for f in old.get('taskFacts',[]) if f.get('snapshot') and not f.get('until') and norm(f['quest']) in titles]
    return dict(old,taskRoster=dict(at=now,source='Relay',rows=rows,completed=completed),taskFacts=facts,finishedRun=key)
class Walk:
    def __init__(self,data,relay,read,book):
        self.data,self.r,self.read,self.book=data,relay,read,book
        self.key=read(book,{}).get('taskWalk','')
        self.active=False
        data['walkReader']=bool(relay)
        if data.get('walk',{}).get('running'):self.stop('Neustart · bitte erneut starten')
    def report(self,msg):
        self.data['walk']=dict(id=self.key,running=self.active,message=msg,count=len(getattr(self,'rows',{})))
    def stop(self,msg):
        self.active=False;self.report(msg)
    def check(self,prefs,hwnd):
        key=prefs.get('taskWalk','')
        if key and key!=self.key and self.r:
            self.key=key
            if not (isinstance(key,str) and re.fullmatch('[0-9]{13}',key) and 0<=time.time()-int(key)/1000<15):return
            self.active=True;self.start=time.monotonic();self.ready=0;self.bound=self.pos=None
            self.rows={};self.tab=0;self.story=0;self.clicked=False;self.down=False;self.prev=None;self.steps=0
            self.old=self.read(FILE,{})
            self.known={r['quest']:r for r in self.old.get('taskRoster',{}).get('rows',[]) if r['type']!='Operational'}
            for name in ('First Aid','The Huntsman Path - Woods Keeper','Swift','Rough Tarkov','All This Filth...'):
                self.known[name]={'trader':'Jaeger'}
            self.report('Character → Tasks öffnen · Maus ruhen lassen')
        if not self.active:return
        if key!=self.key or prefs.get('taskRequest')!=key or prefs.get('syncRequest') or prefs.get('hideoutRequest') or prefs.get('sightPaused') or self.r.abort():return self.stop('Angehalten')
        if self.bound and (self.bound!=hwnd or self.pos!=self.r.cursor()):return self.stop('Fokus oder Maus geändert')
        if time.monotonic()-self.start>(150 if self.bound else 40) or self.steps>=85:return self.stop('Zeitlimit · alter Stand erhalten')
    def allowed(self,hwnd):
        self.check(self.read(self.book,{}),hwnd)
        if not self.active:return False
        if not self.r.lab() or self.r.u.GetForegroundWindow()!=hwnd or self.r.abort():
            self.stop('Relay oder Spielfokus prüfen');return False
        return True
    def move(self,hwnd,x,y,wheel=0):
        if not self.allowed(hwnd):return
        u=self.r.u;win=c.c_void_p(hwnd);rect=wt.RECT()
        if not u.GetClientRect(win,c.byref(rect)) or (rect.bottom,rect.right)!=self.shape:return self.stop('Fenstergröße geändert')
        p=wt.POINT(round(self.left+x*self.scale),round(y*self.scale))
        if not u.ClientToScreen(win,c.byref(p)) or u.WindowFromPoint(p)!=hwnd:return self.stop('Aufgaben verdeckt')
        self.bound=hwnd;self.pos=(p.x,p.y);u.SetCursorPos(*self.pos);time.sleep(.09)
        if not self.allowed(hwnd) or u.WindowFromPoint(p)!=hwnd:return self.stop('Eingabe unterbrochen')
        if wheel:
            for _ in range(3):
                if not self.r.lab() or self.r.abort() or u.GetForegroundWindow()!=hwnd or self.r.cursor()!=self.pos:return self.stop('Eingabe unterbrochen')
                u.mouse_event(0x800,0,0,wheel*120,0);time.sleep(.09)
        else:
            u.mouse_event(2,0,0,0,0);u.mouse_event(4,0,0,0,0)
        self.ready=time.monotonic()+.53;self.steps+=1
        self.report(TABS[self.tab]+' · '+str(len(self.rows))+' Aufgaben')
    def step(self,hwnd,g,cv,line):
        if time.monotonic()<self.ready:return
        self.ready=time.monotonic()+.4
        h,w=self.shape=g.shape
        self.scale=h/1440;inner=round(h*16/9);self.left=(w-inner)//2
        if self.left<0:return self.stop('Seitenverhältnis prüfen')
        a=cv.resize(g[:,self.left:self.left+inner],(2560,1440))
        def txt(x,y,r,b):return line(a[y:b,x:r])
        sidebar=norm(txt(1735,64,2040,106))
        if 'taskitems' not in sidebar or a[19:49,1460:1655].mean()<145:
            if self.bound:self.stop('Tasks nicht mehr sichtbar')
            else:self.report('Character → Tasks öffnen · englische Ansicht')
            return
        tabs=[a[69:109,l:r].mean() for l,r in [(36,183),(224,362),(405,680)]]
        if max(tabs)<145:return self.stop('Reiter unklar')
        if tabs.index(max(tabs))!=self.tab:
            if self.clicked:return self.stop('Reiterwechsel nicht bestätigt')
            self.clicked=True
            return self.move(hwnd,[118,295,555][self.tab],90)
        self.clicked=False
        if self.tab==0:
            y=197+self.story*136
            if y<1330 and (a[y-55:y+54,48:152]>140).sum()>220:
                if not getattr(self,'reading',False):
                    self.reading=True
                    return self.move(hwnd,100,y)
                self.reading=False
                title=txt(222,217,960,270).strip(' |')
                active=norm(txt(1546,204,1652,250))
                if not title or active not in ('active','completed','complete'):return self.stop('Kapitel nicht lesbar · '+active[:12])
                if active=='active':
                    title=closest(clean_title(title,'Story'),self.known,.85)
                    self.rows[('Story',title)]=dict(type='Story',quest=title,trader=self.known.get(title,{}).get('trader',''),map=self.known.get(title,{}).get('map',''))
                self.story+=1;return
            if not self.story:return self.stop('Keine Kapitel erkannt')
            self.tab=1;return
        kind=TABS[self.tab]
        if norm(txt(1232,72,1360,110)) not in ('search','searcn'):return self.stop('Suchfeld leeren oder Ansicht prüfen')
        bar=(a[188:1396,1685:1691].mean(axis=1)>145).nonzero()[0]
        if len(bar)>18 and not self.down and bar[0]>7:return self.move(hwnd,924,701,1)
        self.down=True
        empty='noactivetasks' in norm(txt(710,757,1010,828))
        if not empty:
            ys=centers(((a[188:1396,1262:1378]>125).sum(axis=1)>4))
            if not ys:return self.stop(kind+' · Statusspalte nicht erkannt')
            for pos in ys:
                y=188+pos
                if y<215 or y>1370:continue
                status=norm(txt(1250,y-18,1398,y+19))
                if status not in ('active','activel','active1','availableforfinish','readytoturnin'):
                    if status in ('completed','locked','available'):continue
                    return self.stop(kind+' · Status unklar '+status[:14])
                title=txt(354,y-23,1013,y+22).strip(' |')
                if not re.fullmatch(r"[\w][\w .,'’&!?():–—-]{1,85}(?: \[PV[PE] ZONE\])?(?: \[PV[PE] ZONE\])?",title):return self.stop(kind+' · Titel unklar')
                if self.tab==1:title=closest(clean_title(title,kind),self.known)
                location=txt(1027,y-23,1215,y+22)
                location=closest(location,['Any location','Woods','Streets of Tarkov','Shoreline','Factory','Customs','Interchange','Reserve','Ground Zero','Lighthouse','The Lab'],.76)
                progress=read_percent(a[y-43:y-1,1450:1657],a[y+18:y+29,1441:1666],line,cv)
                row=dict(type=kind,quest=title,trader=self.known.get(title,{}).get('trader','') if self.tab==1 else '',map='Alle' if location=='Any location' else location)
                if progress is not None:row['progress']=progress
                if kind=='Side' and title.startswith('Gunsmith - '):row['trader']='Mechanic'
                identity=(kind,norm(title),norm(location))
                if self.tab==2:
                    timer=txt(1425,y+5,1670,y+54)
                    tm=re.search(r'(\d{1,3}):([0-5]\d):([0-5]\d)',timer)
                    if tm:row['until']=int(time.time())+sum(int(v)*s for v,s in zip(tm.groups(),(3600,60,1)))
                    identity+=(int(a[y-40:y+40,80:167].mean()),)
                if identity not in self.rows or 'progress' in row:self.rows[identity]=row
        if len(bar)>18 and bar[-1]<1200:
            if self.prev==int(bar[0]):return self.stop('Scrollbalken steht · erneut starten')
            self.prev=int(bar[0])
            return self.move(hwnd,919,701,-1)
        if self.tab==1:
            self.tab=2;self.down=False;self.prev=None;return
        if not self.allowed(hwnd):return
        result=snapshot(self.old,list(self.rows.values()),int(time.time()),self.key)
        tmp=FILE.with_suffix('.tmp')
        tmp.write_text(json.dumps(result,ensure_ascii=False),'utf8')
        tmp.replace(FILE)
        self.stop('Drei Reiter gelesen · '+str(len(self.rows))+' Aufgaben')
        self.data['walk']['at']=result['taskRoster']['at']

def visible_tasks(gray,cv,line,previous):
    """Read only visible rows. No input, no assumptions about hidden tasks."""
    h,w=gray.shape
    inner=round(h*16/9)
    if inner>w:return []
    x=(w-inner)//2
    a=cv.resize(gray[:,x:x+inner],(2560,1440))
    def txt(l,t,r,b):return line(a[t:b,l:r]).strip(' |')
    if a[19:49,1460:1655].mean()<145 or 'taskitems' not in norm(txt(1735,64,2040,106)):return []
    tabs=[a[69:109,l:r].mean() for l,r in [(36,183),(224,362),(405,680)]]
    if max(tabs)<145:return []
    kind=TABS[tabs.index(max(tabs))]
    known={r['quest']:r for r in previous if r.get('type')==kind}
    if kind=='Story':
        title=closest(clean_title(txt(222,217,960,270),kind),known)
        state=norm(txt(1546,204,1652,250))
        if state not in ('active','completed','complete') or not title:return []
        return [dict(type=kind,quest=title,done=state!='active')]
    result=[]
    for pos in centers(((a[188:1396,1262:1378]>125).sum(axis=1)>4)):
        y=188+pos
        if not 232<=y<=1370:continue
        state=norm(txt(1250,y-18,1398,y+19))
        if state not in ('active','activel','active1','availableforfinish','readytoturnin','completed'):continue
        title=clean_title(txt(354,y-23,1013,y+22),kind)
        if not re.fullmatch(r"[\w][\w .,'’&!?():–—-]{1,85}",title):continue
        title=closest(title,known,.94)
        loc=closest(txt(1027,y-23,1215,y+22),['Any location','Woods','Streets of Tarkov','Shoreline','Factory','Customs','Interchange','Reserve','Ground Zero','Lighthouse','The Lab'],.82)
        if loc not in ('Any location','Woods','Streets of Tarkov','Shoreline','Factory','Customs','Interchange','Reserve','Ground Zero','Lighthouse','The Lab'):continue
        row=dict(type=kind,quest=title,map='Alle' if loc=='Any location' else loc,done=state=='completed')
        if kind=='Operational':
            m=re.search(r'(\d{1,3}):([0-5]\d):([0-5]\d)',txt(1425,y+5,1670,y+54))
            if not m:continue
            row['until']=int(time.time())+sum(int(v)*s for v,s in zip(m.groups(),(3600,60,1)))
        else:
            p=read_percent(a[y-43:y-1,1450:1657],a[y+18:y+29,1441:1666],line,cv)
            if p is not None:row['progress']=p
        result.append(row)
    return result

def merge_visible(old,observed,prior,now):
    roster=old.get('taskRoster',{})
    rows=[dict(r) for r in roster.get('rows',[])]
    def key(r):return r['type'],norm(r['quest']),norm(r.get('map','')) if r['type']=='Operational' else ''
    def stable(r):return {k:v for k,v in r.items() if k!='until'}
    closed={}
    confirmed=[stable(r) for r in prior]
    for r in observed:
        hits=[q for q in rows if key(q)==key(r)]
        if len(hits)>1 or sum(key(q)==key(r) for q in observed)>1:continue
        if stable(r) not in confirmed and (not hits or r.get('done')):continue
        if r.get('done'):
            if hits:
                if r['type']=='Side':closed[hits[0]['quest']]=int(now)
                rows.remove(hits[0])
            continue
        if hits:
            item=hits[0]
            if 'until' in r and abs(item.get('until',0)-r['until'])<10:r={**r,'until':item['until']}
            item.update({k:v for k,v in r.items() if k!='done'})
            if 'progress' in r:
                item.pop('previousAt',None);item.pop('previousProgress',None)
        else:rows.append({k:v for k,v in r.items() if k!='done'})
    if rows==roster.get('rows',[]):return None
    result=snapshot(old,rows,now,old.get('finishedRun',''))
    if closed:result['taskRoster']['completed']={**roster.get('completed',{}),**closed}
    result['taskRoster'].update(source='Sichtprüfung',fullAt=roster.get('fullAt',roster.get('at')))
    return result

class CompletionFeed:
    """Follow new success messages only during the selected profile's session."""
    pattern=re.compile(rb'"type"\s*:\s*12\s*,\s*"dt"\s*:\s*(\d+)\s*,\s*"text"\s*:\s*"[^"]{0,120}"\s*,\s*"templateId"\s*:\s*"([a-f0-9]{24}) successMessageText"')
    def __init__(self,logs):
        self.logs=logs
        self.path=None
        self.offset=0
        self.tail=b''
        self.next=0
        self.start=time.time()
        self.ids={}
        try:
            catalog=json.loads((ROOT/'dist/quest-index.js').read_text('utf8').split('const questIndex=',1)[1].strip().rstrip(';'))
            for title,row in catalog.items():
                for uid in row[6]:
                    self.ids[uid]=title if uid not in self.ids else None
        except (OSError,ValueError,IndexError,TypeError):self.ids={}
    def poll(self,now):
        if now<self.next:return {}
        self.next=now+4
        try:
            folder=max(self.logs.glob('log_*'),key=lambda p:p.stat().st_mtime,default=None)
            if not folder:return {}
            path=max(folder.glob('*push-notifications_*.log'),default=None)
            if not path:return {}
            size=path.stat().st_size
            if path!=self.path or size<self.offset:
                self.path=path
                self.offset=max(0,size-65536)
                self.tail=b''
            if size==self.offset:return {}
            with path.open('rb') as f:
                f.seek(self.offset)
                buf=self.tail+f.read(262144)
                self.offset=f.tell()
            previous=len(self.tail)
            self.tail=buf[-512:]
            return {self.ids[m[2].decode()]:int(m[1]) for m in self.pattern.finditer(buf)
                    if m.end()>previous and self.start<=int(m[1])<=now+3 and self.ids.get(m[2].decode())}
        except OSError:return {}

def close_tasks(old,events,now):
    roster=old.get('taskRoster',{})
    rows=roster.get('rows',[])
    done={q:at for q,at in events.items() if sum(r.get('type')=='Side' and r['quest']==q for r in rows)==1}
    if not done:return None
    changed=dict(roster,completed={**roster.get('completed',{}),**done})
    result=snapshot(dict(old,taskRoster=changed),[dict(r) for r in rows],now,old.get('finishedRun',''))
    result['taskRoster'].update(source='Questabschluss',fullAt=roster.get('fullAt',roster.get('at')))
    return result
