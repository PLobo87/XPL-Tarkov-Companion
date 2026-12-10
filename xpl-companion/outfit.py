"""One opt-in game-window portrait per profile. No full frames written."""
import time,os,sys,subprocess,re,base64,threading,ctypes
import profiles as pf
import sources as s
def path(mode):
    pf.folder(mode)
    return pf.WEB/('outfit-'+mode+'.json')
def bounds(w,h,mode):
    if mode not in ('pvp','pve') or h<700 or w/h<1.38:return None
    x=w/2-(.38*h if mode=='pve' else 0)
    return tuple(round(v) for v in (x-.163*h,.204*h,x+.163*h,.618*h))
def eligible(book,state,now):
    return bool(book.get('characterSync') and not book.get('sightPaused') and
        not state.get('inRaid',True) and 0<=now-state.get('updated',0)<14)
def clean(t):
    return re.sub('[^A-Z]','',t.upper().replace('Ä','A'))
def is_menu(title):
    return any(s in clean(title) for s in ('SELECTPROFILEANDMODE','PROFILUNDMODUSWAHLEN','PROFILUNDSPIELMODUSWAHLEN','PROFILUNDMODUSAUSWAHLEN','PROFILUNDSPIELMODUSAUSWAHLEN'))
def matches(title,label,mode):
    return mode in ('pvp','pve') and is_menu(title) and mode.upper()+'ZONE' in clean(label) and 'SEASON' not in clean(label)
def suggestion(labels):
    candidates=[]
    for mode,label in labels.items():
        words=set(re.findall('[A-Z]+',label.upper()))
        if mode in ('pve','pvp') and mode.upper()+'ZONE' in clean(label) and words.intersection({'ACTIVE','AKTIV','SELECTED','AUSGEWÄHLT','CURRENT'}) and not words.intersection({'NOT','NICHT','LOCKED','GESPERRT','SEASON','SAISON'}):
            candidates.append(mode)
    return candidates[0] if len(candidates)==1 else None
def extract(raw,mode,read,notify=None):
    h,w=raw.shape[:2]
    region=bounds(w,h,mode)
    if not region:return
    l,t,r,b=region
    title=read(raw[round(.026*h):round(.087*h),round(w/2-.28*h):round(w/2+.28*h)])
    if not is_menu(title):return
    if notify:
        labels={}
        for candidate in ('pve','pvp'):
            left,_,right,_=bounds(w,h,candidate)
            labels[candidate]=read(raw[round(.101*h):round(.197*h),left:right])
        chosen=suggestion(labels)
        if chosen:notify(chosen)
        if chosen and chosen!=mode:return
    label=read(raw[round(.134*h):round(.177*h),l+round(.05*h):r])
    if not matches(title,label,mode):return
    return raw[t:b,l:r,:3].copy()
def launch():
    if sys.platform=='win32':
        return subprocess.Popen([sys.executable,'-B',str(s.ROOT/'outfit.py')],cwd=s.ROOT,creationflags=subprocess.CREATE_NO_WINDOW)
def run():
    import app
    mutex=ctypes.windll.kernel32.CreateMutexW(None,False,'Local\\XplOutfitWindow')
    if not mutex or ctypes.windll.kernel32.GetLastError()==183:return
    reader=cap=bound=None
    def allowed(mode):
        book=s.read(pf.folder(mode)/'notebook.json',{})
        return eligible(book,s.read(pf.snapshot(mode,'sight.json'),{}),time.time()) and pf.active()==mode
    def start(hwnd,mode):
        capture=obs.WindowsCapture(window_hwnd=hwnd,cursor_capture=False,minimum_update_interval=1800)
        def read(img):
            g=obs.cv.cvtColor(img,obs.cv.COLOR_BGRA2GRAY)
            return ' '.join(obs.ocr(reader,g,1.3))
        @capture.event
        def on_frame_arrived(frame,capture_control):
            if obs.game()!=hwnd or not allowed(mode):return
            def notify(chosen):
                if allowed(mode):s.save(pf.WEB/'outfit-hint.json',dict(at=time.time(),source=mode,mode=chosen))
            tile=extract(frame.frame_buffer,mode,read,notify)
            if tile is None or tile.std()<16:return
            tile=obs.cv.resize(tile,(350,445),interpolation=obs.cv.INTER_AREA)
            ok,buf=obs.cv.imencode('.jpg',tile,[obs.cv.IMWRITE_JPEG_QUALITY,90])
            if ok and obs.game()==hwnd and allowed(mode):
                s.save(path(mode),dict(at=time.time(),jpg=base64.b64encode(buf).decode('ascii')))
        @capture.event
        def on_closed():pass
        return capture.start_free_threaded()
    while not app.relay_addon.stopping() and app.is_running():
        mode=pf.active()
        prefs=s.read(pf.folder(mode)/'notebook.json',{})
        if prefs.get('characterClear') and path(mode).exists() and path(mode).stat().st_mtime*1000<=prefs['characterClear']:
            path(mode).unlink(missing_ok=True)
        desired=None
        if allowed(mode):
            import sight as obs
            hwnd=obs.game()
            if hwnd:desired=(hwnd,mode)
        if cap and (desired!=bound or cap.is_finished()):
            if not cap.is_finished():cap.stop()
            cap=bound=None
        if desired and not cap:
            if reader is None:reader=obs.engine()
            try:cap=start(*desired);bound=desired
            except Exception:pass
        time.sleep(2)
    if cap and not cap.is_finished():cap.stop()
if __name__=='__main__':run()
