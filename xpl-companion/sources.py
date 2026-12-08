"""Read-only adapters. Persist only the local player's summary, never raw game logs."""
from pathlib import Path
import json, re, threading, os, urllib.request
from datetime import datetime


ROOT = Path(__file__).resolve().parent
DATA=ROOT/'data'
DATA.mkdir(exist_ok=True)
LOGS=Path('C:/Battlestate Games/Escape from Tarkov/Logs')
LOCK=threading.RLock()
def read(path,default):
    try: return json.loads(path.read_text(encoding='utf-8-sig'))
    except (ValueError,OSError): return default
def save(path,obj):
    with LOCK:
        temp=path.with_suffix('.writing')
        temp.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
        os.replace(temp,path)
def stamp(t):return datetime.fromtimestamp(t).isoformat(timespec='seconds')
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k):return None
def raids():
    records=[];roles={}
    role_hints=read(DATA/'role-hints.json',{})
    for ap in sorted(LOGS.glob('log_*/*application_*.log'),key=lambda f:f.stat().st_mtime)[-80:]:
        rec=None
        try:
            with ap.open(encoding='utf8',errors='replace') as fh:
                for line in fh:
                    if '|application|' not in line:continue
                    msg=line.split('|application|',1)[1].strip()
                    if msg.startswith('Matching with group id:'):
                        rec=dict(date=line[:23].replace(' ','T'),status='Kein Start',map='Unbekannt',role='–')
                        records.append(rec)
                    if not rec:continue
                    if 'matching cancelled' in msg.lower():
                        rec.update(status='Abgebrochen',elapsed=round((datetime.fromisoformat(line[:23])-datetime.fromisoformat(rec['date'])).total_seconds()))
                        rec=None;continue
                    loc=re.search(r'path:maps/(\w+?)_preset',msg)
                    if loc:rec['map']=loc[1]
                    item=re.search(r'Profileid:\s*(\w+),.*?Location: ([\w-]+)',msg,re.I)
                    if item:
                        rec['map']=item[2];rec['_pid']=item[1]
                        # Optional local role hints are never distributed.
                        ref=role_hints.get(rec['date'][:19])
                        if ref not in ('PMC','Scav'):ref=None
                        if ref:roles[item[1]]=ref
                    p=re.match(r'(MatchingCompleted|GamePrepared|LocationLoaded|GamePooled|GameStarted):.*?\breal:([\d.]+)',msg)
                    if p:
                        key={'MatchingCompleted':'search','GamePrepared':'session','LocationLoaded':'location','GamePooled':'pool','GameStarted':'seconds'}[p[1]]
                        rec[key]=round(float(p[2]),2)
                        if key=='seconds':rec.update(status='Gestartet');rec=None
            unresolved=[r for r in records if r.get('status')=='Kein Start' and not r.get('elapsed')]
            if unresolved:
                for nf in ap.parent.glob('*network-connection_*.log'):
                    with nf.open(encoding='utf8',errors='replace') as fh:
                        for line in fh:
                            if 'Send disconnect' not in line or 'reason: 2)' not in line:continue
                            at=datetime.fromisoformat(line[:23])
                            r=next((x for x in reversed(records) if datetime.fromisoformat(x['date'])<at),None)
                            if r and r['status']=='Kein Start':
                                r.update(status='Verbindung verloren',elapsed=round((at-datetime.fromisoformat(r['date'])).total_seconds()))
        except (ValueError,OSError):continue
    for r in records:
        r['role']=roles.get(r.pop('_pid',None),'–')
        r['map']={'bigmap':'Customs','rezervbase':'Reserve','tarkovstreets':'Streets','sandbox':'Ground Zero','factory4_day':'Factory','factory4_night':'Factory'}.get(r['map'].lower(),r['map'].capitalize())
        if all(k in r for k in ('pool','location','session')):
            r['objects']=round(max(0,r['pool']-max(r['location'],r['session'])),2)
        if r['status']=='Kein Start' and r is records[-1] and (datetime.now()-datetime.fromisoformat(r['date'])).total_seconds()<2700:r['status']='Suche / Laden'
    return records[::-1]
