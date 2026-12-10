"""Pure display decisions shared by the desktop widget and its offline tests."""
import math

def session_brief(brief,record,session):
    # The profile journal is authoritative while the web view catches up.
    event=record.get('date','')
    if not session or not event or event.replace('T','_').replace(':','-').replace('.','-')!=session:return brief
    zone=record.get('map')
    if not zone or zone=='Unbekannt' or record.get('status') not in ('Suche / Laden','Gestartet'):return brief
    if brief.get('map')!=zone:brief=dict(brief,quests=[])
    return dict(brief,map=zone,event=event)

def game_anchor(rect,opened):
    left,top,right,bottom=rect
    return anchor(right-93,top+88,rect,opened)

def signal(prefs,data,now):
    if prefs.get('sightPaused'):return 'PAUSE'
    age=now-data.get('updated',0)
    state=str(data.get('state',''))
    if not 0<=age<15 or state in ('Aus','Pausiert','') or state.startswith('Fehler'):return 'OFFLINE'
    if state.startswith('Aktiv') or any((data.get(k) or {}).get('running') for k in ('walk','wheel')):return 'SCAN'
    return 'BEREIT'

def scan_detail(signal,data):
    if signal=='SCAN':
        what=str(data.get('state','')).partition(' · ')[2][:36]
        return 'Scan aktiv'+(' · '+what if what else '')
    if signal=='BEREIT':
        return 'Wartet auf Bild' if data.get('state')=='Wartet auf Bild' else 'Wartet auf Tarkov'
    return 'Scan aus' if signal=='PAUSE' else 'Dienst offline'

def notify(row,last,now,elapsed,scanning,raid):
    at=row.get('at',0)
    return (scanning and last is not None and at>last and 0<=now-at<3 and elapsed>=10
            and (not raid or row.get('text','').startswith('Beute · ')))

def motion(lift,flying,phase,frames):
    lift=max(0.,min(1.,lift+(.11 if flying else -.14)))
    phase=(phase+1)%frames if lift>0 else 0
    a=math.tau*phase/frames
    k=lift*lift*(3-2*lift)
    return lift,phase,165+round(k*math.sin(a)),round(159+k*(-13+1.5*math.sin(2*a))),round(37-14*k)

def anchor(x,y,rect,opened):
    left,top,right,bottom=rect
    dx,dy=167,148  # Reserve room for the radial menu even when collapsed.
    return max(left+dx,min(right-dx,x)),max(top+dy,min(bottom-dy,y))

def context(signal,data):
    if signal in ('OFFLINE','PAUSE'):return 'UNBEKANNT'
    if signal=='BEREIT':return 'WARTEN'
    if data.get('inRaid') is True:return 'IM RAID'
    return 'MENÜ' if data.get('inRaid') is False else 'UNBEKANNT'

def reveal(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)

def capacity(rows,height):
    return max(1,min(max(16,len(rows)),(height-334)//29))

def checklist(brief,preview=False):
    import textwrap
    if not brief:return [('note','Warte auf aktuelle Daten …','','')]
    rows=[]
    for key,title in [('items','Quest-Items'),('hideout','Hideout-Ausbau'),('quests','Aufgaben')]:
        values=brief.get(key,[])
        if key=='quests' and brief.get('map'):
            title+=' · '+brief['map']+'  ('+str(len(values))+')'
            if brief['map']=='Customs':
                values=sorted(values,key=lambda s:0 if s.startswith('Background Check') else 1 if s.startswith('Bad Rep Evidence') else 2)
        rows.append(('heading',title,'',key))
        if key=='quests' and values and not preview:
            rows.append(('columns','','',''))
            for value in values:
                title=value.split(' — ')[0].split(' · ')[0]
                rows.append(('quest',title,value,''))
            continue
        if preview:values=values[:2]
        for value in values or ['Keine offenen Angaben']:
            if key=='quests' and brief.get('map')=='Customs':
                if value.startswith('Background Check'):value='Background Check · Taschenuhr'
                elif value.startswith('Bad Rep Evidence'):value='Bad Rep Evidence · Dokument 0031'
            qty,sep,name=value.partition(' × ')
            if key!='quests' and sep and qty.isdigit():
                name,_,flag=name.partition(' · ')
                rows.append(('item',name,qty,flag))
            else:
                parts=textwrap.wrap(value,36)
                if preview and len(parts)>1:parts=[parts[0]+'…']
                rows.extend(('note',part,'','') for part in parts)
    return rows

def symbols(name):
    if name=='PMC-Dogtag':return ['Dogtag BEAR','Dogtag USEC']
    if name=='Malboro, Wilston oder Strike':return ['Malboro','Wilston','Strike']
    return [name]

# Game inventory labels only. A partial OCR view can confirm a sighting, never absence.
MED_GROUPS={
    'Schmerzmittel':('Analgin','Painkillers','Painkiller','Ibuprofen','Vaseline','Golden Star','GoldenStar','Morphine','Propital','Augmentin','Adrenaline'),
    'Medkit':('AI-2','AFAK','IFAK','Salewa','Grizzly','Car medkit','Car'),
    'Verband':('Bandage','Army bandage','Aseptic bandage'),
    'Blutstiller':('Esmarch','CALOK-B','CAT','Tourniquet'),
}
def medcheck(data,now):
    inv=data.get('inventory') or {}
    if (data.get('inRaid') is not False or inv.get('zone')!='Mitte' or inv.get('side')!='Lager'
        or not 0<=now-inv.get('at',0)<90 or not 0<=now-data.get('updated',0)<15
        or not (data.get('state','').startswith('Aktiv') or data.get('state')=='Wartet auf Tarkov')):return None
    own={name.casefold() for name,qty in (inv.get('items') or {}).items() if qty}
    if not own and not inv.get('gear'):return None
    return {group:next((item for item in names if item.casefold() in own),None)
            for group,names in MED_GROUPS.items()}

def launch_pose(t):
    # Rise, two gentle banks, then a single loop returning to the hover point.
    if not 0<=t<1.65:return 0,0,0,False
    a=reveal(min(1,t/.30))
    b=reveal((t-.86)/.79)
    tilt=13*math.sin(4*math.pi*t/.86) if t<.86 else 360*b
    return round(17*math.sin(math.tau*b)),round(-11*a*(1-b)-14*(1-math.cos(math.tau*b))),round(tilt),.58<t<.87

def result_pose(kind,t):
    """Offset, angle and lens for a two-second result animation."""
    end=1-reveal((t-1.6)/.4)
    if kind=='quest':
        # Keep the entire loop on the inside of the right screen edge.
        u=max(0,min(1,t/2))
        p=math.tau*(u-math.sin(math.tau*u)/math.tau*.62)
        return round(34*(math.cos(p)-1)),round(-22*math.sin(p)),0,'#ffce62'
        color='#ffce62'
    elif kind=='survived':
        p=reveal(t/1.35)
        x,y,a=32*math.sin(math.tau*p),-29*(1-math.cos(math.tau*p)),360*p
        color='#74ffa2'
    elif kind=='death':
        p=min(1,t/1.12)
        x=15*math.sin(3*math.pi*p)
        y=-35*math.sin(math.pi*p)+24*p*p-9*abs(math.sin(12*max(0,t-1.12)))*max(0,1-(t-1.12)*2)
        a=(33*math.sin(4*math.pi*p)+63*p**3)*end
        color='#ff7868'
    else:
        # Continuous bank and descent, with a soft return to the hover point.
        p=reveal(t/1.45)
        settle=1-reveal((t-1.42)/.58)
        color='#%02x%02x%02x'%tuple(round(v*(1-.8*p)) for v in (255,195,95))
        return 0,20*p*settle,12*math.sin(math.pi*reveal(t/1.85)) if t<1.85 else 0,color
    return round(x*end),round(y*end),round(a),color
