"""Local F9 view models. Never infer absence from an incomplete frame."""
import re

def buttons(raid):
    return [('Karte','map'),('Aufgaben','tasks'),*([('Gesucht','supplies')] if raid else [('Lager','lager'),('Check','check')])]

def stock(data,prefs):
    sync=data.get('stockSync') or {}
    areas=(sync.get('manual') or {}).get('areas') or {}
    entries={side+'|'+name:(a.get('at',0),n) for side,a in areas.items() for name,n in a.get('items',{}).items()}
    for group in (sync.get('latest') or {},prefs.get('syncStock') or {}):
        for key,row in group.items():
            side=key.partition('|')[0]
            if '|' in key and row.get('at',0)>=max(entries.get(key,(0,))[0],areas.get(side,{}).get('at',0)):
                entries[key]=(row.get('at',0),row.get('qty',0))
    return [('item',key.partition('|')[2],str(n),key.partition('|')[0]) for key,(_,n) in sorted(entries.items()) if n]

def exit_names(lines,maps):
    norm=lambda x:re.sub('[^a-z0-9]','',x.lower())
    if not any(re.search(r'exfil|extract|ausgang|ausgänge|ausgange|extraktion',l,re.I) for l in lines):return []
    names={p['name'] for m in maps for p in m['markers'] if p['type']=='exit'}
    found=[]
    for line in lines:
        line=re.sub(r'^.*?(?:exfil|extract(?:ion)?(?: point)?|ausgang|extraktion)\s*#?\s*\d*[:. -]*','',line,flags=re.I)
        text=norm(line)
        for name in sorted(names,key=len,reverse=True):
            base=norm(name.split(' (')[0])
            if text.startswith(base) and text[len(base):].strip('0123456789') in ('','coop','flare','zb1012'):
                if name not in found:found.append(name)
                break
    return found

def prep(data,now):
    import flight
    med=flight.medcheck(data,now)
    if med is None:return {}
    return {**med,**{k:data['inventory'].get('gear',{}).get(k) for k in GEAR}}

import json
from pathlib import Path
GEAR=json.loads((Path(__file__).parent/'dist'/'gear-labels.json').read_text('utf8'))
def gear_read(lines):
    text=' '.join(lines)
    return {k:name for k,options in GEAR.items() if (name:=match_slot(k,text))}

def match_slot(category,text):
    clean=lambda t:re.sub('[^a-z0-9]','',t.lower())
    words=clean(text)
    return next((name for name in GEAR[category] if clean(name)==words),None)

def worn_slots(gray,read):
    h,w=gray.shape
    width=min(w,round(h*16/9))
    left=(w-width)//2
    checks={}
    for category,x,y in [('Helm',332,222),('Gehörschutz',87,222),('Trageweste',875,222),('Rucksack',875,863)]:
        tile=gray[round(y*h/1440):round((y+23)*h/1440),left+round((x+1)*width/2560):left+round((x+171)*width/2560)]
        name=match_slot(category,' '.join(read(tile)))
        if name:checks[category]=name
    return checks
