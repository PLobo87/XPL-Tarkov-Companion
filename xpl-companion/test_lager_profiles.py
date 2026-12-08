"""Offline replay of known detections. No game, capture, or notebook access."""
from collections import Counter
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'vendor'))
import numpy as np
from stock_sync import Sweep

NAMES = ('Nuts Water AI-2 MRE Bolts Bandage Berkut Iskra Sugar CMS Splint '
         'Humpback Analgin Screwdriver Salt Propital Emelya Grizzly Fuel '
         'Crackers Squash Mayo Herring Peas Saury AFAK Mechanism Noodles '
         'Takedown Tape Matches Soap').split()


def replay(label, rows, used, jump=False):
    rng = np.random.default_rng(42)
    # One object per simulated cell. Texture provides known visual anchors.
    image = rng.integers(0, 100, (rows * 32, 256), dtype=np.uint8)
    cells = rng.choice(rows * 8, used, replace=False)
    objects = [(NAMES[i % len(NAMES)], int(c % 8)*32+16, int(c//8)*32+16)
               for i, c in enumerate(cells)]
    expected = Counter(name for name, _, _ in objects)
    scan = Sweep()
    offsets = list(range(0, rows-11, 4))
    offsets.insert(1, 0)  # repeated view
    if jump:
        offsets = [r for r in offsets if not 8 <= r < 20]
    for r in offsets:
        y = r * 32
        result = scan.add(image[y:y+384], [(n, x, b-y) for n, x, b in objects
                                           if y <= b < y+384])
    observed = Counter(result['items'])
    missing = sum((expected-observed).values())
    extra = sum((observed-expected).values())
    print(label, used, 'missing', missing, 'extra', extra, 'gaps', result['gaps'])
    assert not extra
    if jump:
        assert result['gaps'] == 1 and missing > 0
    else:
        assert not result['gaps'] and not missing
    return dict(label=label, capacity=rows*8, used=used, missing=missing,
                extra=extra, **result)


if __name__ == '__main__':
    profiles = [replay(*p) for p in [
        ('Leer', 16, 0), ('Einstieg', 16, 6), ('Engpass', 16, 126),
        ('Viel Platz', 64, 126), ('Sammler', 64, 512),
        ('Scrollsprung', 64, 512, True)]]
    path = ROOT / 'dist' / 'lager-tests.json'
    if sys.argv[1:] == ['--write']:
        path.write_text(json.dumps(profiles, indent=2, ensure_ascii=False)+'\n', encoding='utf8')
    assert json.loads(path.read_text(encoding='utf8')) == profiles
