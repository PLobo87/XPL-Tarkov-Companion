"""XPL Tarkov Companion. A local-only, read-only client for Tarkov."""
import os, json, mimetypes, time, sys, threading, urllib.request, urllib.parse, re, subprocess, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import sources as s
import journal
import relay_addon

ADDRESS=('127.0.0.1',28742)
BASE='http://%s:%d'%ADDRESS
WEB=s.ROOT/'dist'
STORE=s.DATA/'notebook.json'
UI=s.DATA/'view.json'
STATE={'raids':[]}
LAST=time.monotonic()
def activity():
    def modified(path):
        try:return int(path.stat().st_mtime)
        except OSError:return None
    return dict(notebook=modified(STORE), sight=modified(WEB/'sight.json'),
                raid=max((modified(p) or 0 for p in journal.ROOT.glob('*.json')),default=None),
                relay=relay_addon.status()['state'])
def poll():
    while True:
        try:
            STATE['raids']=s.raids()
            journal.sync(STATE['raids'])
        except Exception:pass
        time.sleep(12)
def sendview(args):
    if not args:return
    dest=args[0].lower()
    allowed='woods shoreline interchange tarkov raids diary supplies lager sync plan'.split()
    if dest not in allowed:raise SystemExit('Ziele: '+', '.join(allowed))
    rest=args[1:]
    role={'scav':'Scav','pmc':'PMC','alle':'Alle'}.get(rest[0].lower()) if rest and dest in ('woods','shoreline','interchange','tarkov') else None
    words=rest[1:] if role else rest
    view=dict(id=str(time.time_ns()),to=dest,side=role)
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
        global LAST
        if not self.safe():return self.send({},403)
        target=urllib.parse.urlsplit(self.path)
        route=urllib.parse.unquote(target.path)
        if route=='/api/activity':return self.send(activity())
        if route=='/api/relay':return self.send(relay_addon.status())
        if route=='/api/health':return self.send({'app':'xPL Companion','displayName':'XPL Tarkov Companion','version':3})
        if route=='/api/tick':
            LAST=time.monotonic()
            return self.send(dict(raids=STATE['raids'],view=s.read(UI,{})))
        if route=='/api/start':
            LAST=time.monotonic()
            return self.send(dict(book=s.read(STORE,{}),raids=STATE['raids'],view=s.read(UI,{})))
        if route=='/api/diary':return self.send(journal.list_entries())
        if route.startswith('/api/'):return self.send({},404)
        path=(WEB/(route.lstrip('/') or 'index.html')).resolve()
        if not path.is_relative_to(WEB) or not path.is_file() or path.suffix.lower() not in {'.js','.css','.html','.json','.svg','.woff2','.ico','.txt','.gz'}:return self.send({},404)
        kind={'.gz':'application/octet-stream','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'}.get(path.suffix,mimetypes.guess_type(str(path))[0] or 'application/octet-stream')
        self.send(path.read_bytes(),200,kind)
    def do_POST(self):
        if not self.safe() or self.headers.get('Origin')!=BASE or self.headers.get('X-xPL')!='local' or self.headers.get_content_type()!='application/json':return self.send({},403)
        try:
            length=int(self.headers.get('Content-Length',0))
            if length<=0 or length>1024*1024:return self.send({},413)
            data=json.loads(self.rfile.read(length))
            if self.path=='/api/relay/start' and data=={}:return self.send(relay_addon.status(start=True))
            if self.path=='/api/note' and isinstance(data,dict):
                return self.send(journal.mark(data['id'],data.get('label',''),data.get('place','')))
            if self.path=='/api/book' and isinstance(data,dict):
                s.save(STORE,data)
                return self.send({'ok':True})
            return self.send({},400)
        except Exception:return self.send({'error':'Daten konnten nicht aktualisiert werden. Der letzte Stand bleibt erhalten.'},502)
def is_running():
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({}),s.NoRedirect).open(BASE+'/api/health',timeout=.7) as r:return json.load(r).get('app')=='xPL Companion'
    except Exception:return False
def browser():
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
                      '--window-position=%s,%s'%(x+8,y+8),'--window-size=%s,%s'%(w-16,h-16),'--start-fullscreen'])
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
    if sys.platform=='win32':
        subprocess.Popen([sys.executable,'-B','-X','utf8',str(s.ROOT/'sight.py')],cwd=s.ROOT,creationflags=subprocess.CREATE_NO_WINDOW)
    server.timeout=3
    threading.Thread(target=poll,daemon=True).start()
    if '--serve' not in args and '--background' not in args:browser()
    print(BASE,flush=True)
    LAST=time.monotonic()
    while time.monotonic()-LAST<300 or '--serve' in args:server.handle_request()
    server.server_close()
if __name__=='__main__':
    try:main()
    except Exception:
        import traceback
        (s.DATA/'start-error.log').write_text(traceback.format_exc(),encoding='utf8')
        raise


