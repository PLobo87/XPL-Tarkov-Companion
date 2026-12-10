import unittest
from unittest.mock import patch
import app

class WindowTests(unittest.TestCase):
    def test_existing_window_prevents_duplicate_launch(self):
        with patch.object(app,'focus_companion',return_value=True) as focus, patch.object(app.subprocess,'Popen') as launch:
            app.browser()
            focus.assert_called_once()
            launch.assert_not_called()
