"""Opt-in local Codex usage meter. No chat, API keys or credential files."""
import json,threading,subprocess,sys,os,time,shutil,math
from pathlib import Path
import sources as s
OUT=s.ROOT/'dist'/'codex-window.json'
FLAG=s.DATA/'codex-meter.json'
def windows(response):
    groups=response.get('rateLimitsByLimitId') or {}
    limits=groups.get('codex') if groups else response.get('rateLimits')
    rows=[]
    for field in ('primary','secondary'):
        w=(limits or {}).get(field) or {}
        v,m,t=(w.get(k) for k in ('usedPercent','windowDurationMins','resetsAt'))
        if type(v) not in (int,float) or not math.isfinite(v):continue
        rows.append(dict(left=max(0,min(100,100-v)),minutes=m if type(m)==int else None,reset=t if type(t)==int else None))
    return rows
def query():
    exe=shutil.which('codex.exe')
    if not exe:
        ps=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
        root=subprocess.check_output([str(ps),'-NoProfile','-NonInteractive','-Command','(Get-AppxPackage OpenAI.Codex | Select-Object -First 1).InstallLocation'],timeout=8,creationflags=subprocess.CREATE_NO_WINDOW,text=True).strip()
        if root and Path(root).is_absolute():exe=str(Path(root)/'app/resources/codex.exe')
    if not exe:raise RuntimeError('Codex fehlt')
    p=subprocess.Popen([exe,'app-server','--listen','stdio://'],cwd=Path(exe).parent,
        stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
        creationflags=subprocess.CREATE_NO_WINDOW,text=True,encoding='utf-8')
    timeout=threading.Timer(20,p.kill)
    timeout.start()
    try:
        def send(**v):
            p.stdin.write(json.dumps(v)+'\n');p.stdin.flush()
        def receive(i):
            for line in p.stdout:
                msg=json.loads(line)
                if msg.get('id')==i and 'method' not in msg:return msg.get('result') or {}
            raise RuntimeError('Keine Antwort')
        send(method='initialize',id=1,params=dict(clientInfo=dict(name='xpl_meter',title='XPL Kontingent',version='1.0')))
        receive(1)
        send(method='initialized')
        send(method='account/rateLimits/read',id=2)
        return windows(receive(2))
    finally:
        timeout.cancel()
        p.stdin.close()
        try:p.wait(timeout=2)
        except subprocess.TimeoutExpired:p.kill();p.wait()
        p.stdout.close()
def launch():
    if sys.platform=='win32' and s.read(FLAG,{}).get('enabled'):
        return subprocess.Popen([sys.executable,'-B',str(Path(__file__).resolve())],cwd=s.ROOT,creationflags=subprocess.CREATE_NO_WINDOW)
def monitor():
    import ctypes,app
    mutex=ctypes.windll.kernel32.CreateMutexW(None,False,'Local\\XplCodexUsageMeter')
    if not mutex or ctypes.windll.kernel32.GetLastError()==183:return
    while s.read(FLAG,{}).get('enabled'):
        try:rows=query()
        except Exception:rows=[]
        s.save(OUT,dict(at=int(time.time()),windows=rows))
        for _ in range(30):
            for _ in range(10):
                time.sleep(1)
                if app.relay_addon.stopping():return
            if not app.is_running() or not s.read(FLAG,{}).get('enabled'):return
if __name__=='__main__':monitor()
