import unittest
from unittest.mock import patch
import relay_addon as addon

class RelayTests(unittest.TestCase):
    def setUp(self):
        self.addCleanup(setattr,addon,'_pending',0)
        addon._pending=0

    @patch('relay_addon.subprocess.Popen')
    @patch('relay_addon.Path.is_file',return_value=True)
    @patch('relay_addon.running',return_value=False)
    def test_manual_start(self,running,exists,launch):
        self.assertEqual(addon.status()['state'],'off')
        launch.assert_not_called()
        for _ in range(2):
            self.assertEqual(addon.status(True)['state'],'starting')
        launch.assert_called_once_with([str(addon.EXE)],cwd=addon.EXE.parent)
        running.return_value=True
        self.assertEqual(addon.status(True)['state'],'running')
        launch.assert_called_once()

    @patch('relay_addon.subprocess.Popen',side_effect=OSError)
    @patch('relay_addon.Path.is_file',return_value=False)
    @patch('relay_addon.running',return_value=False)
    def test_unavailable(self,running,exists,launch):
        self.assertEqual(addon.status(True)['state'],'missing')
        launch.assert_not_called()
        exists.return_value=True
        self.assertEqual(addon.status(True)['state'],'error')
