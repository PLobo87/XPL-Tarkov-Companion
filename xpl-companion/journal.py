"""Minimal per-raid time series. No raw logs, screenshots, player identifiers or global input."""
from datetime import datetime,timedelta
import json,re,sys,hashlib
from pathlib import Path
import sources as s
ROOT=s.DATA/'raids'
ROOT.mkdir(exist_ok=True)
EVENTS={'search':'Suche abgeschlossen','session':'Sitzung bereit','location':'Karte geladen','pool':'Objekte vorbereitet','seconds':'Spiel gestartet'}
def raid_id(date):
    return datetime.fromisoformat(date).strftime('%Y-%m-%d_%H-%M-%S-%f')[:-3]
def safe_file(key):
    if not re.fullmatch(r'\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d-\d{3}',key):raise ValueError('ID')
    return ROOT/(key+'.json')
def timeline(r):
    t=datetime.fromisoformat(r['date'])
    lines=[]
    def add(label,seconds):
        lines.append(dict(at=(t+timedelta(seconds=seconds)).isoformat(timespec='milliseconds'),offset=seconds,label=label,source='Spielprotokoll'))
    add('Suche gestartet',0)
    for field,label in EVENTS.items():
        if r.get(field)!=None:add(label,r[field])
    if r.get('elapsed')!=None:add(r['status'],r['elapsed'])
    return sorted(lines,key=lambda v:v['offset'])
def sync(records):
    for r in records:
        key=raid_id(r['date'])
        f=safe_file(key)
        with s.LOCK:
            prev=s.read(f,{})
            entry=dict(version=1,id=key,timezone='Europe/Berlin',session=r,timeline=timeline(r),notes=prev.get('notes',[]))
            if entry!=prev:s.save(f,entry)
def list_entries():
    return [obj for f in sorted(ROOT.glob('*.json'),reverse=True) if (obj:=s.read(f,{})).get('id')]
def mark(key,label,place='',source='Manuell'):
    f=safe_file(key)
    with s.LOCK:
        entry=s.read(f,{})
        if not entry:raise ValueError('Runde nicht gefunden')
        session=entry['session']
        start=datetime.fromisoformat(session['date'])
        t=datetime.now()
        label=label.strip()[:280]
        if not label and not place:raise ValueError('Notiz fehlt')
        item=dict(at=t.isoformat(timespec='seconds'),label=label or place,source=source)
        if place:
            maps=s.read(s.ROOT/'dist/maps/index.json',[])
            m=next(m for m in maps if m['name'].lower()==session['map'].lower())
            p=next(p for p in m['markers'] if p['name'].casefold()==place.strip().casefold())
            item['place']=dict(name=p['name'],x=round(p['x']/m['width'],6),y=round(p['y']/m['height'],6))
        # A note on an old round has an entry time, not a reconstructed game time.
        if session.get('seconds') and 0<=(t-start).total_seconds()-session['seconds']<3600 and key==max(p.stem for p in ROOT.glob('*.json')):
            item['offset']=round((t-start).total_seconds(),1)
        entry['notes'].append(item)
        s.save(f,entry)
        return entry
if __name__=='__main__':
    records=s.raids()
    sync(records)
    if not records:raise SystemExit('Keine Runde vorhanden')
    k=raid_id(records[0]['date'])
    if sys.argv[1:]:
        import argparse
        parser=argparse.ArgumentParser()
        parser.add_argument('--place',default='')
        parser.add_argument('--note',default='')
        parser.add_argument('--raid',default=k)
        a=parser.parse_args()
        mark(a.raid,a.note,a.place,'Im Gespräch bestätigt')
    print(k)
