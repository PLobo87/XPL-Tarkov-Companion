from pathlib import Path
import ctypes
import subprocess
import threading
import time

EXE = Path(__file__).resolve().parent.parent / 'xpl-relay' / 'XPLRelay.exe'
_lock = threading.Lock()
_pending = 0.0

def running():
    # Checking the mutex leaves the single lab pipe free for the scroll worker.
    kernel = ctypes.WinDLL('kernel32', use_last_error=True)
    kernel.OpenMutexW.restype = ctypes.c_void_p
    handle = kernel.OpenMutexW(0x100000, False, r'Local\XPLRelayLab1')
    if handle:
        kernel.CloseHandle(ctypes.c_void_p(handle))
        return True
    if ctypes.get_last_error() != 2:
        raise ctypes.WinError(ctypes.get_last_error())
    return False

def status(start=False):
    global _pending
    with _lock:
        try:
            if running():
                _pending = 0
                return {'state':'running'}
            if not EXE.is_file():
                return {'state':'missing'}
            if time.monotonic() < _pending:
                return {'state':'starting'}
            if start:
                subprocess.Popen([str(EXE)], cwd=EXE.parent)
                _pending = time.monotonic() + 5
                return {'state':'starting'}
            return {'state':'off'}
        except (OSError, AttributeError):
            return {'state':'error'}
