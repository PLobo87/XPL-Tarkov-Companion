"""Explicit offline snapshot update. Only downloads public catalogues, never player data."""
from datetime import date
import json
from pathlib import Path
from urllib.request import Request, urlopen

BASE = 'https://json.tarkov.dev/regular/'
TARGET = Path(__file__).resolve().parents[1] / 'dist' / 'hideout.json'

def load(key):
    with urlopen(Request(BASE + key, headers={'User-Agent':'XPL-Companion/1.0'}), timeout=15) as response:
        return json.load(response)['data']

def build(get=load):
    raw, en, de, items, names = map(get, ('hideout','hideout_en','hideout_de','items_en','items_de'))
    stations, goods = [], {}
    if len(raw)<20:
        raise ValueError('Unvollständige Stationsliste')
    for station in raw.values():
        levels = []
        for row in sorted(station['levels'],key=lambda x:x['level']):
            if row['level']!=len(levels)+1:
                raise ValueError('Stufenfolge')
            needs, extra = [], False
            for entry in row['itemRequirements']:
                key = entry['item']
                code = items[key+' ShortName']
                if code in ('WParts','TP-200'):
                    extra = True
                    continue
                qty = entry['count']
                fir = entry['attributes']['foundInRaid']
                if type(qty)!=int or qty<1 or type(fir)!=bool:
                    raise ValueError('Ungültige Menge oder Fundstatus')
                goods[key] = dict(code=code,en=items[key+' Name'],de=names[key+' Name'])
                needs.append([key,qty,fir])
            levels.append(dict(needs=needs,extra=extra))
        stations.append(dict(key=station['normalizedName'],de=de[station['name']],en=en[station['name']],levels=levels))
    return dict(source=BASE+'hideout',checked=date.today().isoformat(),mode='PvP',goods=goods,stations=sorted(stations,key=lambda s:s['de']))

if __name__=='__main__':
    result=build()
    tmp=TARGET.with_suffix('.tmp')
    tmp.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    tmp.replace(TARGET)
    print(len(result['stations']),'Stationen,',len(result['goods']),'Materialarten')
