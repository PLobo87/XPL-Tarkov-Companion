import unittest,tempfile
from pathlib import Path
from unittest.mock import patch
import profiles as p
class Modes(unittest.TestCase):
    def test_isolation(self):
        old=p.journal.ROOT
        self.addCleanup(setattr,p.journal,'ROOT',old)
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            with patch.multiple(p,BASE=root,CONFIG=root/'modes.json',WEB=root/'dist',reader=None),patch.object(p,'start_reader'):
                p.bind('pvp')
                p.s.save(root/'notebook.json',dict(page='map'))
                p.update(dict(mode='pve'))
                self.assertEqual(p.active(),'pve')
                self.assertFalse((p.folder('pve')/'notebook.json').exists())
                self.assertEqual(p.journal.ROOT,p.folder('pve')/'raids')
                self.assertNotEqual(p.snapshot('pve','sight.json'),p.snapshot('pvp','sight.json'))
                when=p.config()['changes'][0][0]
                self.assertEqual(p.owner(p.config(),when),'pve')
                self.assertEqual(p.owner(p.config(),'2020'),'pvp')
                p.update(dict(mode='pvp'))
                self.assertEqual(p.s.read(root/'notebook.json',{}),dict(page='map'))
                with self.assertRaises(ValueError):p.folder('../')
                self.assertNotEqual(p.folder('season-1'),p.folder('pve'))
    def test_season_archives(self):
        self.addCleanup(setattr,p.journal,'ROOT',p.journal.ROOT)
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            with patch.multiple(p,BASE=root,CONFIG=root/'modes.json',WEB=root/'dist',reader=None),patch.object(p,'start_reader'):
                with self.assertRaises(ValueError):p.update(dict(mode='season-1'))
                p.s.save(p.CONFIG,dict(changes=[],currentSeason=2))
                p.update(dict(mode='season-2'))
                p.s.save(p.folder('season-2')/'notebook.json',dict(page='lager'))
                p.update(dict(mode='pvp'))
                p.s.save(p.CONFIG,dict(p.config(),currentSeason=3))
                p.update(dict(mode='season-3'))
                self.assertEqual(p.active(),'season-3')
                self.assertFalse((p.folder('season-3')/'notebook.json').exists())
                self.assertEqual(p.s.read(p.folder('season-2')/'notebook.json',{}),dict(page='lager'))
                for key in ['season-2','season-001','season-4/..','season-4']:
                    with self.assertRaises(ValueError):p.update(dict(mode=key))
    def test_running_scan_blocks_switch(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            with patch.multiple(p,BASE=root,CONFIG=root/'modes.json',WEB=root/'dist',reader=None),patch.object(p,'start_reader'):
                p.WEB.mkdir()
                p.s.save(p.WEB/'sight.json',dict(walk=dict(running=True),updated=p.time.time()))
                with self.assertRaises(ValueError):p.update(dict(mode='pve'))
                self.assertEqual(p.active(),'pvp')
