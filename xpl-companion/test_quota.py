import unittest
from quota import windows
class Meter(unittest.TestCase):
    def test_missing(self):
        self.assertEqual(windows({}),[])
        self.assertEqual(windows({'rateLimits':{'primary':{'usedPercent':None}}}),[])
    def test_buckets(self):
        result=windows({'rateLimitsByLimitId':{'codex':{'primary':{'usedPercent':22,'windowDurationMins':10080,'resetsAt':123,'private':'x'},'secondary':None}},'rateLimits':{'primary':{'usedPercent':99}}})
        self.assertEqual(result,[dict(left=78,minutes=10080,reset=123)])
    def test_bounds(self):
        self.assertEqual([w['left'] for w in windows({'rateLimits':{'primary':{'usedPercent':101},'secondary':{'usedPercent':-1}}})],[0,100])
