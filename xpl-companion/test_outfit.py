import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'vendor'))
import numpy as np
from outfit import eligible,bounds,extract,matches
class Outfit(unittest.TestCase):
    def test_scoped(self):
        for w,h in [(1920,1080),(3440,1440),(2560,1440)]:
            p=bounds(w,h,'pve');q=bounds(w,h,'pvp')
            self.assertTrue(0<p[0]<p[2]<q[0]<q[2]<w)
            self.assertLess(q[3],.623*h)
        self.assertIsNone(bounds(1920,1080,'season-1'))
    def test_checks(self):
        state=dict(updated=100,inRaid=False)
        self.assertFalse(eligible({},state,100))
        b=dict(characterSync=True)
        self.assertTrue(eligible(b,state,100))
        self.assertFalse(eligible(b,dict(state,inRaid=True),100))
        self.assertFalse(eligible(b,state,116))
        self.assertFalse(eligible(dict(b,sightPaused=True),state,100))
    def test_region(self):
        frame=np.zeros((1080,1920,4),dtype='uint8')
        for label in ('PvE Zone','PvP Season',''):
            self.assertFalse(matches('SELECT PROFILE AND MODE',label,'pvp'))
        self.assertIsNone(extract(frame,'pvp',lambda _: 'inventory'))
        labels=iter(['SELECT PROFILE AND MODE','PvP Zone'])
        tile=extract(frame,'pvp',lambda _:next(labels))
        self.assertEqual(tile.shape,(447,352,3))
    def test_explicit_mode_only(self):
        from outfit import suggestion
        self.assertIsNone(suggestion({'pvp':'PvP Zone','pve':'PvE Zone'}))
        self.assertIsNone(suggestion({'pvp':'PvP Zone active','pve':'PvE Zone aktiv'}))
        self.assertIsNone(suggestion({'pvp':'PvP Zone NICHT AKTIV'}))
        self.assertEqual(suggestion({'pvp':'PvP Zone','pve':'PvE Zone aktiv'}),'pve')
    def test_german_selection(self):
        frame=np.zeros((1080,1920,4),dtype='uint8')
        for title in ['Profil und Modus auswählen','PROFIL UND SPIELMODUS WÄHLEN']:
            for mode in ['pve','pvp']:
                labels=iter([title,mode+'-Zone'])
                self.assertEqual(extract(frame,mode,lambda _:next(labels)).shape,(447,352,3))
        labels=iter(['Profil und Modus auswählen','PvE Zone aktiv','PvP Zone'])
        hints=[]
        self.assertIsNone(extract(frame,'pvp',lambda _:next(labels),hints.append))
        self.assertEqual(hints,['pve'])
