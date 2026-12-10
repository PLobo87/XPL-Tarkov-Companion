"""XPL Tarkov Companion. A local-only, read-only client for Tarkov."""
import os, json, mimetypes, time, sys, threading, urllib.request, urllib.parse, re, subprocess, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import sources as s
import journal
import relay_addon
import profiles as pf
def store():return pf.folder(pf.active())/'notebook.json'
def live(name):return pf.snapshot(pf.active(),name)

PRODUCT_VERSION='0.1.0-alpha'
ADDRESS=('127.0.0.1',28742)
BASE='http://%s:%d'%ADDRESS
WEB=s.ROOT/'dist'
STORE=s.DATA/'notebook.json'
UI=s.DATA/'view.json'
STATE={'raids':[]}
LAST=time.monotonic()
STOP=threading.Event()
class WindowLease:
    def __init__(self):
        self.open={}
        self.deadline=None
    def update(self,token,closed,now):
        if not re.fullmatch(r'[a-f0-9-]{36}',token):return False
        self.open={k:v for k,v in self.open.items() if now-v<300}
        if closed:
            if token in self.open:
                del self.open[token]
                if not self.open:self.deadline=now+10
        else:
            self.open[token]=now
            self.deadline=None
        return True
    def expired(self,now):
        return self.deadline is not None and now>=self.deadline
WINDOWS=WindowLease()

def protect_roster(data,latest):
    roster=latest.get('taskRoster') or {}
    if not roster.get('at') or not isinstance(roster.get('rows'),list):return data
    if (data.get('taskRoster') or {}).get('at',0)>=roster['at']:return data
    manual=[f for f in data.get('taskFacts',[]) if not f.get('snapshot') or f.get('at',0)>roster['at']]
    facts=[f for f in latest.get('taskFacts',[]) if f.get('snapshot') and f.get('at')==roster['at']]
    return dict(data,taskRoster=roster,taskFacts=manual+facts)
def clear_requests():
    # Keep profiles and previous scans, never resume an unfinished input job.
    path=store()
    prefs=s.read(path,{})
    keys=('taskWalk','taskRequest','relayRun','syncRequest','hideoutRequest')
    if any(prefs.get(k) for k in keys):
        for key in keys:prefs.pop(key,None)
        s.save(path,prefs)

def activity():
    def modified(path):
        try:return int(path.stat().st_mtime)
        except OSError:return None
    return dict(notebook=modified(store()), sight=modified(live('sight.json')),
                raid=max((modified(p) or 0 for p in journal.ROOT.glob('*.json')),default=None),
                relay=relay_addon.status()['state'])
def poll():
    while not STOP.is_set():
        try:
            rows=s.raids()
            with s.LOCK:
                cfg=pf.config()
                mode=pf.active()
                STATE['raids']=[r for r in rows if pf.owner(cfg,r['date'])==mode]
                journal.sync(STATE['raids'])
        except Exception:pass
        STOP.wait(4)
def sendview(args):
    if not args:return
    dest=args[0].lower()
    allowed='woods shoreline interchange customs tarkov raids diary supplies lager sync plan'.split()
    if dest not in allowed:raise SystemExit('Ziele: '+', '.join(allowed))
    rest=args[1:]
    role={'scav':'Scav','pmc':'PMC','alle':'Alle'}.get(rest[0].lower()) if rest and dest in ('woods','shoreline','interchange','customs','tarkov') else None
    words=rest[1:] if role else rest
    view=dict(id=str(time.time_ns()),to=dest,side=role)
    if words[:1]==['--route']:
        stops=[word.strip() for word in words[1:]]
        if not 2<=len(stops)<=10 or any(not word or len(word)>80 for word in stops):
            raise SystemExit('Für die Route 2 bis 10 Ortsnamen einzeln angeben.')
        view['route']=stops
        view['routeUntil']=int(time.time()*1000)+20*60*1000
        words=[stops[0]]
    if words[:1]==['--estimate'] and len(words)>1:
        words=words[1:]
        view['estimateUntil']=int(time.time()*1000)+180000
    s.save(UI,dict(**view,marker=' '.join(words)[:80]))
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send(self,payload,status=200,kind='application/json; charset=utf-8'):
        if not isinstance(payload,bytes):payload=json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode()
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(payload)))
        self.send_header('Cache-Control','no-store' if 'application/json' in kind or 'text/html' in kind else 'no-cache')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'")
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.end_headers()
        try:self.wfile.write(payload)
        except (ConnectionError,OSError):pass
    def safe(self):
        return self.headers.get('Host')==BASE.split('//')[1] and self.headers.get('Origin',BASE)==BASE and self.headers.get('Sec-Fetch-Site','none') in ('same-origin','none')
    def do_GET(self):
        with s.LOCK:self.get_locked()
    def get_locked(self):
        global LAST
        if not self.safe():return self.send({},403)
        target=urllib.parse.urlsplit(self.path)
        route=urllib.parse.unquote(target.path)
        if STOP.is_set():return self.send({'error':'Companion beendet'},503)
        if route in ('/','/index.html'):
            LAST=time.monotonic()
            WINDOWS.deadline=None
        if route in ('/api/start','/api/tick'):
            WINDOWS.update(self.headers.get('X-Window',''),False,time.monotonic())
        if route=='/api/profiles':return self.send(dict(pf.info(),productVersion=PRODUCT_VERSION))
        if route=='/sight.json':
            snapshot=s.read(live('sight.json'),{})
            snapshot['raidFeed']={'mode':pf.active(),'latest':next(iter(STATE['raids']),None)}
            return self.send(snapshot)
        if route=='/task-roster.json':return self.send(s.read(live(route[1:]),{}))
        if route=='/bestand.json' and pf.active()!='pvp':
            catalog=s.read(WEB/'bestand.json',{})
            return self.send(dict(junk=[],date='',groups=[[g,p,{}] for g,p,_ in catalog.get('groups',[])],aliases=catalog.get('aliases',{})))
        if route=='/api/activity':return self.send(activity())
        if route=='/api/relay':return self.send(relay_addon.status())
        if route=='/api/health':return self.send({'app':'xPL Companion','displayName':'XPL Tarkov Companion','version':3,'productVersion':PRODUCT_VERSION})
        if route=='/api/tick':
            LAST=time.monotonic()
            return self.send(dict(mode=pf.active(),raids=STATE['raids'],view=s.read(UI,{})))
        if route=='/api/start':
            LAST=time.monotonic()
            return self.send(dict(mode=pf.active(),book=s.read(store(),{}),raids=STATE['raids'],view=s.read(UI,{})))
        if route=='/api/diary':return self.send(journal.list_entries())
        if route.startswith('/api/'):return self.send({},404)
        path=(WEB/(route.lstrip('/') or 'index.html')).resolve()
        if not path.is_relative_to(WEB) or not path.is_file() or (path.suffix.lower() not in {'.js','.css','.html','.json','.svg','.woff2','.ico','.txt','.gz'} and path not in (WEB/'drone.png',WEB/'characters.png')):return self.send({},404)
        kind={'.gz':'application/octet-stream','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'}.get(path.suffix,mimetypes.guess_type(str(path))[0] or 'application/octet-stream')
        self.send(path.read_bytes(),200,kind)
    def do_POST(self):
        with s.LOCK:self.post_locked()
    def post_locked(self):
        if not self.safe() or self.headers.get('Origin')!=BASE or self.headers.get('X-xPL')!='local' or self.headers.get_content_type()!='application/json':return self.send({},403)
        try:
            length=int(self.headers.get('Content-Length',0))
            if length<=0 or length>1024*1024:return self.send({},413)
            data=json.loads(self.rfile.read(length))
            if STOP.is_set():return self.send({},503)
            if self.path=='/api/window/close' and data=={}:
                ok=WINDOWS.update(self.headers.get('X-Window',''),True,time.monotonic())
                return self.send({'ok':ok},200 if ok else 400)
            if self.path=='/api/shutdown' and data=={}:
                if self.headers.get('X-Profile')!=pf.active():return self.send({'error':'Profil gewechselt. Seite neu laden.'},409)
                relay_addon.status(stop=True)
                STOP.set()
                return self.send({'ok':True})
            if self.path in ('/api/book','/api/note','/api/profiles','/api/brief','/api/preview-result') and self.headers.get('X-Profile')!=pf.active():
                return self.send({'error':'Profil gewechselt. Seite neu laden.'},409)
            if self.path=='/api/preview-result':
                if not isinstance(data,dict) or data.get('kind') not in ('survived','death','mia','quest'):
                    return self.send({},400)
                if not pf.info()['running']:return self.send({'error':'Zuerst die Drohne einblenden.'},409)
                s.save(store().parent/'result-preview.json',dict(kind=data['kind'],at=time.time()))
                return self.send({'ok':True})
            if self.path=='/api/brief' and isinstance(data,dict):
                clean={k:[v[:130] for v in data.get(k,[]) if isinstance(v,str)][:120] for k in ('items','hideout','quests')}
                clean.update(map=str(data.get('map',''))[:40],event=str(data.get('event',''))[:40],at=time.time())
                s.save(store().parent/'brief.json',clean)
                return self.send({'ok':True})
            if self.path=='/api/profiles':
                old=pf.active()
                try:result=pf.update(data)
                except ValueError as exc:return self.send({'error':str(exc)},409)
                if old!=pf.active():
                    relay_addon.status(stop=True)
                    STATE['raids']=[]
                    s.save(UI,{})
                return self.send(result)
            if self.path in ('/api/relay/start','/api/relay/stop') and data=={}:
                if self.headers.get('X-Profile')!=pf.active():return self.send({},409)
                stop=self.path.endswith('/stop')
                return self.send(relay_addon.status(start=not stop,stop=stop))
            if self.path=='/api/note' and isinstance(data,dict):
                return self.send(journal.mark(data['id'],data.get('label',''),data.get('place','')))
            if self.path=='/api/book' and isinstance(data,dict):
                s.save(store(),protect_roster(data,s.read(live('task-roster.json'),{})))
                return self.send({'ok':True})
            return self.send({},400)
        except Exception:return self.send({'error':'Daten konnten nicht aktualisiert werden. Der letzte Stand bleibt erhalten.'},502)
def is_running():
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({}),s.NoRedirect).open(BASE+'/api/health',timeout=.7) as r:return json.load(r).get('app')=='xPL Companion'
    except Exception:return False
def focus_companion(check_only=False):
    if sys.platform!='win32':return False
    import ctypes as c, ctypes.wintypes as wt
    u=c.windll.user32
    found=[]
    @c.WINFUNCTYPE(wt.BOOL,wt.HWND,wt.LPARAM)
    def visit(hwnd,_):
        h=wt.HWND(hwnd)
        if not u.IsWindowVisible(h):return True
        title=c.create_unicode_buffer(256)
        cls=c.create_unicode_buffer(128)
        u.GetWindowTextW(h,title,len(title))
        u.GetClassNameW(h,cls,len(cls))
        if (title.value.startswith('XPL Tarkov Companion · ') or (check_only and title.value=='XPL Tarkov Companion')) and cls.value.startswith('Chrome_WidgetWin'):
            found.append(h)
            return False
        return True
    u.EnumWindows(visit,0)
    if not found:return False
    if check_only:return True
    h=found[0]
    if u.IsIconic(h) or u.IsZoomed(h):u.ShowWindow(h,9)
    u.SetForegroundWindow(h)
    return True

def browser():
    if focus_companion():return
    # Chromium's launch switches take DIP coordinates, including negative monitor origins.
    import ctypes,ctypes.wintypes as wt
    ctypes.windll.user32.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    screens=[]
    fun=ctypes.WINFUNCTYPE(wt.BOOL,wt.HMONITOR,wt.HDC,ctypes.POINTER(wt.RECT),wt.LPARAM)
    def collect(m,h,rect,data):
        r=rect.contents
        dx,dy=ctypes.c_uint(96),ctypes.c_uint(96)
        ctypes.windll.shcore.GetDpiForMonitor(ctypes.c_void_p(m),0,ctypes.byref(dx),ctypes.byref(dy))
        scale=dx.value/96 or 1
        screens.append(tuple(round(n/scale) for n in (r.left,r.top,r.right-r.left,r.bottom-r.top)))
        return 1
    ctypes.windll.user32.EnumDisplayMonitors(0,None,fun(collect),0)
    x,y,w,h=min(screens) if screens else (0,0,1280,800)
    choices=[Path(os.environ.get('PROGRAMFILES','C:/Program Files'))/'Google/Chrome/Application/chrome.exe',
      Path(os.environ.get('PROGRAMFILES(X86)','C:/Program Files (x86)'))/'Microsoft/Edge/Application/msedge.exe']
    exe=next((p for p in choices if p.is_file()),None)
    if not exe:webbrowser.open(BASE);return
    profile=Path(os.environ['LOCALAPPDATA'])/'xPL Companion'/'Browser'
    subprocess.Popen([str(exe),'--app='+BASE+'/', '--user-data-dir='+str(profile),'--no-first-run','--no-default-browser-check',
                      '--window-position=%s,%s'%(x+w//20,y+h//20),'--window-size=%s,%s'%(w*9//10,h*9//10)])
def main():
    global LAST
    args=sys.argv[1:]
    if args==['--check']:
        maps=s.read(WEB/'maps/index.json',[])
        assert len(maps)>=2 and all((WEB/m['src'].lstrip('/')).is_file() for m in maps)
        s.save(s.DATA/'check.json',dict(time=s.stamp(time.time()),maps=len(maps),logs=len(s.raids())))
        return
    if '--view' in args:
        sendview(args[args.index('--view')+1:])
        if is_running():return
    if is_running():
        if '--serve' not in args and '--background' not in args:browser()
        return
    server=ThreadingHTTPServer(ADDRESS,Handler)
    signal=None
    helpers=[]
    if sys.platform=='win32':
        signal=relay_addon.create_shutdown_signal()
        pf.bind(pf.active())
        pf.start_reader()
        import quota
        helpers.append(quota.launch())
        import outfit
        helpers.append(outfit.launch())
        if pf.config().get('drone'):pf.launch()
    server.timeout=.35
    threading.Thread(target=poll,daemon=True).start()
    if '--serve' not in args and '--background' not in args:browser()
    print(BASE,flush=True)
    LAST=time.monotonic()
    try:
        while not STOP.is_set():
            with s.LOCK:
                now=time.monotonic()
                if '--serve' not in args and (WINDOWS.expired(now) or now-LAST>=300):
                    if focus_companion(check_only=True):
                        WINDOWS.deadline=now+10
                        LAST=now
                    else:
                        STOP.set()
                        break
            server.handle_request()
    finally:
        STOP.set()
        with s.LOCK:
            relay_addon.status(stop=True)
            relay_addon.signal_shutdown(signal)
            try:clear_requests()
            except OSError:pass
        server.server_close()
        deadline=time.monotonic()+8
        for child in [pf.reader,pf.drone,*helpers]:
            if child:
                try:child.wait(timeout=max(0,deadline-time.monotonic()))
                except subprocess.TimeoutExpired:pass
if __name__=='__main__':
    try:main()
    except Exception:
        import traceback
        (s.DATA/'start-error.log').write_text(traceback.format_exc(),encoding='utf8')
        raise


