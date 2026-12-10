"""Session-only consent for Companion input. The standalone lab remains independent."""
import ctypes
import threading
import os

_lock=threading.Lock()
_event=None
def event_name():
    return 'Local\\XPLCompanionInput-'+str(os.getpid())

def kernel():
    k=ctypes.WinDLL('kernel32',use_last_error=True)
    k.CreateEventW.restype=k.OpenEventW.restype=ctypes.c_void_p
    return k

def enabled(name):
    if not name:return False
    try:
        k=kernel()
        handle=k.OpenEventW(0x100000,False,name)
        if not handle:return False
        try:return k.WaitForSingleObject(ctypes.c_void_p(handle),0)==0
        finally:k.CloseHandle(ctypes.c_void_p(handle))
    except (OSError,AttributeError):return False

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


def status(start=False,stop=False):
    global _event
    with _lock:
        try:
            if start or stop:
                k=kernel()
                if not _event:_event=k.CreateEventW(None,True,False,event_name())
                if not _event:return {'state':'error'}
                op=k.ResetEvent if stop else k.SetEvent
                if not op(ctypes.c_void_p(_event)):return {'state':'error'}
            return {'state':'running' if enabled(event_name()) else 'off'}
        except (OSError,AttributeError):return {'state':'error'}

# Each service instance signals only its own children, even on a fast restart.
def create_shutdown_signal():
    name=event_name()+'-Shutdown'
    handle=kernel().CreateEventW(None,True,False,name)
    if not handle:raise ctypes.WinError(ctypes.get_last_error())
    os.environ['XPL_STOP_EVENT']=name
    return handle

def signal_shutdown(handle):
    if handle:kernel().SetEvent(ctypes.c_void_p(handle))

def stopping():
    return enabled(os.environ.get('XPL_STOP_EVENT'))
