"""Offline tests. No game capture, input, or access to personal session logs."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import unittest
import sight as s

class AdaptiveTests(unittest.TestCase):
    def setUp(self):
        self.pace=s.ScanPace()
        self.img=s.np.zeros((540,960),s.np.uint8)

    def inspect(self,t,raid=False,manual=False,scrolling=False):
        return self.pace.inspect(None,self.img,t,raid,manual,scrolling)

    def test_quick_pages_and_unchanged_page(self):
        with patch.object(s,'ocr',return_value=['DAILY TASKS']):
            self.assertTrue(self.inspect(0))
            self.img[150:185,340:500]=255
            self.assertFalse(self.inspect(.35))
            self.assertTrue(self.inspect(.70))
            self.assertFalse(self.inspect(4))
            self.img[210:245,340:500]=255
            self.assertTrue(self.inspect(4.35))

    def test_three_short_pages_with_real_ocr(self):
        api=s.engine()
        img=s.np.zeros((1440,3440),s.np.uint8)
        for i,name in enumerate(('Matches','Screwdriver','Salewa')):
            img.fill(0)
            for j,line in enumerate(('DAILY TASKS',f'Find in raid {name} 1/2')):
                s.cv.putText(img,line,(760,77+300*j),s.cv.FONT_HERSHEY_SIMPLEX,1.15,245,2,s.cv.LINE_AA)
            self.assertTrue(self.pace.inspect(api,img,i*.7,False,False,False))
            found=s.analyze(api,img,self.pace.header)
            self.assertEqual([x['name'] for x in found['tasks']],[name])
        self.assertFalse(self.pace.inspect(api,img,4,False,False,False))

    def test_switch_from_inferred_tasks_and_back(self):
        with patch.object(s,'ocr',side_effect=[['GEAR TASKS'],['STASH'],['QUESTS']]):
            self.assertTrue(self.inspect(0))
            self.pace.mode='Aufgaben'
            self.img[150:180,200:280]=255
            self.assertTrue(self.inspect(.7))
            self.img[:50]=255
            self.assertTrue(self.inspect(1.05))
            self.assertEqual(self.pace.header,'Inventar')
            self.img[:50]=0
            self.assertTrue(self.inspect(1.4))

    def test_raid_movement_and_loot(self):
        with patch.object(s,'ocr',side_effect=[[],['TASKS'],['GEAR LOOT'],[]]) as read:
            for i,t in enumerate((0,.35,.7,1.05,1.4,1.75,2.1,2.45)):
                self.img[:]=i*30
                self.assertFalse(self.inspect(t,True))
            self.assertEqual(read.call_count,2)
            self.img[:]=0
            self.assertTrue(self.inspect(2.8,True))
            self.img[:]=200
            self.assertFalse(self.inspect(3.15,True))
            self.assertFalse(self.pace.header)

    def test_inventory_and_manual_scroll(self):
        with patch.object(s,'ocr',return_value=['STASH']):
            self.assertTrue(self.inspect(0))
            self.img[200:300]=255
            self.assertFalse(self.inspect(1))
            self.assertTrue(self.inspect(2.6))
            self.assertFalse(self.inspect(3,False,True,True))
            self.assertTrue(self.inspect(3.5,False,True,True))

    def test_raid_never_ingests_stash_or_quest(self):
        samples=[]
        with patch.object(s,'ocr',side_effect=[['STASH SEARCH'],['Matches'],['Salewa']]):
            found=s.analyze(None,self.img,'Inventar',samples,raid=True)
        self.assertEqual(found['other'],{'Salewa':1})
        self.assertEqual(found['side'],'Beute')
        self.assertEqual(found['tasks'],[])
        self.assertEqual(samples,[])

    def test_raid_log_lifecycle(self):
        with TemporaryDirectory() as root:
            phase=s.RaidState(Path(root))
            self.assertFalse(phase.poll(0))
            path=Path(root)/'log_test'/'demo application_000.log'
            path.parent.mkdir()
            path.write_bytes(b'0|application|GameSpawn:1\n')
            self.assertTrue(phase.poll(16))
            self.assertTrue(phase.poll(17))
            with path.open('ab') as f:f.write(b'0|application|CompleteSelected')
            self.assertTrue(phase.poll(18))
            with path.open('ab') as f:f.write(b'Profile ok\n')
            self.assertFalse(phase.poll(19))
            path.write_bytes(b'0|application|GameStarted:1\n')
            self.assertTrue(phase.poll(20))
            with path.open('ab') as f:f.write(b'0|application|Matching with group id: demo\n')
            self.assertFalse(phase.poll(21))

if __name__=='__main__':unittest.main()
