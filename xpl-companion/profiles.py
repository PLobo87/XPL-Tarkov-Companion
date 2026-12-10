"""Local profile selection. Existing files always belong to regular PvP."""
import os, time, subprocess, sys
from datetime import datetime
import sources as s
import relay_addon
import journal
BASE=s.DATA
CONFIG=BASE/'modes.json'
MODES=('pvp','pve','season-1')
WEB=s.ROOT/'dist'
reader=drone=None
def config():
    return s.read(CONFIG,{'changes':[],'drone':False,'key':'F9'})
def active():
    return owner(config(),'9999')
def owner(cfg,date):
    for when,mode in reversed(cfg['changes']):
        if date>=when:return mode
    return 'pvp'
def season(cfg):
    value=cfg.get('currentSeason')
    return 'season-'+str(value) if type(value) is int and 1<=value<=999 else None
def folder(mode):
    import re
    if not isinstance(mode,str) or (mode not in MODES and not re.fullmatch(r'season-[1-9][0-9]{0,2}',mode)):raise ValueError('Profil')
    return BASE if mode=='pvp' else BASE/'profiles'/mode
def snapshot(mode,name):
    return (WEB if mode=='pvp' else folder(mode))/name
def bind(mode):
    journal.ROOT=folder(mode)/'raids'
    journal.ROOT.mkdir(parents=True,exist_ok=True)
def spawn(script,mode):
    return subprocess.Popen([sys.executable,'-B','-X','utf8',str(s.ROOT/script)],cwd=s.ROOT,
        env=dict(os.environ,XPL_MODE=mode,XPL_INPUT=relay_addon.event_name()),creationflags=subprocess.CREATE_NO_WINDOW)
def start_reader():
    global reader
    if sys.platform=='win32':reader=spawn('sight.py',active())
def launch():
    global drone
    if sys.platform=='win32' and (not drone or drone.poll()!=None):drone=spawn('drone.py',active())
def info():
    cfg=config()
    return dict(mode=active(),currentSeason=season(cfg),drone=cfg.get('drone',False),key=cfg.get('key','F9'),
        running=drone is not None and drone.poll() is None,
        status=s.read(BASE/'drone-status.json',{}),cards=cfg.get('cards',{}))
def update(data):
    global reader
    cfg=config()
    old=active()
    mode=data.get('mode',old)
    folder(mode)
    if mode!=old:
        if mode.startswith('season-') and mode!=season(cfg):raise ValueError('Diese Saison ist archiviert')
        state=s.read(snapshot(old,'sight.json'),{})
        if state.get('inRaid') and time.time()-state.get('updated',0)<15:raise ValueError('Wechsel erst nach dem Raid')
        if any((state.get(k) or {}).get('active') or (state.get(k) or {}).get('running') for k in ('walk','wheel','stockSync')) and time.time()-state.get('updated',0)<15:raise ValueError('Zuerst den Scan beenden')
        bind(mode)
        cfg['changes'].append([datetime.now().isoformat(timespec='milliseconds'),mode])
    if 'card' in data:
        c=data['card']
        cfg.setdefault('cards',{})[mode]=dict(name=str(c['name'])[:22],level=max(0,min(999,int(c['level']))),style=int(c['style'])%4)
    if 'key' in data and data['key'] in ('F6','F7','F9','F10','F12'):cfg['key']=data['key']
    if 'drone' in data:cfg['drone']=data['drone'] is True
    s.save(CONFIG,cfg)
    if mode!=old:
        if reader and reader.poll()==None:
            reader.terminate()
            reader.wait(timeout=4)
        start_reader()
    if cfg.get('drone'):launch()
    return info()
