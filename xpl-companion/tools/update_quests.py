"""Build the offline quest index from public data. Never sends the local roster."""
from pathlib import Path
import json
from update_hideout import load

from concurrent.futures import ThreadPoolExecutor

def build():
    keys=['tasks','tasks_en','tasks_de','../pve/tasks','../pve/tasks_en','../pve/tasks_de','traders_en','maps_en']
    with ThreadPoolExecutor(5) as pool:
        regular,en,de,pve,pen,pde,traders,maps=pool.map(load,keys)
    result={}
    prefix='https://escapefromtarkov.fandom.com/wiki/'
    for mode,data,names,localized in [('PvP',regular,en,de),('PvE',pve,pen,pde)]:
      if len(data['tasks'])<400:raise ValueError('Unvollständige Quelle '+mode)
      for uid,task in data['tasks'].items():
        link=task.get('wikiLink') or ''
        name=names[task['name']].strip()
        if not name or not link.startswith(prefix):raise ValueError(uid)
        slug=link[len(prefix):]
        if not slug or any(c in slug for c in '<>"\\'):raise ValueError(uid)
        if slug.startswith('New_Beginning_(Prestige_'):name=slug.replace('_',' ')
        types={obj.get('type') for obj in task['objectives'] if not obj.get('optional')}
        kind=next((icon for key,icon in [('mark','mark'),('plantItem','place'),('shoot','target'),('findItem','hand'),('findQuestItem','hand'),('visit','visit'),('extract','exit'),('giveItem','hand'),('skill','skill')] if key in types),'task')
        row=result.setdefault(name,[slug,kind,[],[],[],[],[]])
        if row[0]!=slug:raise ValueError('Mehrdeutiger Artikel '+name)
        for i,value in enumerate([mode,localized.get(task['name']),traders.get(str(task.get('trader'))+' Nickname'),maps.get(str(task.get('map'))+' Name'),uid],2):
            if value and value not in row[i]:row[i].append(value)
    for chapter in ['Tour','Boreas','Falling Skies','Accidental Witness','Batya','Blue Fire','The Labyrinth','The Ticket','The Unheard','They Are Already Here']:
        result[chapter]=[chapter.replace(' ','_'),'story',['Story'],[],[],[],[]]
    if len(result)<500:raise ValueError('Unvollständiger Katalog')
    target=Path(__file__).resolve().parents[1]/'dist'/'quest-index.js'
    target.write_text('// Public quest metadata from json.tarkov.dev (regular and pve, en/de). Story chapters from EFT Wiki.\nconst questIndex='+json.dumps(result,ensure_ascii=True,sort_keys=True,indent=1)+';\n','utf8')
    print(len(result),'entries',len(set(v[0] for v in result.values())),'articles',len(set(i for v in result.values() for i in v[6])),'IDs')

if __name__=='__main__':build()
