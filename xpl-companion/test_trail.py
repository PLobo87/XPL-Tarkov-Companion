"""Offline checks for local screenshots. No live capture or player data."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import sight as s
import raid_trail as t

KEY = '2000-01-01_12-00-00-123'
NEXT = '2000-01-01_13-00-00-000'
def name(n):
    return f'xpl-20000101-120100-{n:06}-raid.jpg'

class TrailTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / 'raid-trail'
        self.r = t.Recorder(self.root, s.cv, lambda armed: True)
        self.img = s.np.full((540, 1720, 4), (120, 55, 144, 255), s.np.uint8)

    def send(self, tick, full=False):
        self.r.offer(self.r.frame(self.img), tick, full)
        self.r.pending.join()

    def test_rotation(self):
        a = t.Archive(self.root, 10)
        first = a.store(KEY, name(1), b'12345')
        note = first.parent / 'note.json'
        other = first.parent / 'private.jpg'
        for f in [note,other]:f.write_bytes(b'keep')
        a.store(KEY, name(2), b'12345')
        a = t.Archive(self.root, 10)
        a.store(NEXT, name(3), b'1234')
        self.assertFalse(first.exists())
        self.assertEqual(a.used, 9)
        for f in [note,other]:self.assertEqual(f.read_bytes(),b'keep')
        for key, path in [('../',name(1)),(NEXT,'../private.jpg'), (KEY,'private.jpg')]:
            with self.assertRaises(ValueError):a.store(key,path,b'12')
        with self.assertRaises(ValueError):a.store(KEY,name(1),b'1'*11)
        self.assertEqual(a.used,9)

    def test_no_capture_outside_active_raid(self):
        for prefs, key in [({}, KEY), ({'raidTrail':'raid'},None),
                           ({'sightPaused':True,'raidTrail':'raid'},KEY),
                           ({'raidTrail':'unexpected'},KEY)]:
            self.r.configure(prefs,key)
            self.assertIsNone(self.r.frame(self.img))
        self.assertFalse(self.root.exists())

    def test_jpeg_and_interval(self):
        self.r.configure({'raidTrail':'raid'},KEY)
        for now in [0,1,4.99,5]:self.send(now)
        self.send(6,True)
        self.assertEqual(self.r.saved,3)
        files=list((self.root/KEY).glob('*-ocr.jpg'))
        self.assertEqual(len(files),1)
        decoded=s.cv.imdecode(s.np.frombuffer(files[0].read_bytes(),dtype=s.np.uint8),1)
        self.assertEqual(decoded.shape,(502,1600,3))
        self.assertLess(abs(int(decoded[0,0,2])-144),5)

    def test_ocr_only_and_late_pause(self):
        self.r.configure({'raidTrail':'ocr'},KEY)
        self.send(1)
        self.assertFalse(self.root.exists())
        self.send(2,True)
        self.r.allowed=lambda armed:False
        self.send(4,True)
        self.assertEqual(self.r.saved,1)
        old=self.r.frame(self.img)
        self.r.configure({'raidTrail':'ocr'},NEXT)
        self.r.allowed=lambda armed:True
        self.r.offer(old,6,True)
        self.r.pending.join()
        self.assertEqual(self.r.saved,1)

    def test_log_key_and_end(self):
        file=self.root.parent/'log_test'/'demo application_000.log'
        file.parent.mkdir()
        file.write_bytes(b'2000-01-01 12:00:00.123|application|Matching with group id: demo\n0|application|GameStarted:1\n')
        phase=s.RaidState(self.root.parent)
        self.assertTrue(phase.poll(1))
        self.assertEqual(phase.key,KEY)
        with file.open('ab') as f:f.write(b'0|application|CompleteSelectedProfile ok\n')
        self.assertFalse(phase.poll(2))
        self.assertIsNone(phase.key)

if __name__=='__main__':unittest.main()
