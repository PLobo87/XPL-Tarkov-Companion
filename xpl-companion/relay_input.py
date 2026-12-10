"""XPL Relay: explicit one-shot Gear scroll. Never click or inject keys."""
import ctypes as c, time, os
from ctypes import wintypes as wt
import numpy as np
u=c.WinDLL('user32',use_last_error=True)
u.WindowFromPoint.restype=c.c_void_p
u.GetForegroundWindow.restype=c.c_void_p
def thumb(g):
    h,w=g.shape; inner=min(w,round(h*16/9)); left=(w-inner)//2
    a,b=round(.073*h),round(.879*h);x=left+round(inner*.9906)
    lit=g[a:b,x-1:x+2].mean(axis=1)>146
    edges=np.flatnonzero(np.diff(np.r_[False,lit,False].astype(int))).reshape(-1,2)
    bars=[(i,j) for i,j in edges if .036*(b-a)<j-i<.46*(b-a)]
    if len(bars)!=1:return None
    i,j=bars[0]
    return round(1000*int(i)/max(1,int(b-a-j+i)))
def lab():
    import relay_addon
    if not relay_addon.enabled(os.environ.get('XPL_INPUT')):return False
    try:
        if not relay_addon.running():return True
    except (OSError,AttributeError):return False
    # A separately opened legacy lab may have an active emergency stop.
    try:
        with open(r'\\.\pipe\XPLRelayLab1','r+b',buffering=0) as pipe:
            pipe.write(b'status')
            msg=pipe.read(512).decode('utf8').lower()
            return bool(msg) and not any(x in msg for x in ('gestoppt','gesperrt','test läuft','f8 einmalig'))
    except OSError:return False
def cursor():
    p=wt.POINT()
    return (p.x,p.y) if u.GetCursorPos(c.byref(p)) else None
def abort():
    return any(u.GetAsyncKeyState(k)&0x8000 for k in (1,2,4,16,17,18,27))
class Wheel:
    def __init__(self,data,old):
        self.data=data;self.key=old;self.running=False;self.pos=None
        if data.get('wheel',{}).get('running'):self.stop('Neustart · erneut starten')
    def report(self,msg):
        self.data['wheel']=dict(id=self.key,running=self.running,message=msg,steps=getattr(self,'steps',0))
    def stop(self,msg):
        self.running=False;self.report(msg)
    def check(self,prefs,hwnd):
        key=prefs.get('relayRun','')
        if key and key!=self.key:
            self.key=key
            if not (isinstance(key,str) and key.isdigit() and len(key)==13 and 0<=time.time()-int(key)/1000<12):return
            self.start=time.monotonic();self.running=True;self.pos=None;self.bound=None
            self.steps=0;self.down=False;self.before=None;self.delta=0;self.missed=0
            self.report('Warte auf Tarkov · Gear öffnen')
        if not self.running:return
        if prefs.get('syncRequest')!=self.key or key!=self.key or prefs.get('sightPaused') or abort():return self.stop('Angehalten')
        if self.bound and hwnd!=self.bound:return self.stop('Fenster gewechselt')
        if self.pos and cursor()!=self.pos:return self.stop('Maus bewegt')
        if time.monotonic()-self.start>(150 if self.bound else 30):return self.stop('Zeitlimit erreicht')
        if self.bound and time.monotonic()-self.sent>9:return self.stop('Kein frisches Bild')
    def step(self,hwnd,g,gear,prefs):
        self.check(prefs,hwnd)
        if not self.running:return
        bar=thumb(g) if gear else None
        if bar is None:
            if self.bound:self.stop('Lager nicht mehr sicher sichtbar')
            return
        if self.steps>=64:return self.stop('Schrittlimit erreicht')
        if self.before is not None:
            move=(bar-self.before)*(1 if self.down else -1)
            if move<0:return self.stop('Unerwartete Scrollrichtung')
            if move==0 and not (not self.down and bar<=6):return self.stop('Keine Bewegung am Scrollbalken')
            self.delta=max(1,move/self.ticks)
        if bar<=6:self.down=True
        if bar>=994 and self.down:return self.stop('Lagerende erreicht · Sichtungen prüfen')
        if not lab():return self.stop('Relay ausgeschaltet oder gesperrt')
        if not hwnd or u.GetForegroundWindow()!=hwnd or abort():return self.stop('Fokus oder Eingabe')
        win=c.c_void_p(hwnd);r=wt.RECT()
        if not u.GetClientRect(win,c.byref(r)) or (r.bottom,r.right)!=g.shape:return self.stop('Fenstergröße prüfen')
        if not self.pos:
            p=wt.POINT(round(r.right*.5+min(r.right,r.bottom*16/9)*.462),round(r.bottom*.54))
            if not u.ClientToScreen(win,c.byref(p)) or u.WindowFromPoint(p)!=hwnd:return self.stop('Lager verdeckt')
            self.pos=(p.x,p.y);u.SetCursorPos(*self.pos)
            time.sleep(.15)
        if cursor()!=self.pos or abort() or u.WindowFromPoint(wt.POINT(*self.pos))!=hwnd or u.GetForegroundWindow()!=hwnd:return self.stop('Fokus oder Maus geändert')
        self.bound=hwnd;self.before=bar;self.sent=time.monotonic()
        self.ticks=max(1,min(5,int(55/self.delta))) if self.delta else 1
        for j in range(self.ticks):
            if not lab() or abort() or u.GetForegroundWindow()!=hwnd or cursor()!=self.pos or u.WindowFromPoint(wt.POINT(*self.pos))!=hwnd:return self.stop('Fokus oder Maus geändert')
            u.mouse_event(0x0800,0,0,-120 if self.down else 120,0)
            time.sleep(.095)
        self.steps+=1
        self.report(('Lese Lager · ' if self.down else 'Zum Anfang · ')+str(round(bar/10))+' %')
