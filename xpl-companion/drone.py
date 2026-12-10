"""Independent Windows companion widget. No game hooks or game input."""
import ctypes as c, ctypes.wintypes as w, math, time, threading, queue, os
from pathlib import Path
import shutil,sys,re
for env,lib in [('TCL_LIBRARY','tcl8.6'),('TK_LIBRARY','tk8.6')]:
    path=Path(__file__).resolve().parent/'vendor'/lib
    if not path.exists():shutil.copytree(Path(sys.base_prefix)/'tcl'/lib,path)
    os.environ[env]=str(path)
import tkinter as tk
from PIL import Image,ImageTk,ImageDraw
import profiles as pf, sources as s
import app
from datetime import datetime
import flight,raid_menu
u=c.windll.user32
u.SetProcessDPIAware()
u.GetForegroundWindow.restype=w.HWND
u.GetParent.restype=w.HWND
def soften(im):
    # Keep partial coverage at the silhouette, discard faint resize halos.
    im.putalpha(im.getchannel('A').point(lambda p:max(0,min(255,(p-36)*1.45))))
    return im

def game_rect():
    h=u.GetForegroundWindow()
    if not h:return None
    title=c.create_unicode_buffer(256)
    u.GetWindowTextW(w.HWND(h),title,256)
    if title.value.strip().casefold()!='escapefromtarkov':return None
    rc=w.RECT()
    if u.GetWindowRect(w.HWND(h),c.byref(rc)) and rc.right-rc.left>=330 and rc.bottom-rc.top>=292:
        return rc.left,rc.top,rc.right,rc.bottom
events=queue.Queue()
def hotkeys():
    last=None
    msg=w.MSG()
    while True:
        key=pf.config().get('key','F9')
        if last!=key:
            if last:u.UnregisterHotKey(None,55)
            ok=u.RegisterHotKey(None,55,0x4000,111+int(key[1:]))
            last=key
            s.save(pf.BASE/'drone-status.json',dict(ok=bool(ok),key=key,pid=os.getpid()))
        while u.PeekMessageW(c.byref(msg),None,0x312,0x312,1):
            start=time.monotonic()
            vk=111+int(key[1:])
            while u.GetAsyncKeyState(vk)&0x8000 and time.monotonic()-start<.48:
                time.sleep(.015)
            events.put(time.monotonic()-start>=.48)
        time.sleep(.035)
def show_app(dest):
    s.save(app.UI,dict(id=str(time.time_ns()),to=dest))
    found=[]
    @c.WINFUNCTYPE(w.BOOL,w.HWND,w.LPARAM)
    def visit(h,_):
        buf=c.create_unicode_buffer(256)
        u.GetWindowTextW(h,buf,256)
        if buf.value.startswith('XPL Tarkov Companion · ') and u.IsWindowVisible(h):found.append(h)
        return True
    u.EnumWindows(visit,0)
    if found:
        h=found[0]
        if u.IsIconic(h):u.ShowWindow(h,9)
        u.SetForegroundWindow(h)
    else:app.browser()
class Orb:
    def icon(self,name):
        import base64,io,json
        if not hasattr(self,'icon_cache'):
            self.icon_cache={}
            try:
                raw=(pf.WEB/'sighting-icons.js').read_text('utf8')
                self.icons=json.loads(raw.split('window.sightingIcons=',1)[1].strip().rstrip(';'))
            except (OSError,ValueError,IndexError):self.icons={}
            try:
                raw=(pf.WEB/'gear-icons.js').read_text('utf8')
                self.icons.update(json.loads(raw.split('window.gearIcons=',1)[1].strip().rstrip(';')))
            except (OSError,ValueError,IndexError):pass
            self.icons.update({'@'+k:v for k,v in s.read(pf.WEB/'trader-icons.json',{}).items()})
        if name not in self.icon_cache:
            self.icon_cache[name]=None
            src=self.icons.get(name,'')
            if src.startswith('data:image/webp;base64,'):
                try:
                    with Image.open(io.BytesIO(base64.b64decode(src.split(',',1)[1]))) as img:
                        img.thumbnail((25,25),Image.Resampling.LANCZOS)
                        self.icon_cache[name]=ImageTk.PhotoImage(img.convert('RGBA'))
                except (OSError,ValueError):pass
        return self.icon_cache[name]

    def table_row(self,v,y,title,raw,header=False):
        import re
        start=18-self.wide
        v.create_rectangle(start-4,y-13,310,y+13,fill='#393a32' if header else '#222520',outline='#35372e')
        if not self.wide:
            v.create_text(start,y,text='Aufgabe' if header else title[:36],anchor='w',fill='#e8e5d9',font=self.rowfont)
            return
        cols=(0,123,195,247,466,548,626)
        colors=['#dad9cc']*7
        if header:values=['Händler','Typ','Klasse','Aufgabe','Ort','Status','Fortschritt']
        else:
            meta=self.catalog.get(title) or ['', 'task',[],[],[],[],[]]
            row=self.records.get(title,{})
            trader=row.get('trader') or (meta[4][0] if len(meta[4])==1 else '—')
            typ={'hand':'Abgabe','visit':'Erkunden','mark':'Markieren','place':'Ablegen','target':'Ziel','exit':'Ausgang','skill':'Fähigkeit','story':'Story','daily':'Zeit'}.get(meta[1],'—')
            pct=re.search(r' · (\d{1,3}) %',raw.split(' — ')[0])
            prog=int(pct[1]) if pct else row.get('progress')
            status='Abgeben' if row.get('status') in ('readytoturnin','availableforfinish') else 'Aktiv'
            values=[trader,typ,str(row.get('class') or '—'),title,self.brief.get('map','—'),status,'']
            colors[5]='#f0b251'
            portrait=self.icon('@'+trader.lower())
            if portrait:v.create_image(start+12,y,image=portrait)
            x=start+cols[-1]
            v.create_rectangle(x,y+5,x+77,y+9,fill='#10120f',outline='#555849')
            if isinstance(prog,int) and 0<=prog<=100:
                if prog:v.create_rectangle(x,y+5,x+round(.77*prog),y+9,fill='#b9bca1',outline='')
                v.create_text(x,y-5,text=str(prog)+' %',anchor='w',fill='#e9e7da',font=('Segoe UI',-11))
            else:v.create_text(x,y-5,text='—',anchor='w',fill='#a8aba0')
        for i,val in enumerate(values):
            x=start+cols[i]+(28 if not header and not i else 0)
            end=start+cols[i+1]-5 if i<6 else 308
            if i:v.create_line(start+cols[i]-4,y-12,start+cols[i]-4,y+12,fill='#151711')
            while len(val)>1 and self.rowfont.measure(val)>end-x:val=val[:-2]+'…'
            v.create_text(x,y,text=val,anchor='w',fill=colors[i],font=self.rowfont)

    def checklist(self,v):
        import tkinter.font as tkfont
        if not hasattr(self,'rowfont'):
            self.rowfont=tkfont.Font(family='Segoe UI',size=-13)
        lines=self.lines()
        size=self.capacity
        self.offset=min(self.offset,max(0,len(lines)-size))
        v.create_rectangle(6-self.wide,284,324,322+29*size+9,fill='#0e1b21',outline='#397f79')
        title={'tasks':'Aufgaben','supplies':'Gesucht','check':'Ausrüstungscheck','lager':'Lager','map':self.brief.get('map') or 'Karte'}.get(self.panel,'Noch gesucht')
        if self.preview:title=str(self.brief.get('map') or 'Karte')+' · '+str(len(self.brief.get('quests',[])))+' Aufgaben'
        v.create_text(19-self.wide,304,anchor='w',text=title,fill='#f3f5ef',font=('Segoe UI',-16,'bold'))
        if not self.preview:
            label=self.scan_detail
            if self.wide and self.scan_state=='SCAN':label=self.context+'   /   '+label
            if not self.wide and self.scan_state=='SCAN':label=self.context+' · Scan aktiv'
            color='#e9bc6a' if self.context=='IM RAID' or self.scan_state in ('PAUSE','OFFLINE') else '#7edbc9'
            named='Bruno · '+label
            def width(text,size):
                return int(v.tk.call('font','measure',('Segoe UI',size,'bold'),text))
            if width(named,-13 if self.wide else -11)+width(title,-16)<274+self.wide:
                label=named
            v.create_text(304,304,anchor='e',text=label,fill=color,font=('Segoe UI',-13 if self.wide else -11,'bold'),tags='scanDetail')
        if self.panel=='map':
            m=self.mapset.get(self.brief.get('map'))
            if m:
                iw,ih=286+self.wide,29*size-28
                key=(m['id'],iw,ih)
                if getattr(self,'map_key',None)!=key:
                    with Image.open(pf.WEB/'maps'/(Path(m['src']).stem+'.overlay.png')) as im:
                        im.thumbnail((iw,ih),Image.Resampling.LANCZOS)
                        self.map_photo=ImageTk.PhotoImage(im)
                    self.map_key=key
                cx=165-self.wide/2
                cy=324+ih/2
                v.create_image(cx,cy,image=self.map_photo)
                for marker in m['markers']:
                    if marker['type']!='exit' or marker['name'] not in self.exits:continue
                    a=cx+(marker['x']/m['width']-.5)*self.map_photo.width()
                    b=cy+(marker['y']/m['height']-.5)*self.map_photo.height()
                    v.create_oval(a-5,b-5,a+5,b+5,fill='#85f7ce',outline='#11201d',width=2)
                v.create_text(cx,cy+ih/2+13,text=m.get('author','')+' · '+m.get('license',''),fill='#9db9b6',font=('Segoe UI',-10))
                return
        if len(lines)>size and not self.preview:
            v.create_line(317,322,317,322+29*size,fill='#26404b',width=3)
            start=322+29*size*self.offset/len(lines)
            v.create_line(317,start,317,start+29*size*size/len(lines),width=3,fill='#70cfbf')
        for i,(kind,label,count,tag) in enumerate(lines[self.offset:self.offset+size]):
            y=336+29*i
            if kind in ('quest','columns'):
                self.table_row(v,y,label,count,kind=='columns')
                continue
            if kind=='heading':
                color={'items':'#f4c268','hideout':'#6de7c9','quests':'#adcbea'}[tag]
                v.create_rectangle(13-self.wide,y-12,309,y+12,fill='#192d35',outline='')
                v.create_rectangle(13-self.wide,y-12,16-self.wide,y+12,fill=color,outline='')
                v.create_text(24-self.wide,y,anchor='w',text=label,fill=color,font=('Segoe UI',-13,'bold'))
                continue
            x,end=20-self.wide,307
            if kind=='check':
                image=self.icon(count) if count else None
                if image:v.create_image(x+12,y,image=image)
                else:v.create_text(x+12,y,text='✓' if count else '?',fill='#7edbc9' if count else '#e9bc6a',font=('Segoe UI',-14,'bold'))
                x+=32
            if kind=='item':
                for name in flight.symbols(label):
                    icon=self.icon(name)
                    if icon:
                        v.create_image(x+12,y,image=icon)
                        x+=26
                if label=='Malboro, Wilston oder Strike':label='Malboro / Wilston / Strike'
                v.create_text(306,y,anchor='e',text='× '+count,fill='#f5f4e9',font=('Segoe UI',-13,'bold'))
                end=298-self.rowfont.measure('× '+count)-5
                if tag:
                    v.create_text(end,y,anchor='e',text=tag,fill='#eac377',font=('Segoe UI',-11,'bold'))
                    end-=self.rowfont.measure(tag)+6
            while len(label)>1 and self.rowfont.measure(label)>end-x:label=label[:-2]+'…'
            v.create_text(x,y,anchor='w',text=label,fill='#e4ebef',font=self.rowfont)

    def __init__(self):
        r=self.r=tk.Tk()
        r.title('XPL · Bruno')
        r.overrideredirect(True)
        r.attributes('-topmost',True,'-transparentcolor','#010203')
        self.canvas=tk.Canvas(r,width=330,height=292,bg='#010203',highlightthickness=0)
        r.configure(bg='#010203')
        self.canvas.pack(anchor='nw')
        self.x,self.y=s.read(pf.BASE/'orb.json',[r.winfo_screenwidth()-70,88])
        if not u.MonitorFromPoint(w.POINT(self.x,self.y),0):self.x,self.y=r.winfo_screenwidth()-70,88
        self.open=self.hover=self.raid=self.flying=False
        self.drag=None
        self.game_bounds=None
        self.targets=[]
        import json
        self.context='UNBEKANNT'
        self.scan_state='OFFLINE'
        self.scan_detail='Kein Signal'
        self.raid_role=''
        self.raid_map=''
        self.role_at=0
        self.panel=None
        self.external=False
        self.stock_rows=[]
        self.exits=[]
        self.mapset={m['name']:m for m in s.read(pf.WEB/'maps'/'index.json',[])}
        self.rolling=None
        self.closing=False
        self.wide=0
        self.records={}
        try:self.catalog=json.loads((pf.WEB/'quest-index.js').read_text('utf8').split('const questIndex=',1)[1].strip().rstrip(';'))
        except (OSError,ValueError,IndexError):self.catalog={}
        self.result=None
        self.result_seen=time.time()
        self.brief={};self.preview=False;self.offset=0;self.event='';self.spin=0;self.mode=pf.active()
        self.canvas.bind('<MouseWheel>',self.scroll)
        from drone_model import W,H,N,bake
        W,H=W*2,H*2
        path=pf.WEB/'drone-frames-2x.png'
        if not path.exists():bake(2)
        self.zoom=0.
        self.tiles=[]
        self.photo=[[],[]]
        self.lenses=[]
        self.phase=0
        self.lift=0.0
        with Image.open(path) as atlas:
            for i in range(N):
                a,b=(i%10)*W,(i//10)*H
                tile=atlas.crop((a,b,a+W,b+H))
                self.tiles.append(tile)
                # Locate the turquoise lens in each existing animation frame.
                points=[(x,y) for x in range(50,94) for y in range(40,70)
                        for r,g,b,alpha in [tile.getpixel((2*x,2*y))] if alpha>100 and r<110 and min(g,b)>175]
                self.lenses.append(tuple((min(v)+max(v)+1)/2 for v in zip(*points)) if points else (72,55))
                for j,size in enumerate(((112,78),(144,100))):
                    im=tile.resize(size,Image.Resampling.LANCZOS)
                    soften(im)
                    self.photo[j].append(ImageTk.PhotoImage(im))
        self.med=None
        self.turn=[]
        for i in range(72):
            large=tile.rotate(i*5,resample=Image.Resampling.BICUBIC,expand=True)
            rotated=soften(large.resize((large.width//2,large.height//2),Image.Resampling.LANCZOS))
            self.turn.append(ImageTk.PhotoImage(rotated))
        self.place()
        r.update_idletasks()
        self.hwnd=w.HWND(u.GetParent(w.HWND(r.winfo_id())) or r.winfo_id())
        self.style=u.GetWindowLongW(self.hwnd,-20)|0x80000|0x8000000|0x80
        self.canvas.bind('<Motion>',self.motion)
        self.canvas.bind('<Leave>',lambda _:setattr(self,'hover',False))
        self.canvas.bind('<ButtonPress-1>',self.press)
        self.canvas.bind('<B1-Motion>',self.move)
        self.canvas.bind('<ButtonRelease-1>',self.release)
        self.canvas.bind('<Button-3>',lambda _:self.toggle(False))
        self.until=0
        self.fail=0
        self.toggle(False)
        self.tick()
        self.check()
    def scroll(self,e):
        if not self.open or not self.panel or self.preview or self.closing or not e.delta:return
        self.until=time.monotonic()+10
        offset=max(0,min(max(0,len(self.lines())-self.capacity),self.offset+(-2 if e.delta>0 else 2)))
        if offset==self.offset:return
        self.offset=offset
        self.refresh_panel()

    def refresh_panel(self):
        # The menu ends at y=277. Keep the animated sprite and shadow intact.
        v=self.canvas
        v.delete('checklist')
        if (not self.panel or (self.raid and self.external)) and not self.preview:
            v.delete('menuStatus')
            status=self.context+' · Scan aktiv' if self.scan_state=='SCAN' else flight.scan_detail(self.scan_state,{})
            if self.raid_map:
                v.create_text(165,196,text=(self.raid_role or 'Rolle offen')+' · '+self.raid_map,font=('Segoe UI',-12,'bold'),fill='#f1c982',tags='menuStatus')
                status=('Im Raid' if self.raid else 'Lädt')+' · '+('Scan aktiv' if self.scan_state=='SCAN' else status)
            v.create_text(165,213,text='Bruno · '+status,font=('Segoe UI',-11,'bold'),fill='#86dccd',tags='menuStatus')
            return
        v.delete('menuStatus')
        self.checklist(v)
        v.addtag_overlapping('checklist',-self.wide,284,330,self.full_height)

    def lines(self):
        def note(t):return ('note',t,'','')
        if self.preview:return flight.checklist(self.brief,True)
        if not self.panel:return []
        if self.panel=='map':return [] if self.brief.get('map') in self.mapset else [note('Keine lokale Karte verfügbar')]
        if self.panel=='lager':return self.stock_rows or [note('Noch kein Lagerabgleich')]
        if self.panel=='check':
            if not self.med:return [note('Eigene Ausrüstung öffnen'),note('Noch kein aktuelles Bild')]
            return [('check',k+'  ·  '+(v or 'nicht erkannt'),v or '',k) for k,v in self.med.items()]+[note('Nur sichtbare Ausrüstung geprüft')]
        rows=flight.checklist(self.brief)
        split=next((i for i,row in enumerate(rows) if row[3]=='quests' and row[0]=='heading'),len(rows))
        return (rows[split:] if self.panel=='tasks' else rows[:split]) or [note('Warte auf aktuelle Daten …')]

    def choose(self,dest,keyboard=False):
        if self.external and keyboard:
            s.save(app.UI,dict(id=str(time.time_ns()),to=dest))
            self.panel=dest
            self.until=time.monotonic()+15
            self.refresh_panel()
            return
        if self.external and dest in ('map','tasks','supplies','lager','check'):
            self.toggle(False)
            show_app({'check':'sync'}.get(dest,dest))
            return
        if self.rolling:return
        if dest=='lager':self.stock_rows=raid_menu.stock(*self.stock_source)
        initial=self.full_height
        self.panel=None if self.panel==dest else dest
        self.offset=0
        self.until=time.monotonic()+15
        self.place()
        self.refresh_panel()
        if self.r.winfo_viewable() and initial!=self.full_height:
            start=time.monotonic()
            def expand():
                t=(time.monotonic()-start)/.22
                self.resize_panel(round(initial+(self.full_height-initial)*flight.reveal(t)))
                self.rolling=self.r.after(16,expand) if t<1 else None
            expand()

    def layout(self,x,y,rect):
        # Keep the canvas origin fixed. Only reveal more height during F9.
        y=min(y,max(rect[1]+146,rect[3]-363+146))
        self.top=y-146
        self.capacity=flight.capacity(self.lines(),rect[3]-self.top) if self.open else 1
        if self.panel:self.capacity=min(self.capacity,max(1,len(self.lines())))
        if self.panel=='map' and self.brief.get('map') in self.mapset:
            m=self.mapset[self.brief['map']]
            self.capacity=max(2,min(math.ceil((716*m['height']/m['width']+28)/29),22,(rect[3]-self.top-334)//29))
        height=334+29*self.capacity if self.open and (self.preview or self.panel and not (self.raid and self.external)) else 292
        self.gutter=430 if x-165-rect[0]>=430 else 0
        self.wide=0 if self.preview else self.gutter
        self.left=x-165-self.gutter
        if not self.open:self.rest=(self.left,self.top)
        self.full_height=height
        self.canvas.configure(width=330+self.gutter,height=height,scrollregion=(-self.gutter,0,330,height))
        self.canvas.xview_moveto(0)
        self.canvas.yview_moveto(0)
        self.resize_panel(height)
    def resize_panel(self,height):
        # Keep the widget anchored through the change in window width.
        self.r.geometry('%dx%d+%d+%d'%(330+self.gutter,height,self.left,self.top))

    def zoom_frame(self):
        if self.zoom<=0:return self.photo[0][self.phase]
        if self.zoom>=1:return self.photo[1][self.phase]
        width=round(112+32*self.zoom)
        height=round(78+22*self.zoom)
        key=(self.phase,width,height)
        if key!=getattr(self,'zoom_key',None):
            im=self.tiles[self.phase].resize((width,height),Image.Resampling.LANCZOS)
            soften(im)
            self.zoom_photo=ImageTk.PhotoImage(im)
            self.zoom_key=key
        return self.zoom_photo

    def paint_zoom(self):
        if not self.spin:self.canvas.itemconfigure(self.sprite,image=self.zoom_frame())
        if not self.flying and self.lift==0:
            self.canvas.coords(self.sprite,165,159)

    def roll(self,closing):
        self.closing=closing
        start=time.monotonic()
        initial=self.zoom
        target=0. if closing else 1.
        duration=max(.06,abs(initial-target)*(.24 if closing else .30))
        def step():
            t=(time.monotonic()-start)/duration
            self.zoom=initial+(target-initial)*flight.reveal(t)
            self.paint_zoom()
            self.resize_panel(round(284+(self.full_height-284)*self.zoom))
            if t<1:self.rolling=self.r.after(16,step)
            else:
                self.rolling=None
                if closing:self.toggle(False,instant=True)
        step()
    def place(self):
        x,y=self.x,self.y
        if self.game_bounds:
            x,y=flight.game_anchor(self.game_bounds,self.open)
            self.layout(x,y,self.game_bounds)
            return
        rc=w.RECT()
        class Monitor(c.Structure):
            _fields_=[('size',w.DWORD),('area',w.RECT),('work',w.RECT),('flags',w.DWORD)]
        mi=Monitor();mi.size=c.sizeof(mi)
        if u.GetMonitorInfoW(u.MonitorFromPoint(w.POINT(x,y),2),c.byref(mi)):
            rc=mi.work
            x,y=flight.anchor(x,y,(rc.left,rc.top,rc.right,rc.bottom),self.open)
        self.layout(x,y,(rc.left,rc.top,rc.right,rc.bottom))
    def toggle(self,on,preview=False,instant=False):
        self.result=None
        if self.rolling is not None:
            self.r.after_cancel(self.rolling)
            self.rolling=None
        if not on and self.open and not instant and not self.closing:
            u.SetWindowLongW(self.hwnd,-20,self.style|32)
            self.roll(True)
            return
        self.closing=False
        if instant or not on:self.zoom=float(on)
        self.open=on
        self.panel=None
        self.preview=preview
        self.offset=0
        self.spin=time.monotonic() if preview else 0
        self.until=time.monotonic()+(2.9 if preview else 10)
        self.place()
        u.SetWindowLongW(self.hwnd,-20,self.style|(32 if preview or self.raid or (getattr(self,'passive',False) and not on) else 0))
        self.draw()
        if on and not instant:self.roll(False)
        self.r.update_idletasks()
        self.report()
    def report(self):
        flags=u.GetWindowLongW(self.hwnd,-20)
        s.save(pf.BASE/'orb-view.json',dict(context=self.context,lastReaction=self.result_seen if self.result else None,scan=self.scan_state,open=self.open,panel=self.panel,targets=len(self.targets),flying=self.flying,preview=self.preview,visible=bool(self.r.winfo_viewable()),clickThrough=bool(flags&32),game=bool(self.game_bounds),topmost=bool(flags&8),at=time.time()))
    def motion(self,e):
        self.hover=True
        self.until=time.monotonic()+10
    def press(self,e):
        for x,y,d in self.targets:
            if abs(self.canvas.canvasx(e.x)-x)<54 and abs(e.y-y)<21:
                self.choose(d)
                return
        if self.open and e.y>=284:return
        self.drag=(e.x_root,e.y_root,self.left+self.gutter+165,self.top+146)
    def move(self,e):
        if self.drag and not self.open:
            a,b,x,y=self.drag
            self.x,self.y=x+e.x_root-a,y+e.y_root-b
            self.place()
    def release(self,e):
        if not self.drag:return
        a,b,x,y=self.drag
        self.drag=None
        if abs(a-e.x_root)+abs(b-e.y_root)<6:self.toggle(not self.open)
        else:s.save(pf.BASE/'orb.json',[self.x,self.y])
    def draw(self):
        v=self.canvas
        previous=v.coords(self.sprite) if hasattr(self,'sprite') else []
        v.addtag_all('redraw')
        v.delete('redraw')
        self.targets=[]
        x,y=165,146
        if self.open:
            v.create_oval(61,42,269,250,outline='#397f79',width=2)
            buttons=raid_menu.buttons(self.raid)
            for i,(label,dest) in enumerate(buttons):
                t=i*math.tau/len(buttons)-math.pi/2
                a,b=round(x+119*math.cos(t)),round(y+111*math.sin(t))
                self.targets.append((a,b,dest))
                v.create_line(a-31,b,a+31,b,width=40,capstyle='round',fill='#13272f')
                v.create_text(a,b,text=label,font=('Segoe UI',11,'bold'),fill='#a8f9e6')
            self.refresh_panel()
        self.shadow=v.create_oval(128,177,202,184,fill='#0e1b21',outline='',stipple='gray50',state='hidden' if not self.open else 'normal')
        self.sprite=v.create_image(*(previous or (165,159)),image=self.zoom_frame())
        self.paint_zoom()
    def play_result(self,kind,demo):
        if self.open:self.toggle(False,instant=True)
        self.spin=0
        if getattr(self,'spark',None):
            self.canvas.delete(self.spark)
            self.spark=None
        self.result_origin=self.canvas.coords(self.sprite)
        self.result_phase=self.phase
        self.result=(kind,demo,time.monotonic())

    def draw_result(self,t):
        v=self.canvas
        v.delete('outcome')
        kind=self.result[0]
        if t>=2:
            self.result=None
            v.coords(self.sprite,*(self.result_origin if kind in ('quest','mia') else (165,159)))
            v.itemconfigure(self.sprite,image=self.zoom_frame())
            return False
        dx,dy,angle,color=flight.result_pose(kind,t)
        if kind=='mia':
            x,y=self.result_origin
            y+=dy
            # Rotate around a fixed centre at the actual angle, only during this gesture.
            tile=self.tiles[self.result_phase]
            im=tile.rotate(angle,resample=Image.Resampling.BICUBIC).resize((112,78),Image.Resampling.LANCZOS)
            soften(im)
            self.timeout_photo=ImageTk.PhotoImage(im)
            v.coords(self.sprite,x,y)
            v.itemconfigure(self.sprite,image=self.timeout_photo)
            lx,ly=self.lenses[self.result_phase]
            rad=math.radians(angle)
            c,sn=math.cos(rad),math.sin(rad)
            cx=x+((lx-72)*c+(ly-50)*sn)*112/144
            cy=y+((ly-50)*c-(lx-72)*sn)*78/100
            v.create_oval(cx-6,cy-6,cx+6,cy+6,outline=color,width=2,tags='outcome')
            return True
        if kind=='quest':
            x,y=self.result_origin
            x+=dx
            y+=dy
            self.phase=(self.result_phase+int(t*16))%len(self.photo[0])
            v.coords(self.sprite,x,y)
            v.itemconfigure(self.sprite,image=self.photo[0][self.phase])
            lx,ly=self.lenses[self.phase]
            cx,cy=x+(lx-72)*112/144,y+(ly-50)*78/100
            radius=6+2*math.sin(math.pi*t/2)
            v.create_oval(cx-radius,cy-radius,cx+radius,cy+radius,outline=color,width=2,tags='outcome')
            return True
        x,y=165+dx,159+dy
        v.coords(self.sprite,x,y)
        v.itemconfigure(self.sprite,image=self.turn[round(angle/5)%72])
        v.create_oval(x-6,y,x+6,y+12,outline=color,width=3,tags='outcome')
        return True

    def handle_key(self,held):
        if not self.raid:
            self.toggle(self.closing or self.preview or not self.open)
            return
        if held:
            if self.open:self.toggle(False)
            return
        targets=[dest for _,dest in raid_menu.buttons(True)]
        dest=targets[(targets.index(self.panel)+1)%len(targets)] if self.open and not self.closing and self.panel in targets else targets[0]
        if not self.open or self.closing or self.preview:self.toggle(True,instant=True)
        if self.rolling:
            self.r.after_cancel(self.rolling)
            self.rolling=None
        self.choose(dest,keyboard=True)
        self.report()

    def tick(self):
        if not events.empty():self.handle_key(events.get())
        if self.open and not self.closing and time.monotonic()>self.until:self.toggle(False)
        if self.result and self.draw_result(time.monotonic()-self.result[2]):
            self.r.after(20 if self.result[0] in ("quest","mia") else 42,self.tick)
            return
        awake=self.hover or self.open
        frames=self.photo[int(awake)]
        if not self.drag and (self.flying or self.lift>0 or self.spin):
            self.lift,self.phase,x,y,span=flight.motion(self.lift,self.flying,self.phase,len(frames))
            dx,dy,angle,flash=flight.launch_pose(time.monotonic()-self.spin) if self.spin else (0,0,0,False)
            x+=dx;y+=dy
            elapsed=time.monotonic()-getattr(self,'noticed',-10)
            if getattr(self,'spark',None):
                self.canvas.delete(self.spark)
                self.spark=None
            if flash:
                self.spark=self.canvas.create_oval(x-8,y-2,x+8,y+14,outline='#bcfff6',width=2)
            elif 0<=elapsed<.65 and self.flying and not self.spin:
                dx,dy=self.lenses[self.phase]
                scale=(112+32*self.zoom)/144
                cx,cy=x+(dx-72)*scale,y+(dy-50)*scale
                radius=(6+3*math.sin(math.pi*elapsed/.65))*scale
                self.spark=self.canvas.create_oval(cx-radius,cy-radius,cx+radius,cy+radius,
                    outline='#bafff5',width=1.5)
            self.canvas.coords(self.sprite,x,y)
            self.canvas.coords(self.shadow,165-span,177,165+span,184)
            if self.spin and time.monotonic()-self.spin>=1.65:self.spin=0
            self.canvas.itemconfigure(self.sprite,image=self.turn[round(angle/5)%72] if self.spin else self.zoom_frame())
            if not self.flying and self.lift==0:self.paint_zoom()
        self.r.after(42 if self.spin else 100 if not self.flying else 42 if awake else 80 if self.raid else 60,self.tick)
    def check(self):
        if app.relay_addon.stopping() or not pf.config().get('drone'):self.r.destroy();return
        self.fail=0 if app.is_running() else self.fail+1
        if self.fail>=4:self.r.destroy();return
        mode=pf.active()
        if self.mode!=mode:
            self.med=None
            self.mode=mode;self.brief={};self.event='';self.last_seen=None
            self.toggle(False,instant=True)
        data=s.read(pf.snapshot(mode,'sight.json'),{})
        prefs=s.read(pf.folder(mode)/'notebook.json',{})
        signal=flight.signal(prefs,data,time.time())
        if self.fail:signal='OFFLINE'
        flying=signal=='SCAN'
        row=(data.get('activityLog') or [{}])[0]
        event=row.get('at',0)
        if flight.notify(row,getattr(self,'last_seen',None),time.time(),time.monotonic()-getattr(self,'noticed',-10),flying,data.get('inRaid')):
            self.noticed=time.monotonic()
        self.last_seen=event
        context=flight.context(signal,data)
        session=data.get('exitSession')
        if (mode,session)!=getattr(self,'session',None) or time.monotonic()>self.role_at:
            self.session=(mode,session)
            self.role_at=time.monotonic()+3
            info={}
            if session and re.fullmatch(r'[0-9_-]{23}',session):
                info=s.read(pf.folder(mode)/'raids'/(session+'.json'),{}).get('session',{})
            self.journal_session=info
            self.raid_role=info.get('role') if info.get('role') in ('Scav','PMC') else ''
            self.raid_map=info.get('map','') if info.get('map')!='Unbekannt' else ''
        detail=flight.scan_detail(signal,data)
        if self.raid_map:detail=' · '.join(filter(None,[self.raid_role or 'Rolle offen',self.raid_map,detail]))
        if flying!=self.flying or self.context!=context or self.scan_state!=signal or detail!=self.scan_detail:
            self.scan_detail=detail
            self.context=context
            self.scan_state=signal
            self.flying=flying
            if self.open:self.refresh_panel()
            self.report()
        self.external=bool(prefs.get('f9External'))
        self.exits=data.get('raidExits',[]) if data.get('inRaid') else []
        if self.open and not self.raid and self.panel=='lager':
            self.stock_rows=raid_menu.stock(data,prefs)
        self.stock_source=(data,prefs)
        prep=data.get('preparation') or {}
        med=(prep.get('checks') or None) if not data.get('inRaid') and signal not in ('OFFLINE','PAUSE') and 0<=time.time()-prep.get('at',0)<90 else None
        if self.med!=med:
            self.med=med
            if self.open and not self.rolling:self.place();self.refresh_panel()
        bounds=game_rect()
        raid=data.get('inRaid') is True and signal not in ('PAUSE','OFFLINE')
        self.passive=bool(bounds or raid or signal=='OFFLINE')
        changed=bounds!=self.game_bounds
        if changed or raid!=self.raid:
            self.game_bounds=bounds
            self.raid=raid
            if self.preview and not raid:self.place()
            else:
                pending=self.result
                self.toggle(False,instant=True)
                if pending and not raid and not self.open:self.result=pending
        if bounds and (changed or not u.GetWindowLongW(self.hwnd,-20)&8):
            u.SetWindowPos(self.hwnd,w.HWND(-1),0,0,0,0,0x13)
            self.report()
        brief=s.read(pf.folder(mode)/'brief.json',{})
        if not 0<=time.time()-brief.get('at',0)<100:brief={}
        brief=flight.session_brief(brief,getattr(self,'journal_session',{}),session)
        if any(brief.get(k)!=self.brief.get(k) for k in ('event','map','items','hideout','quests')):
            self.brief=brief
            roster=s.read(pf.snapshot(mode,'task-roster.json'),{}).get('taskRoster',{})
            self.records={r['quest']:r for r in roster.get('rows',[]) if r.get('quest')}
            for title,cls in s.read(pf.folder(mode)/'quest-classes.json',{}).items():
                if title in self.records and cls in ('I','II','III','≡'):self.records[title]['class']=cls
            if self.open and not self.rolling:self.place();self.refresh_panel()
        event=brief.get('event')
        if event and event!=self.event and session and event.replace('T','_').replace(':','-').replace('.','-')==session:
            try:age=time.time()-datetime.fromisoformat(event).timestamp()
            except (TypeError,ValueError):age=100
            if raid or age>=35:self.event=event
            elif age>=0 and not self.drag and not self.open and flying and not self.result:
                self.toggle(True,True)
                self.event=event
        import raid_result
        for demo,item in ((False,data.get('raidResult') or {}),(False,data.get('timeoutCue') or {}),(False,data.get('questFinish') or {}),(True,s.read(pf.folder(mode)/'result-preview.json',{}))):
            stamp=item.get('at',0)
            if stamp>self.result_seen and 0<=time.time()-stamp<5 and item.get('kind') in (*raid_result.LABELS,'quest'):
                if self.drag or not (demo or (signal not in ('PAUSE','OFFLINE') and (not raid or item['kind']!='quest'))):continue
                self.result_seen=stamp
                self.play_result(item['kind'],demo)
                self.report()
        if self.open and self.panel and not self.rolling:
            current=(self.panel,self.lines(),self.exits,self.brief.get('map'))
            if getattr(self,'panel_stamp',None)!=current:
                self.panel_stamp=current
                self.place()
                self.refresh_panel()
        self.r.after(700,self.check)
if __name__=='__main__':
    mutex=c.windll.kernel32.CreateMutexW(None,False,'Local\\XPL_Tarkov_Orb')
    if c.windll.kernel32.GetLastError()!=183:
        try:
            orb=Orb()
            threading.Thread(target=hotkeys,daemon=True).start()
            orb.r.mainloop()
        except Exception:
            import traceback
            (pf.BASE/'orb-error.log').write_text(traceback.format_exc(),encoding='utf8')
