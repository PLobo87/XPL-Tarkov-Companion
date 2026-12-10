"""Refresh public non-equipment thumbnails for local sighting labels."""
import base64,json,re,sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request,urlopen
from update_hideout import load
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
def extras(catalog):
    names={'5696686a4bdc2da3298b456a':'USD','59f32bb586f774757e1e8442':'Dogtag BEAR',
           '59f32c3b86f77472a31742f0':'Dogtag USEC','573476d324597737da2adc13':'Malboro',
           '573476f124597737e04bf328':'Wilston','5734770f24597738025ee254':'Strike'}
    goods=json.loads((ROOT/'dist'/'hideout.json').read_text('utf8'))['goods']
    for uid,g in goods.items():
        if set(catalog.get(uid,{}).get('types',[])).intersection({'barter','meds','provisions','injectors','money'}):
            names.setdefault(uid,g['de'])
    return {name:catalog[uid]['iconLink'] for uid,name in names.items() if uid in catalog and
            re.fullmatch(r'https://assets\.tarkov\.dev/[a-f0-9]{24}-icon\.webp',catalog[uid].get('iconLink') or '')}

def build():
    import sight
    catalog=load('items')['items']
    en=load('items_en')
    aliases={**sight.quest_lookup}
    candidates={}
    for uid,item in catalog.items():
        if not set(item['types']).intersection({'barter','meds','provisions','backpack','wearable','injectors'}):continue
        url=item.get('iconLink','')
        if not re.fullmatch(r'https://assets\.tarkov\.dev/[a-f0-9]{24}-icon\.webp',url):continue
        for field in (' Name',' ShortName'):
            label=en.get(uid+field,'').lower()
            if label in aliases:candidates.setdefault(aliases[label],set()).add(url)
    targets={k:next(iter(v)) for k,v in candidates.items() if len(v)==1}
    targets.update(extras(catalog))
    def read(url):
        for _ in range(2):
            try:
                with urlopen(Request(url,headers={'User-Agent':'XPL-Companion/1.0'}),timeout=6) as r:
                    b=r.read(80000)
                    if b[:4]==b'RIFF' and b[8:12]==b'WEBP' and len(b)<80000:
                        return 'data:image/webp;base64,'+base64.b64encode(b).decode()
            except OSError:pass
    with ThreadPoolExecutor(6) as pool:
        images=dict(zip(targets,pool.map(read,targets.values())))
    images={k:v for k,v in images.items() if v}
    print(len(images),len(targets),[k for k in ('AI-2','Croutons','Water','Salewa','Kinda Cowboy hat') if k in images])
    if len(images)<60 or not all(k in images for k in ('AI-2','Croutons','Water')):raise ValueError('Icon set incomplete')
    (ROOT/'dist'/'sighting-icons.js').write_text('// Public item icons from tarkov.dev / BSG. Local display only.\nwindow.sightingIcons='+json.dumps(images,sort_keys=True)+';\n','utf8')
if __name__=='__main__':build()
