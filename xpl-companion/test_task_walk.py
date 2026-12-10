import unittest
import sight
from task_walk import snapshot, clean_title, checked_progress, centers, Walk
class Tests(unittest.TestCase):
    def test_digits(self):
        from task_walk import read_percent
        image=sight.np.zeros((42,200),dtype='uint8')
        image[6:30,73:89]=180;image[6:30,93:114]=180
        bar=sight.np.zeros((11,225));bar[:,:14]=100
        ocr=iter(['65%','6'])
        self.assertEqual(read_percent(image,bar,lambda x:next(ocr),sight.cv),6)
        self.assertIsNone(checked_progress('0%',bar[:,:0]))
    def test_prior_is_explicit(self):
        from task_walk import keep_previous
        rows=[dict(type='Side',quest='Demo')]
        keep_previous(rows,dict(at=5,rows=[dict(type='Side',quest='Demo',progress=0)]))
        self.assertEqual(rows[0]['previousProgress'],0)
        self.assertNotIn('progress',rows[0])
    def test_stale_save(self):
        from app import protect_roster
        latest=dict(taskRoster=dict(at=20,rows=[]),taskFacts=[])
        old=dict(taskRoster=dict(at=10),taskFacts=[dict(name='manual')],map='woods')
        fixed=protect_roster(old,latest)
        self.assertEqual(fixed['taskRoster']['at'],20)
        self.assertEqual(fixed['map'],'woods')
        self.assertEqual(fixed['taskFacts'],old['taskFacts'])
    def test_title(self):
        self.assertEqual(clean_title('Tour po','Story'),'Tour')
        self.assertEqual(clean_title('Rough Tarkav','Side'),'Rough Tarkov')
    def test_percent(self):
        bar=sight.np.zeros((10,225));bar[:,:14]=100
        self.assertEqual(checked_progress('6%',bar),6)
        self.assertIsNone(checked_progress('65%',bar))
    def test_bands(self):
        self.assertEqual(centers([0]*3+[1]*15+[0]*60+[1]*15),[10,85])
    def test_no_stale_daily(self):
        old={'taskFacts':[dict(snapshot=True,quest='Tour',at=5),dict(snapshot=True,quest='Old',until=3,at=1)]}
        out=snapshot(old,[dict(type='Story',quest='Tour')],20,'test')
        self.assertEqual(len(out['taskFacts']),1)
        self.assertEqual(out['taskFacts'][0]['observedAt'],5)
    def test_no_replay(self):
        data={};prefs={'taskWalk':'1234567890123'}
        w=Walk(data,object(),lambda *a:prefs,None)
        w.check(prefs,None)
        self.assertFalse(w.active)
