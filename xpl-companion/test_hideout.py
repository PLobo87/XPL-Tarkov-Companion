import unittest
from hideout_sync import Reader, active, heading

CAT = {'stations': [
    dict(key='m', en='Medstation', de='Medizinbereich', levels=[{}, {}, {}]),
    dict(key='g', en='Generator', de='Generator', levels=[{}, {}])
]}


class Frame:
    shape = (1080, 1920)

    def __getitem__(self, slices):
        return slices


class HideoutTest(unittest.TestCase):
    def test_expiry(self):
        key = '1796707130000'
        prefs = {'hideoutRequest': key}
        now = int(key) / 1000
        self.assertEqual(active(prefs, now + 1799), key)
        for invalid in [now - 1, now + 1800]:
            self.assertFalse(active(prefs, invalid))
        self.assertFalse(active({}, now))

    def test_current_only(self):
        self.assertEqual(heading(['Medstation', 'Current level 1'], CAT), ('m', 1))
        self.assertEqual(heading(['Medizinbereich Stufe 2'], CAT), ('m', 2))
        self.assertEqual(heading(['Generator', 'Nicht gebaut'], CAT), ('g', 0))
        for lines in (['Generator', 'Upgrade to level 2'], ['Generator Level 3'],
                      ['Medstation Level 1', 'Generator Level 2'], ['Requires Generator level 2']):
            self.assertIsNone(heading(lines, CAT))

    def test_repeated_heading_per_session(self):
        r = Reader(CAT)
        def scan(t, key='a', row='Generator Level 1'):
            return r.scan(Frame(), t, key, lambda _: [row])
        self.assertIsNone(scan(0))
        self.assertIsNone(scan(.3))
        self.assertEqual(scan(1), ('g', 1))
        self.assertIsNone(scan(2, 'b'))
        self.assertIsNone(scan(3, 'b', ''))
        self.assertIsNone(scan(4, 'b'))
        self.assertEqual(scan(5, 'b'), ('g', 1))

class AutoHideoutTest(unittest.TestCase):
    def test_idle_raid_and_control(self):
        from hideout_sync import automatic
        self.assertTrue(automatic({},False,False))
        for prefs,raid,busy in [({},True,False),({},False,True),({'hideoutAuto':False},False,False),({'sightPaused':True},False,False)]:
            self.assertFalse(automatic(prefs,raid,busy))

    def test_observe(self):
        import sight
        r=Reader(CAT)
        g=sight.np.zeros((1080,1920),dtype='uint8')
        calls=[]
        def sample(t,line):
            return r.observe(g,t,lambda image:calls.append(image.shape) or [line],sight.cv)
        self.assertIsNone(sample(0,'Generator Level 1'))
        self.assertIsNone(sample(.1,'Generator Level 1'))
        self.assertEqual(sample(.36,'Generator Level 1'),('g',1))
        self.assertIsNone(sample(.8,'Generator Level 1'))
        self.assertEqual(len(calls),2)
        g[:100,1400:]=255
        self.assertIsNone(sample(1.2,'Medstation Level 2'))
        self.assertEqual(sample(1.6,'Medstation Level 2'),('m',2))
        r.reset()
        self.assertIsNone(sample(2,'Requires Medstation Level 2'))
        self.assertIsNone(sample(2.4,'Craft Level 2'))
        self.assertEqual(len(calls),5)
