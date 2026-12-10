from pathlib import Path
import unittest
import app


class VersionTest(unittest.TestCase):
    def test_release_notes_match_product(self):
        root = Path(__file__).resolve().parents[1]
        notes = (root / 'CHANGELOG.md').read_text('utf8')
        self.assertIn('## Unveröffentlicht', notes)
        first = next(line for line in notes.splitlines() if line.startswith('## ') and line[3:4].isdigit())
        self.assertEqual(first.split()[1], app.PRODUCT_VERSION)
        self.assertIn(app.PRODUCT_VERSION.replace('-alpha', ' Alpha'), (root / 'README.md').read_text('utf8'))
