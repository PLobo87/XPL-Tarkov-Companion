import os,unittest
from unittest.mock import patch
import relay_addon as addon
import relay_input as inputs

class RelayTests(unittest.TestCase):
    def tearDown(self):
        addon.status(stop=True)
    def test_session_switch(self):
        self.assertEqual(addon.status(stop=True)['state'],'off')
        self.assertFalse(addon.enabled(None))
        with patch.dict(os.environ,XPL_INPUT=addon.event_name()),patch.object(addon,'running',return_value=False):
            self.assertFalse(inputs.lab())
            self.assertEqual(addon.status(start=True)['state'],'running')
            self.assertTrue(inputs.lab())
            self.assertFalse(addon.enabled(addon.event_name()+'-other'))
            self.assertEqual(addon.status(stop=True)['state'],'off')
            self.assertFalse(inputs.lab())
    def test_legacy_stop(self):
        with patch.dict(os.environ,XPL_INPUT=addon.event_name()),patch.object(addon,'running',return_value=True),patch('builtins.open',side_effect=OSError):
            addon.status(start=True)
            self.assertFalse(inputs.lab())
    def test_no_access(self):
        with patch.object(addon,'kernel',side_effect=OSError):
            self.assertFalse(addon.enabled('missing'))
            self.assertEqual(addon.status(start=True)['state'],'error')
