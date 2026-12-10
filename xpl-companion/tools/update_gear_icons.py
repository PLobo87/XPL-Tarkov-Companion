"""Build a local catalogue of unambiguous wearable labels and public thumbnails."""
import base64,json,re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request,urlopen
from update_hideout import load

root=Path(__file__).resolve().parents[1]/'dist'
categories={'helmet':'Helm','headphones':'Gehörschutz','rig':'Trageweste','backpack':'Rucksack'}
def fetch(url):
    try:
        with urlopen(Request(url,headers={'User-Agent':'XPL-Companion/1.0'}),timeout=7) as r:b=r.read(80000)
        if b[:4]==b'RIFF' and b[8:12]==b'WEBP' and len(b)<80000:
            return 'data:image/webp;base64,'+base64.b64encode(b).decode()
    except OSError:pass

def build():
    with ThreadPoolExecutor(6) as pool:
        catalog,en=pool.map(load,['items','items_en'])
        labels={k:[] for k in categories.values()}
        links={}
        for uid,item in catalog['items'].items():
            group=next((v for k,v in categories.items() if k in item['types']),None)
            name=en.get(uid+' ShortName','').strip()
            if not group or len(name)<3 or name.lower() in ('helmet','headphones','backpack','rig','tactical rig','cap','bag','day','gear','headwear'):continue
            labels[group].append(name)
            url=item.get('iconLink') or ''
            if re.fullmatch(r'https://assets[.]tarkov[.]dev/[a-f0-9]{24}-icon[.]webp',url):links.setdefault(name,set()).add(url)
        urls={k:next(iter(v)) for k,v in links.items() if len(v)==1}
        icons={k:v for k,v in zip(urls,pool.map(fetch,urls.values())) if v}
    if not labels['Helm'] or not icons:raise ValueError('Keine Bilder')
    (root/'gear-labels.json').write_text(json.dumps({k:sorted(set(v),key=lambda x:(-len(x),x)) for k,v in labels.items()},ensure_ascii=False),'utf8')
    (root/'gear-icons.js').write_text('// Public wearable icons from tarkov.dev / BSG. Local display only.\nwindow.gearIcons='+json.dumps(icons,sort_keys=True)+';\n','utf8')
    print(len(icons),len(urls),len(set(labels['Helm'])))
if __name__=='__main__':build()
