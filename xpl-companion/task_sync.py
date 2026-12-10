"""Local trader task reader. Only validated objective records leave this module."""
import re

TRADERS=('Prapor','Therapist','Fence','Skier','Peacekeeper','Mechanic','Ragman','Jaeger','Ref')
LIMIT=1800
FRACTION=re.compile(r'(?<![\w/])([0-9OoØ]{1,3})\s*/\s*([0-9OoØ]{1,3})(?![\w/])')
VERB=re.compile(r'\b(hand over|handover|turn in|find|collect|obtain|submit|deliver|bring)\b',re.I)
FIR=re.compile(r'\b(?:found |find )?in[ -]raid\b',re.I)

def objective(text,names,lookup):
    text=' '.join(text.split())
    action=VERB.search(text)
    if not action:return
    counts=FRACTION.findall(text)
    if len(counts)!=1:return
    have,goal=(int(re.sub('[OoØ]','0',n)) for n in counts[0])
    if not 0<=have<=goal or not goal:return
    # A small stock dictionary can recognise just one item in a compound goal.
    # Do not assign the whole counter to it, even when the other name is unknown.
    if re.search(r'\b(?:and|or)\b(?!\s*(?:hand over|turn in|transfer)\b)',text,re.I):return
    label=re.search(r'["“]([^"”]+)["”]',text)
    if label:
        name=lookup.get(label[1].strip().lower())
    else:
        items=[lookup[m[0].lower()] for m in names.finditer(text)]
        name=items[0] if len(items)==1 else None
    if not name:return
    handing=action[0].lower() in ('hand over','handover','turn in','submit','deliver','bring')
    return dict(name=name,action='Abgabe' if handing else 'Fund',have=have,goal=goal,fir=bool(FIR.search(text)))

def paired_handover(text,previous):
    if not previous or previous['action']!='Fund':return
    match=re.search(r'\bhand\s*over the items?\s*[:.]*\s*(\d{1,3})\s*/\s*(\d{1,3})(?![\d/])',text,re.I)
    if not match or len(FRACTION.findall(text))!=1:return
    have,goal=map(int,match.groups())
    if goal==previous['goal'] and have<=previous['have']:
        return dict(previous,action='Abgabe',have=have)

def update_counters(old,rows,now,source='Händleransicht'):
    # An overview percentage cannot replace per-item evidence.
    roster=old.get('taskRoster',{})
    facts=[dict(f) for f in old.get('taskFacts',[])]
    changed=False
    for r in rows:
        matches=[q for q in roster.get('rows',[]) if q.get('type')!='Operational'
                 and q.get('trader')==r['trader'] and q['quest'].casefold()==r['quest'].casefold()]
        if len(matches)!=1 or 'ttl' in r or r['quest'].casefold()=='find and transfer':continue
        for f in facts:
            if not f.get('snapshot') or f.get('until') or f.get('at')!=roster.get('at'):continue
            if (f.get('trader'),f['quest'].casefold(),f.get('name'),f.get('goal'))!=(r['trader'],r['quest'].casefold(),r['name'],r['goal']):continue
            if f.get('action')!=r['action'] and not (r['action']=='Abgabe' and f.get('action')=='Fund' and f.get('fir')):continue
            if f['have']<r['have']<=r['goal'] and now>f.get('observedAt',0):
                f.update(have=r['have'],observedAt=now,source=source)
                changed=True
    if not changed:return None
    for f in facts:
        if f.get('snapshot') and f.get('at')==roster['at']:
            f.setdefault('observedAt',f['at'])
            f['at']=now
    return dict(old,taskFacts=facts,taskRoster=dict(roster,at=now,fullAt=roster.get('fullAt',roster['at'])))

def merge(rows,entry):
    # A second sighting updates a counter, never adds it to the previous one.
    def key(r):return (r['trader'],r['quest'].casefold(),r['name'],r['action'])
    return [entry]+[r for r in rows if key(r)!=key(entry) and r['until']>entry['at']][:199]

def request(book,now):
    token=book.get('taskRequest')
    if not isinstance(token,str) or not re.fullmatch(r'\d{13}',token):return ''
    return token if 0<=now-int(token[:10])<LIMIT and not book.get('syncRequest') and not book.get('sightPaused') else ''

def trader_panel(gray):
    # EFT's trader panel is centred in a 16:9 safe area, including on ultrawide.
    h,w=gray.shape
    width=min(w,round(h*16/9))
    left=(w-width)//2
    def crop(x,y,r,b):
        return gray[round(y*h/1440):round(b*h/1440),left+round(x*width/2560):left+round(r*width/2560)]
    # The selected trader is the only one with a pale lower tile.
    selected=[t for i,t in enumerate(TRADERS) if crop(25+166*i,232,144+166*i,286).mean()>125]
    if len(selected)!=1:return None
    return selected[0],crop

def passive_page(gray,prefs,raid,busy):
    if raid or busy or prefs.get('sightPaused') or prefs.get('syncRequest'):
        return False
    return trader_panel(gray) is not None

def read_page(gray,line,rows,names,lookup):
    panel=trader_panel(gray)
    if not panel:return 'Händleransicht',[]
    trader,crop=panel
    active=line(crop(2378,321,2481,377))
    if not re.fullmatch(r'active[!l1. ]*',active.strip(),re.I):return 'Aktive Aufgabe',[]
    title=line(crop(819,320,2050,378)).strip(' |:•-')
    if not re.fullmatch(r"[\w][\w .,'’&!?():–—-]{2,79}",title):return 'Aufgabentitel',[]
    if title.lower()=='find and transfer':title='Find and transfer'
    # Read single horizontal text bands, keeping counters on the correct row.
    body=crop(775,757,2520,1350)
    height=len(body)
    ink=(body>135).sum(axis=1)
    bands=[]
    for y,count in enumerate(ink):
        if count<max(5,body.shape[1]//180):continue
        if not bands or y-bands[-1][1]>max(3,round(height*.009)):bands.append([y,y])
        else:bands[-1][1]=y
    out=[]
    previous=None
    for top,bottom in bands[:18]:
        if not .015*height<bottom-top<.074*height:continue
        pad=max(4,round(height*.016))
        band=body[max(0,top-pad):bottom+pad+1]
        text=line(band)
        if re.search(r'\brewards?\b',text,re.I):break
        prior=previous if previous and .085*height<top-last_top<.16*height else None
        previous=None
        if not VERB.search(text):continue
        result=objective(text,names,lookup) or paired_handover(text,prior)
        if not result:
            extra=' '.join(rows(band))
            result=objective(extra,names,lookup) or paired_handover(extra,prior)
        if result and result['action']=='Fund':
            previous,last_top=result,top
        if result:out.append(dict(result,trader=trader,quest=title))
    if not out:return 'Aufgabenziele',[]
    if title=='Find and transfer':
        # Countdown of the selected operational task, never another trader's timer.
        area=crop(25,423,745,1344)
        light=(area>128).mean(axis=1)
        selected=[i for i,f in enumerate(light) if f>.68]
        if selected and selected[-1]-selected[0]<len(area)*.13:
            y=round((selected[0]+selected[-1])/2/len(area)*921)+423
            timer=line(crop(615,y-5,731,y+37))
            m=re.search(r'(\d{1,2}):([0-5]\d):([0-5]\d)',timer)
            if m:
                for r in out:r['ttl']=int(m[1])*3600+int(m[2])*60+int(m[3])
    return 'Erfasst',out

class TaskSync:
    def __init__(self,data):
        self.data=data
        self.last=-100
        self.stamp=None
        self.token=''
        self.reads=0

    def configure(self,book,now):
        token=request(book,now)
        if token!=self.token:
            self.token=token
            self.stamp=None
            self.reads=0
            self.last=-100
        if token and self.data.get('taskSync',{}).get('id')!=token:
            prev=self.data.get('taskSync',{})
            self.data['taskSync']=dict(id=token,rows=prev.get('rows',[]),seen=0,stage='Bereit')
        return token

    def due(self,gray,now,cv):
        if now-self.last<.6:return False
        self.last=now
        h,w=gray.shape
        width=min(w,round(h*16/9))
        left=(w-width)//2
        # Ignore trader clocks, animated portraits and reward icons.
        stamp=cv.resize(gray[int(h*.216):int(h*.84),left+int(width*.30):left+width],(360,168),interpolation=cv.INTER_AREA)
        if self.stamp is not None and (cv.absdiff(stamp,self.stamp)>20).sum()<14:
            if self.reads>=2 and now-self.last_read<5:return False
        else:self.reads=0
        self.stamp=stamp
        self.reads+=1
        self.last_read=now
        return True

    def accept(self,stage,rows,now):
        if not self.token and not rows:return
        state=self.data.setdefault('taskSync',dict(id=None,rows=[],seen=0,stage='Bereit'))
        if self.token:state.update(stage=stage)
        else:state['passiveAt']=now
        if rows:state['at']=now
        for r in rows:
            record=dict(r)
            ttl=record.pop('ttl',86400)
            record.update(at=now,until=now+ttl,run=self.token or 'passive')
            state['rows']=merge(state['rows'],record)
        if self.token:state['seen']=sum(r.get('run')==self.token for r in state['rows'])
