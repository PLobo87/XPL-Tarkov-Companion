from unittest.mock import patch
import sight as s
import time
wheel=s.relay_scroll
g=s.np.zeros((1440,3440),s.np.uint8)
assert wheel.thumb(g) is None
g[108:232,2972:2980]=195
assert wheel.thumb(g)<=6
d={};w=wheel.Wheel(d,'')
key=str(int(time.time()*1000))
prefs={'syncRequest':key,'relayRun':key}
with patch.object(wheel,'abort',return_value=False),patch.object(wheel,'lab',return_value=False),patch.object(wheel.u,'mouse_event') as out:
    w.check(prefs,123);assert w.running
    w.step(123,g,True,prefs);assert not w.running and w.steps==0
    w.check(prefs,123);assert not w.running
    w=wheel.Wheel(d,'');w.check(prefs,123);w.bound=123;w.check(prefs,None);assert not w.running
    w=wheel.Wheel(d,'');w.check(prefs,123);w.bound=123;w.sent=time.monotonic();w.down=True;w.before=3
    w.step(123,g,True,prefs);assert not w.running
    w=wheel.Wheel(d,'');w.check(prefs,123);w.down=True;g.fill(0);g[1138:1262,2972:2980]=195
    w.step(123,g,True,prefs);assert not w.running and 'Lagerende' in d['wheel']['message']
    out.assert_not_called()
print('Relay safety tests OK')
