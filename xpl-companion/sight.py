"""Local foreground Tarkov observer with optional per-raid image storage."""
import os, sys, time, json, re, ctypes as ct, queue, threading, gzip
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parent
V=ROOT/'vendor'
WEB=ROOT/'dist'
OUT=WEB/'sight.json'
from profiles import folder,snapshot
MODE=os.environ.get('XPL_MODE','pvp')
BOOK=folder(MODE)/'notebook.json'
OUT=snapshot(MODE,'sight.json')
os.environ['TESSDATA_PREFIX']=str(V)
os.environ['OMP_THREAD_LIMIT']='1'
sys.path.insert(0,str(V))
import cv2 as cv, numpy as np, tesserocr as tess
from windows_capture import WindowsCapture
cv.setNumThreads(1)
import stock_sync as sync
import task_sync
import task_walk
task_walk.FILE=snapshot(MODE,'task-roster.json')
import raid_trail, raid_menu
import hideout_sync
from journal import raid_id
from sources import LOGS
try:import relay_input as relay_scroll
except ImportError:relay_scroll=None
def read(path,default):
    try:return json.loads(path.read_text('utf-8-sig'))
    except (ValueError,OSError):return default
items={r[0] for r in read(WEB/'bestand.json',{})['junk']}
items.update(['Screwdriver','Short screwdriver','Long flat screwdriver','Flat screwdriver','Awl','Nuts','Salewa','Hunting matches','Pack of matches','Toolset','Multitool','Sewing kit','Spark plug','Power cord','Electric drill','Light bulb','Car battery','Corrugated hose','Gas analyzer','Duct tape','Measuring tape','Metal parts','Insulating tape','Water filter','Capacitors','Can of white salt','Pliers','Screw nuts','Pack of screws','Bundle of wires','Bolts','Wrench','WD-40','Motor','Battery','Relay','CPU fan','Powerbank','Crickent','Zibbo','Dry fuel','Matches','Scissors','Cable','LCD','Fuze','Sodium','SurvL','HMatches','FlatScrewdriver','Screwdr.','Screwdr','Screwdriver (short)'])
items.update(['Poxeram','HDD','Ratchet','F scdr.','F scdr','USB-A','MTape','SPlug','T-Plug'])
for group,place,goods in read(WEB/'bestand.json',{}).get('groups',[]):
    if group in ('Proviant','Medizin','Rucksäcke'):items.update(goods)
items.update(['Humpback','AFAK','AI-2','Water','Car medkit','Propital','Splint'])
from flight import MED_GROUPS
items.update(name for group in MED_GROUPS.values() for name in group if name not in ('Car','CAT'))
lookup={i.lower():i for i in items}
lookup.update({'ai2':'AI-2','ai-2':'AI-2','al-2':'AI-2','a1-2':'AI-2','f scdr.':'Flat screwdriver','f scdr':'Flat screwdriver','measuring tape':'MTape','spark plug':'SPlug'})
lookup.update({'pack of matches':'Matches','screw nuts':'Nuts','pack of screws':'Screws','electric drill':'Drill','bundle of wires':'Wires','hmatches':'Hunting matches','screwdr':'Screwdriver','screwdr.':'Screwdriver'})
# Explicit container labels only. Seeing a case never establishes its contents.
lookup.update({'ammo case':'Munitionskiste','ammo box':'Munitionskiste','ammobox':'Munitionskiste',
               'weapon case':'Waffenkoffer','weapons case':'Waffenkoffer','magazine case':'Magazinkoffer',
               'mag case':'Magazinkoffer','magbox':'Magazinkoffer','medicine case':'Medicine case',
               'medcase':'Medicine case','items case':'Item case','icase':'Item case',
               'holodilnick':'Holodilnick','injector case':'Injektortasche','injectors case':'Injektortasche',
               'money case':'Geldkoffer','documents case':'Dokumententasche','keytool':'Schlüsseletui'})
names=re.compile(r'(?<!\w)('+'|'.join(map(re.escape,sorted(lookup,key=len,reverse=True)))+r')(?!\w)',re.I)
goal=re.compile(r'\b(find|hand over|handover|turn in|obtain|deliver|collect|found in raid|bring|submit)\b',re.I)
ratio=re.compile(r'\b(\d{1,3})\s*/\s*(\d{1,3})\b')
def sighting_rows(found,raid):
    own=found['items']
    other=found.get('other') or {}
    groups=[('inventory','Inventar',own),('loot','Beute',other if found.get('side')=='Beute' else {})] if raid else [('inventory','Inventar',[*own,*other])]
    for key,title,names in groups:
        labels=list(dict.fromkeys(names))
        if labels:
            yield key,title+' · '+', '.join(labels[:3])+(' · weitere Arten: '+str(len(labels)-3) if len(labels)>3 else ''),tuple(sorted(labels))

def kind(text):
    if re.search(r'\b(operational tasks|daily tasks?|weekly tasks?|objectives?|task objectives|quests?|find and transfer|find in raid|hand over)\b',text,re.I):return 'Aufgaben'
    if re.search(r'junk\s*box',text,re.I):return 'Junkbox'
    if re.search(r'\b(stash|pockets|backpack|tactical rig|inventory|sorting table|gear|loot|equipment|transfer items)\b',text,re.I):return 'Inventar'
    if re.search(r'\btasks\b',text,re.I):return 'Menü'
    return ''

class RaidState:
    """Follow only game/session markers. Never retain log lines or profile data."""
    def __init__(self,root=LOGS):
        self.root=root
        self.path=None
        self.offset=0
        self.active=False
        self.key=None
        self.discover=self.check=0

    def poll(self,now):
        if now<self.check:return self.active
        self.check=now+.65
        try:
            if now>=self.discover:
                self.discover=now+15
                path=max(self.root.glob('log_*/*application_*.log'),
                         key=lambda p:p.stat().st_mtime_ns,default=None)
                if path!=self.path:
                    self.path,self.offset,self.active=path,0,False
                    self.key=None
            if not self.path:return False
            size=self.path.stat().st_size
            if size<self.offset:self.offset,self.active,self.key=0,False,None
            if size>self.offset:
                with self.path.open('rb') as f:
                    f.seek(self.offset)
                    for line in f:
                        if not line.endswith(b'\n'):break
                        msg=line.partition(b'|application|')[2].lstrip()
                        if msg.startswith((b'GameStarted:',b'GameStarting:',b'GameSpawn:')):
                            self.active=True
                        elif msg.startswith((b'CompleteSelectedProfile ',b'Matching with group id:',b'GameEnded:',b'GameStopped:')):
                            self.active=False
                            self.key=None
                            if msg.startswith(b'Matching with group id:'):
                                try:self.key=raid_id(line[:23].decode('ascii'))
                                except ValueError:pass
                        self.offset=f.tell()
        except OSError:
            self.key=None
            self.discover=now+1
        return self.active

class ScanPace:
    """Gate expensive OCR independently of capture and the small timer region."""
    def __init__(self):
        self.header=''
        self.mode=''
        self.stash=False
        self.tiny=self.stamp=None
        self.last_header=self.last_full=-100

    def inspect(self,api,g,now,raid,manual,scrolling):
        h,w=g.shape
        strip=g[:max(55,int(h*.085))]
        tiny=cv.resize(strip,(340,14),interpolation=cv.INTER_AREA)
        changed=self.tiny is None or np.count_nonzero(cv.absdiff(tiny,self.tiny)>20)>29
        age=now-self.last_header
        if age>=3 or (changed and age>=(1.1 if raid and not self.header else 0)):
            self.tiny=tiny
            self.last_header=now
            text=' '.join(ocr(api,strip,min(1.25,2400/w)))
            if raid:
                # TASKS can be an inactive tab in a raid. Require inventory evidence.
                header='Inventar' if re.search(r'\b(gear|inventory|loot|body|backpack|pockets|tactical rig|equipment)\b',text,re.I) else ''
            else:
                header=kind(text) or ('Inventar' if manual else '')
            # Gear and Tasks may share the same top navigation.
            stash=not raid and bool(re.search(r'\b(stash|sorting table)\b',text,re.I))
            if header!=self.header or stash!=self.stash:
                self.header=self.mode=header
                self.stash=stash
                self.stamp=None
        if not self.header:return False
        fast=not raid and (self.mode in ('Menü','Aufgaben') or self.header=='Aufgaben')
        gap=.85 if manual else .6 if fast else 2.5
        if self.stamp is not None and now-self.last_full<gap:return False
        stamp=cv.resize(g,(360,160),interpolation=cv.INTER_AREA)
        if self.stamp is not None and not scrolling:
            if np.count_nonzero(cv.absdiff(self.stamp,stamp)>14)<(12 if fast else 50):return False
        self.stamp=stamp
        self.last_full=now
        return True

def parse(lines,mode):
    counts=Counter(); quests=[]
    text='\n'.join(lines)
    daily=bool(re.search(r'\bdaily\b',text,re.I))
    clock=re.search(r'(?:time left|remaining|expires? in|time to complete)\s*[:\s]*(\d{1,2}:\d\d:\d\d|\d{1,2}h\s*\d{1,2}m)',text,re.I)
    for j,line in enumerate(lines):
        hit=[lookup[m[0].lower()] for m in names.finditer(line)]
        if not hit:continue
        if mode!='Aufgaben':
            counts.update(hit);continue
        context=line
        if not goal.search(context) and j and goal.search(lines[j-1]) and not names.search(lines[j-1]):context=lines[j-1]+' '+line
        if not goal.search(context) or len(hit)!=1:continue
        m=ratio.search(context)
        if not m and j+1<len(lines):m=ratio.fullmatch(lines[j+1].strip())
        a,b=map(int,m.groups()) if m else (None,None)
        if b is not None and (not b or a>b):a=b=None
        row=dict(name=hit[0],have=a,goal=b,fir=True if re.search(r'in[ -]raid',context,re.I) else None,daily=daily,clock=clock[1] if clock else None,action='Abgabe' if re.search('hand over|handover|deliver|submit',context,re.I) else 'Fund')
        if row not in quests:quests.append(row)
    return dict(mode=mode,items=dict(counts),tasks=quests)
def engine():
    lang=V/'eng.traineddata'
    if not lang.exists():lang.write_bytes(gzip.decompress((WEB/'ocr/eng.traineddata.gz').read_bytes()))
    return tess.PyTessBaseAPI(path=str(V),lang='eng',psm=tess.PSM.SPARSE_TEXT,oem=tess.OEM.LSTM_ONLY)
def result_lines(api,g,wide=False):
    h,w=g.shape
    import raid_result
    # Search the full width, including offset titles on ultrawide displays.
    # Bound OCR work by the display aspect ratio, never a fixed sample point.
    scale=min(1.6,1080/h,3840/w)
    split=max(1,round(.19*h))
    title=ocr(api,g[:split],scale)
    if not wide and not raid_result.has_title(title):return title
    lines=title+ocr(api,g[round(.15*h):round(.84*h)],scale)
    if wide and not raid_result.has_title(title) and not raid_result.classify(lines):
        # Retry faint or small headings with local contrast, only after raid end.
        header=cv.createCLAHE(clipLimit=2.0,tileGridSize=(12,3)).apply(g[:split])
        lines=ocr(api,header,min(2,scale*1.35))+lines
    if raid_result.has_title(lines) and not raid_result.classify(lines):
        # Dark letters on a colored badge nearly disappear in gray.
        # Stretch contrast before OCR. Never infer the outcome from color.
        half=round(.47*h)
        strip=g[round(.48*h):round(.73*h),max(0,w//2-half):w//2+half]
        attempts=0
        for level in (38,65,100):
            mask=cv.threshold(strip,level,255,cv.THRESH_BINARY)[1]
            contours=cv.findContours(mask,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0]
            for contour in sorted(contours,key=cv.contourArea,reverse=True)[:6]:
                x,y,bw,bh=cv.boundingRect(contour)
                if not (.024*h<bh<.095*h and 2<bw/bh<9 and cv.contourArea(contour)>.65*bw*bh):continue
                if attempts>=3:return lines
                attempts+=1
                patch=strip[y:y+bh,x:x+bw]
                white=cv.threshold(patch,0,255,cv.THRESH_BINARY|cv.THRESH_OTSU)[1]
                for left in (0,round(.19*bw)):
                    lines+=ocr(api,255-white[:,left:],min(3,86/bh))
                    if raid_result.classify(lines):return lines
    return lines

def ocr(api,img,scale=1):
    if scale!=1:img=cv.resize(img,None,fx=scale,fy=scale,interpolation=cv.INTER_LINEAR)
    img=cv.convertScaleAbs(img,alpha=1.55,beta=-55)
    img=255-img
    h,w=img.shape
    api.SetImageBytes(img.tobytes(),w,h,1,w)
    api.SetSourceResolution(150)
    return [s.strip() for s in api.GetUTF8Text().splitlines() if s.strip()]
quest_lookup={**lookup,'kinda cowboy hat':'Kinda Cowboy hat','kinda cowboy hats':'Kinda Cowboy hat',
              'cowboy hat':'Kinda Cowboy hat','cowboy hats':'Kinda Cowboy hat','ushanka':'Ushanka','ushanka hats':'Ushanka'}
quest_names=re.compile(r'(?<!\w)('+'|'.join(map(re.escape,sorted(quest_lookup,key=len,reverse=True)))+r')(?!\w)',re.I)

def task_line(api,img):
    if img.size==0:return ''
    light=img.mean()>120
    ink=cv.threshold(img,100 if light else 125,255,cv.THRESH_BINARY_INV if light else cv.THRESH_BINARY)[1]
    points=cv.findNonZero(ink)
    if points is None:return ''
    x,y,w,h=cv.boundingRect(points)
    if w<4 or h<4:return ''
    tile=cv.copyMakeBorder(ink[y:y+h,x:x+w],7,7,10,10,cv.BORDER_CONSTANT,value=0)
    return ' '.join(ocr(api,tile,max(1,min(2.5,42/h))))
def analyze(api,gray,header,collect=None,*,raid=False):
    h,w=gray.shape
    # The 16:9 interface is centered on the 3440-wide display.
    width=min(w,round(h*16/9)); left=(w-width)//2
    area=gray[int(.045*h):int(.88*h),left:left+width]
    cut=round(width*.635)
    scale=max(1,min(1.55,1760/h))
    labels=ocr(api,area[:int(.058*h),cut:],scale)
    right=' '.join(labels).upper()
    if re.search(r'\bSORT\s*TABLE\b|\bSEARCH\b',right) and not re.search(r'\b(LOOT|BODY)\b',right):right+=' STASH'
    if raid or (header in ('Inventar','Menü') and re.search(r'\b(LOOT|STASH|BODY)\b',right)):
        middle=area[:,round(.326*width):cut]
        other=area[:,cut:]
        if not raid and 'STASH' in right and 'SEARCH' in right:other=area[round(h*.028):,round(width*.658):round(width*.989)]
        middle_lines=ocr(api,middle,scale)
        result=parse(middle_lines,'Inventar')
        if not raid and 'STASH' in right:
            result['gear']=raid_menu.worn_slots(gray,lambda tile:ocr(api,tile,max(2,3400/h)))
        if raid:
            result['zone']='Raid · Inventar'
            if re.search(r'\b(LOOT|BODY|SEARCH)\b',right):
                result.update(side='Beute',other=parse(ocr(api,other,scale),'Inventar')['items'])
            return result
        otherlines=ocr(api,other,scale)
        result['other']=parse(otherlines,'Inventar')['items']
        result['side']='Lager' if 'STASH' in right else 'Beute'
        result['zone']='Mitte'
        if any('junkbox' in x.lower().replace(' ','') for x in otherlines):result['side']='Junkbox'
        if collect is not None and result['side'] in ('Lager','Junkbox') and not re.search(r'LOOT|BODY|TRADING',right):
            collect.append((result['side'],other,sync.hits(api,scale,names,lookup)))
        return result
    rows=ocr(api,area,scale)
    mode=kind('\n'.join(rows)) or header
    if collect is not None and mode=='Junkbox' and not re.search(r'\b(LOOT|BODY|TRADING)\b',right):
        # Treat box view as a candidate only. Never sum the stash and box.
        collect.append(('Junkbox',area,sync.hits(api,scale,names,lookup)))
    if mode=='Menü':mode='Aufgaben'
    return parse(rows,mode)
user=ct.WinDLL('user32',use_last_error=True)
kernel=ct.WinDLL('kernel32',use_last_error=True)
kernel.OpenProcess.restype=ct.c_void_p
user.GetForegroundWindow.restype=ct.c_void_p
def game():
    hwnd=user.GetForegroundWindow()
    if not hwnd:return None
    pid=ct.c_ulong()
    user.GetWindowThreadProcessId(ct.c_void_p(hwnd),ct.byref(pid))
    p=kernel.OpenProcess(0x1000,False,pid.value)
    if not p:return None
    try:
        buf=ct.create_unicode_buffer(2048);n=ct.c_ulong(2048)
        if kernel.QueryFullProcessImageNameW(ct.c_void_p(p),0,buf,ct.byref(n)) and Path(buf.value).name.lower()=='escapefromtarkov.exe':return hwnd
    finally:kernel.CloseHandle(ct.c_void_p(p))
def watch(hwnd,q,trail):
    cap=WindowsCapture(window_hwnd=hwnd,cursor_capture=False,minimum_update_interval=350)
    @cap.event
    def on_frame_arrived(frame,capture_control):
        if user.GetForegroundWindow()!=hwnd:return
        if q.full():
            try:q.get_nowait()
            except queue.Empty:pass
        raw=frame.frame_buffer
        h,w=raw.shape[:2]
        corner=raw[:int(.06*h),-int(.14*h):,:3]
        red=cv.inRange(corner,(0,0,107),(112,112,255))
        q.put_nowait((cv.cvtColor(raw,cv.COLOR_BGRA2GRAY),red,trail.frame(raw)))
    @cap.event
    def on_closed():pass
    return cap.start_free_threaded()
def run():
    kernel.CreateMutexW.restype=ct.c_void_p
    lock=kernel.CreateMutexW(None,False,'Local\\XPLCompanionSight1')
    if not lock or ct.get_last_error()==183:return
    kernel.SetPriorityClass(kernel.GetCurrentProcess(),0x4000)
    data=read(OUT,{})
    if data.get('version')!=2:data.pop('inventory',None)
    register=sync.Register(data)
    wheel=relay_scroll.Wheel(data,read(BOOK,{}).get('relayRun','')) if relay_scroll else None
    last=0
    import raid_result
    results=raid_result.Detector()
    deadline=raid_result.Deadline()
    exit_maps=read(WEB/'maps'/'index.json',[])
    exit_at=0
    data['raidExits']=[]
    data.pop('preparation',None)
    phase=RaidState()
    bound=None
    def allowed(armed):
        return (bound and game()==bound and phase.active and phase.key==armed[0]
                and raid_trail.mode(read(BOOK,{}))==armed[1])
    trail=raid_trail.Recorder(BOOK.parent/'raid-trail',cv,allowed)
    data['activityLog']=data.get('activityLog',[])[:12]
    seen_events={}
    def record(kind,label,value):
        if seen_events.get(kind)==value:return
        seen_events[kind]=value
        data['activityLog']=[dict(at=time.time(),text=label)]+data['activityLog'][:11]
    def status(label,force=False):
        nonlocal last
        if not force and time.time()-last<5 and label==data.get('state'):return
        last=time.time()
        data.update(state=label,updated=int(last),version=2,trail=trail.status())
        tmp=OUT.with_suffix('.tmp')
        tmp.write_text(json.dumps(data,ensure_ascii=False),'utf8')
        for _ in range(4):
            try:tmp.replace(OUT);return
            except PermissionError:time.sleep(.05)
    status('Start',True)
    api=engine()
    clock=engine();clock.SetPageSegMode(tess.PSM.SINGLE_LINE)
    clock.SetVariable('tessedit_char_whitelist','0123456789:')
    lastClock=0
    q=queue.Queue(maxsize=2); ctrl=None; bound=None
    quests=task_sync.TaskSync(data)
    walk=task_walk.Walk(data,relay_scroll,read,BOOK)
    saved_roster=read(task_walk.FILE,{}).get('taskRoster',{})
    if saved_roster.get('at'):data.setdefault('walk',{})['at']=saved_roster['at']
    task_api=None
    visible_api=None;visible_at=0;prior_visible=[]
    data['taskReader']=2
    data['passiveTaskReader']=True
    hideout=hideout_sync.Reader(read(WEB/'hideout.json',{}))
    data['hideoutReader']=bool(hideout.catalog.get('stations'))
    data['passiveHideout']=True
    pace=ScanPace()
    raid=False
    completions=task_walk.CompletionFeed(LOGS)
    lastCheck=frames=0
    data['adaptive']=True
    import urllib.request
    local=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    misses=0
    import relay_addon
    while not relay_addon.stopping():
        if time.monotonic()-lastCheck>4:
            lastCheck=time.monotonic()
            try:
                with local.open('http://127.0.0.1:28742/api/health',timeout=1) as r:
                    assert json.load(r)['app']=='xPL Companion'
                misses=0
            except Exception:misses+=1
            if misses>=3:break
        try:
            prefs=read(BOOK,{'sightPaused':True})
            paused=prefs.get('sightPaused',False)
            task_id=quests.configure(prefs,int(time.time()))
            if register.configure(prefs,int(time.time())):
                pace=ScanPace();status('Bereit',True)
            hwnd=None if paused else game()
            if paused:completions.start=time.time()
            elif hwnd and not walk.active and not phase.active:
                events=completions.poll(time.time())
                if events:
                    result=task_walk.close_tasks(read(task_walk.FILE,{}),events,time.time())
                    if result:
                        tmp=task_walk.FILE.with_suffix('.partial')
                        tmp.write_text(json.dumps(result,ensure_ascii=False),'utf8')
                        tmp.replace(task_walk.FILE)
                        data.setdefault('walk',{})['at']=result['taskRoster']['at']
                        for title in events:
                            if title in result['taskRoster']['completed']:
                                record('finished:'+title,'Abgeschlossen · '+title,events[title])
                        data['questFinish']=dict(kind='quest',at=time.time())
                        status('Aktiv · Questabschluss',True)
            prior_walk=data.get('walk')
            walk.check(prefs,hwnd)
            if (walk.active or (wheel and wheel.running)) and not relay_scroll.lab():
                if walk.active:walk.stop('Relay ausgeschaltet oder gesperrt')
                if wheel and wheel.running:wheel.stop('Relay ausgeschaltet oder gesperrt')
            if prior_walk!=data.get('walk'):status('Relay · Aufgaben',True)
            if not hwnd or hwnd!=bound or not ctrl:trail.configure({},None)
            if wheel:
                prior=data.get('wheel')
                wheel.check(prefs,hwnd)
                if not wheel.running and wheel.key:register.data['finished']=wheel.key
                if data.get('wheel')!=prior:status('Relay',True)
            if ctrl and (bound!=hwnd or ctrl.is_finished()):
                old,ctrl=ctrl,None
                if not old.is_finished():old.stop()
                q=queue.Queue(maxsize=2);pace=ScanPace();api.Clear()
            if not hwnd:
                hideout.reset()
                status('Pausiert' if paused else 'Wartet auf Tarkov');time.sleep(.6);continue
            if not ctrl:
                phase.discover=phase.check=0
                if phase.poll(time.monotonic()):trail.configure(prefs,phase.key)
                bound=hwnd;ctrl=watch(hwnd,q,trail);status('Wartet auf Bild')
            try:g,red,photo=q.get(timeout=.8)
            except queue.Empty:status('Wartet auf Bild');continue
            if game()!=bound:continue
            frames+=1;data['frames']=frames
            if time.time()-lastClock>1.5 and cv.countNonZero(red)>125:
                lastClock=time.time()
                x,y,rw,rh=cv.boundingRect(red)
                if 2<rw/max(1,rh)<8:
                    piece=cv.copyMakeBorder(red[y:y+rh,x:x+rw],6,6,8,8,cv.BORDER_CONSTANT,value=0)
                    digits=''.join(ocr(clock,piece,2)).replace(':','')
                    if re.fullmatch(r'0[0-1]\d[0-5]\d',digits):
                        data['timer']={'at':int(time.time()),'seconds':int(digits[1:3])*60+int(digits[-2:])}
                        if raid and int(digits[-2:])<60:deadline.observe(time.monotonic(),data['timer']['seconds'])
            tick=time.monotonic()
            oldkey=phase.key
            if phase.poll(tick)!=raid:
                raid=phase.active
                if raid:
                    deadline=raid_result.Deadline()
                    data.pop('raidResult',None)
                    data.pop('resultCheck',None)
                elif phase.key is None and oldkey is not None:deadline.ended(tick)
                pace=ScanPace()
            if raid!=data.get('inRaid'):seen_events.pop('loot',None);seen_events.pop('inventory',None)
            if raid!=data.get('inRaid') or data.get('exitSession')!=phase.key:
                data.update(raidExits=[],exitSession=phase.key)
                data.pop('preparation',None)
                data.pop('inventory',None)
                exit_at=0
            data['inRaid']=raid
            if raid and tick>=exit_at:
                exit_at=tick+1.6
                h,w=g.shape
                block=g[:round(.51*h),max(0,(w+min(w,round(h*16/9)))//2-round(.60*h)):]
                # Only read the list when the extraction HUD contains its indicator.
                probe=ocr(api,block[:round(.18*h)],min(1.25,1300/h))
                if re.search(r'exfil|extract|ausgang|ausg.ng|extraktion',' '.join(probe),re.I):
                    exits=raid_menu.exit_names(probe+ocr(api,block,min(1.25,1300/h)),exit_maps)
                    if exits and game()==bound and phase.active and exits!=data.get('raidExits'):
                        data['raidExits']=exits
                        status('Aktiv · Ausgänge',True)
            outcome=results.poll(raid,tick,lambda:result_lines(api,g,wide=not raid or results.last is not None))
            if results.title_seen and not results.done:
                data['resultCheck']=dict(at=results.title_seen,kind=results.last or 'unreadable')
            if deadline.due(tick,raid or results.evidence or results.done or phase.key is not None):
                data['timeoutCue']=dict(kind='mia',at=time.time(),estimated=True)
                record('clockEnd','Raidende · Zeit vermutlich abgelaufen',data['timeoutCue']['at'])
                status('Aktiv · Raidende',True)
            if outcome:
                data.pop('resultCheck',None)
                data['raidResult']=dict(kind=outcome,at=time.time())
                record('raidEnd','Raidende · '+raid_result.LABELS[outcome],data['raidResult']['at'])
                status('Aktiv · Raidende',True)
            trail.configure(prefs,phase.key if raid else None)
            if raid and wheel and wheel.running:wheel.stop('Raid erkannt')
            if walk.active:
                try:
                    if raid or register.active or not task_id:walk.stop('Aufgabenlauf unterbrochen')
                    else:
                        if task_api is None:
                            task_api=engine()
                            task_api.SetPageSegMode(tess.PSM.SINGLE_LINE)
                        walk.step(hwnd,g,cv,lambda tile:task_line(task_api,tile))
                except Exception as exc:walk.stop('Abbruch · '+type(exc).__name__)
                while not q.empty():
                    try:q.get_nowait()
                    except queue.Empty:break
                status('Relay · Aufgaben',True)
                continue
            busy=bool(task_id or register.active or (wheel and wheel.running))
            if data['hideoutReader'] and hideout_sync.automatic(prefs,raid,busy) and not task_sync.trader_panel(g):
                result=hideout.observe(g,tick,lambda tile:ocr(api,tile,1.15),cv)
                if result and game()==bound and not phase.poll(time.monotonic()):
                    current=read(BOOK,{})
                    if hideout_sync.automatic(current,False,busy):
                        key,level=result
                        rows=data.setdefault('hideoutLevels',{})
                        old=rows.get(key,{})
                        changed=old.get('level')!=level or not old.get('auto')
                        if changed:
                            rows[key]=dict(level=level,at=int(time.time()*1000),auto=True)
                            record('station:'+key,'Ausbau · '+str(key)+' · Stufe '+str(level),level)
                        status('Aktiv · Hideout',changed)
                        continue
            else:hideout.reset()
            if not (raid or busy or prefs.get('syncRequest')) and tick>=visible_at:
                visible_at=tick+1.25
                h,w=g.shape
                center=w//2
                if g[round(h*19/1440):round(h*49/1440),center+round(h*180/1440):center+round(h*375/1440)].mean()>145:
                    if visible_api is None:
                        visible_api=engine()
                        visible_api.SetPageSegMode(tess.PSM.SINGLE_LINE)
                    old=read(task_walk.FILE,{})
                    rows=task_walk.visible_tasks(g,cv,lambda tile:task_line(visible_api,tile),old.get('taskRoster',{}).get('rows',[]))
                    now=time.time()
                    result=task_walk.merge_visible(old,rows,prior_visible,now)
                    prior_visible=rows
                    if rows and game()==bound and not phase.poll(time.monotonic()):
                        current=read(BOOK,{})
                        if current.get('sightPaused') or current.get('taskRequest')!=prefs.get('taskRequest'):continue
                        if result:
                            tmp=task_walk.FILE.with_suffix('.partial')
                            tmp.write_text(json.dumps(result,ensure_ascii=False),'utf8')
                            tmp.replace(task_walk.FILE)
                            data.setdefault('walk',{})['at']=now
                            closed=result['taskRoster']['completed'].keys()-old.get('taskRoster',{}).get('completed',{}).keys()
                            if closed:
                                data['questFinish']=dict(kind='quest',at=now)
                                for title in closed:record('finished:'+title,'Abgeschlossen · '+title,now)
                            record('overview','Aufgabenübersicht aktualisiert · '+str(len(rows))+' sichtbar',now)
                        data.update(screen='Aufgaben',scan=int(now))
                        status('Aktiv · Aufgaben automatisch',bool(result))
                        continue
                else:prior_visible=[]
            manual=bool(task_id and not raid and not register.active)
            passive=not task_id and task_sync.passive_page(g,prefs,raid,register.active or (wheel and wheel.running))
            if manual or passive:
                if quests.due(g,tick,cv):
                    if task_api is None:
                        task_api=engine()
                        task_api.SetPageSegMode(tess.PSM.SINGLE_LINE)
                    stage,rows=task_sync.read_page(g,lambda tile:task_line(task_api,tile),
                        lambda tile:ocr(api,tile,1.6),quest_names,quest_lookup)
                    fresh=read(BOOK,{})
                    now=int(time.time())
                    if game()!=bound or fresh.get('sightPaused') or fresh.get('syncRequest') or task_sync.request(fresh,now)!=task_id or phase.poll(time.monotonic()):continue
                    if rows:
                        result=task_sync.update_counters(read(task_walk.FILE,{}),rows,time.time())
                        if result:
                            tmp=task_walk.FILE.with_suffix('.partial')
                            tmp.write_text(json.dumps(result,ensure_ascii=False),'utf8')
                            tmp.replace(task_walk.FILE)
                            data.setdefault('walk',{})['at']=result['taskRoster']['at']
                    data['traderCheck']=dict(at=now,count=len(rows),stage=stage,
                        quest=rows[0]['quest'] if rows else '')
                    if rows:
                        record('quest',rows[0]['quest']+' · '+str(len(rows))+' Zähler gelesen',
                               [(r['quest'],r['name'],r['action'],r['have'],r['goal']) for r in rows])
                    quests.accept(stage,rows,now)
                    if manual or rows:
                        data.update(screen='Aufgaben',scan=now)
                        status('Aktiv · Aufgaben-Sync' if manual else 'Aktiv · Aufgaben automatisch',True)
                        continue
                if manual:
                    status('Aktiv · Aufgaben-Sync')
                    continue
            elif task_api is not None:
                task_api.End()
                task_api=None
                quests.stamp=None
                pace=ScanPace()
            if not pace.inspect(api,g,tick,raid,register.active and not raid,wheel and wheel.running):
                if raid:trail.offer(photo,tick,False)
                label=('Raid · Inventar' if pace.header else 'Raid · Sparmodus') if raid else pace.mode or 'Menüsuche'
                status('Aktiv · '+label);continue
            samples=[]
            found=analyze(api,g,pace.header,samples if not raid and (register.active or register.enabled) else None,raid=raid)
            pace.mode=found['mode']
            if game()!=bound or read(BOOK,{'sightPaused':True}).get('sightPaused'):continue
            if phase.poll(time.monotonic())!=raid:continue
            if raid:trail.offer(photo,tick,True)
            now=int(time.time())
            if not register.configure(read(BOOK,{}),now):
                if not (wheel and wheel.running and not wheel.down and (relay_scroll.thumb(g) or 0)>6):
                    for side,img,labels in samples:register.ingest(side,img,labels,now)
            else:pace=ScanPace()
            if not raid and wheel and wheel.running:
                gear=any(side=='Lager' for side,_,_ in samples) and found.get('side')=='Lager'
                if gear:
                    title=' '.join(ocr(api,g[:round(h*.046),:],1)).upper()
                    gear=sum(n in title for n in ('GEAR','HEALTH','SKILLS','OVERALL','CUSTOMIZATION','ACHIEVEMENTS'))>=2
                wheel.step(game(),g,gear,read(BOOK,{}))
                if wheel.running:
                    while not q.empty():
                        try:q.get_nowait()
                        except queue.Empty:break
                    pace.last_full=time.monotonic()
            samples.clear()
            data.update(screen=found['mode'],scan=now)
            if found.get('zone')=='Mitte' and found.get('side')=='Lager' and not raid:
                data['inventory']={'at':now,**found}
                data['updated']=now
                data['state']='Aktiv · Inventar'
                data['preparation']=dict(at=now,checks=raid_menu.prep(data,now))
            if found['items'] or found.get('other'):
                data['inventory']={'at':now,**found}
                for entry in sighting_rows(found,raid):record(*entry)
            if found['tasks']:
                rows=[dict(x,at=now) for x in found['tasks']]
                keys={(x['name'],x['action']) for x in rows}
                data['tasks']=(rows+[x for x in data.get('tasks',[]) if (x['name'],x['action']) not in keys and now-x['at']<86400])[:40]
            status('Aktiv · '+('Raid · Inventar' if raid else found['mode']),True)
        except Exception as exc:
            if wheel and wheel.running:wheel.stop('Lesefehler · angehalten')
            status('Fehler · '+type(exc).__name__,True);time.sleep(2)
    if walk.active:walk.stop('Companion beendet')
    if wheel and wheel.running:wheel.stop('Companion beendet')
    if ctrl and not ctrl.is_finished():ctrl.stop()
    status('Aus',True)
if __name__=='__main__':run()





