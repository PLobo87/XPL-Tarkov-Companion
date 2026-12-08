"""Optional, bounded local archive of the foreground game's raid frames."""
from collections import deque
from datetime import datetime
from pathlib import Path
import os
import queue
import re
import threading

KEY = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{3}')
PHOTO = re.compile(r'xpl-[0-9]{8}-[0-9]{6}-[0-9]{6}-(raid|ocr)\.jpg')
LIMIT = 1_000_000_000

def mode(prefs):
    value = prefs.get('raidTrail')
    return value if value in ('raid', 'ocr') and not prefs.get('sightPaused') else 'off'

def linked(p):
    return p.is_symlink() or os.path.isjunction(p)

class Archive:
    def __init__(self, root, limit=LIMIT):
        self.root, self.limit = Path(root), limit
        self.files = None
        self.used = 0

    def index(self):
        rows = []
        for folder in self.root.iterdir():
            if not KEY.fullmatch(folder.name) or linked(folder) or not folder.is_dir():
                continue
            for f in folder.iterdir():
                if PHOTO.fullmatch(f.name) and not linked(f) and f.is_file():
                    rows.append((f, f.stat().st_size))
        self.files = deque(sorted(rows, key=lambda row: row[0].name))
        self.used = sum(n for _, n in rows)

    def store(self, key, name, payload):
        if not KEY.fullmatch(key) or not PHOTO.fullmatch(name) or not 0 < len(payload) <= self.limit:
            raise ValueError('Invalid photo')
        folder = self.root / key
        if linked(self.root.parent) or linked(self.root) or linked(folder):
            raise ValueError('Linked archive')
        folder.mkdir(parents=True, exist_ok=True)
        if self.files is None:
            self.index()
        target = folder / name
        if target.exists() or linked(target):
            raise FileExistsError(name)
        while self.used + len(payload) > self.limit:
            old, size = self.files[0]
            if linked(old.parent) or linked(old):
                raise ValueError('Linked photo')
            old.unlink(missing_ok=True)
            self.files.popleft()
            self.used -= size
        with target.open('xb') as f:
            try:
                f.write(payload)
            except OSError:
                self.files = None
                raise
        self.files.append((target, len(payload)))
        self.used += len(payload)
        return target

class Recorder:
    """One encoder, one pending photo. A slow disk never stalls the observer."""
    def __init__(self, root, cv, allowed):
        self.archive = Archive(root)
        self.cv, self.allowed = cv, allowed
        self.pending = queue.Queue(1)
        self.worker = None
        self.armed = None
        self.last = float('-inf')
        self.saved = self.dropped = 0
        self.error = False

    def configure(self, prefs, key):
        selected = mode(prefs)
        armed = (key, selected) if key and selected != 'off' else None
        if self.armed != armed:
            self.armed = armed
            self.last = float('-inf')

    def frame(self, raw):
        armed = self.armed
        if not armed:
            return None
        h, w = raw.shape[:2]
        factor = min(1600 / w, 900 / h, 1)
        stamp = datetime.now()
        try:
            image = self.cv.resize(raw, (max(1, round(w * factor)), max(1, round(h * factor))))
        except (MemoryError, self.cv.error):
            self.error = True
            self.dropped += 1
            return None
        return armed, stamp, image

    def offer(self, frame, tick, full):
        if not frame or not self.armed or frame[0] != self.armed:
            return
        if not full and (self.armed[1] != 'raid' or tick - self.last < 5):
            return
        if self.worker is None:
            self.worker = threading.Thread(target=self.write, daemon=True, name='RaidTrail')
            self.worker.start()
        try:
            self.pending.put_nowait((frame, full))
            self.last = tick
        except queue.Full:
            self.dropped += 1

    def write(self):
        while True:
            (armed, stamp, image), full = self.pending.get()
            try:
                if armed != self.armed:
                    continue
                cv = self.cv
                ok, jpg = cv.imencode('.jpg', image, [cv.IMWRITE_JPEG_QUALITY, 78])
                if not ok:
                    raise ValueError('JPEG')
                if armed != self.armed or not self.allowed(armed):
                    continue
                name = stamp.strftime('xpl-%Y%m%d-%H%M%S-%f-') + ('ocr' if full else 'raid') + '.jpg'
                self.archive.store(armed[0], name, jpg.tobytes())
                self.saved += 1
                self.error = False
            except Exception:
                self.error = True
                self.dropped += 1
                self.archive.files = None
            finally:
                del image
                self.pending.task_done()

    def status(self):
        return dict(mode=self.armed[1] if self.armed else 'off', saved=self.saved,
                    dropped=self.dropped, error=self.error,
                    used=self.archive.used if self.archive.files is not None else None)
