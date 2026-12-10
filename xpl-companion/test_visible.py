import unittest
from task_walk import merge_visible,visible_tasks
import sight
class VisibleTasks(unittest.TestCase):
    def test_partial(self):
        old={'taskRoster':{'rows':[dict(type='Side',quest='One',progress=4),dict(type='Story',quest='Two')],'at':1}}
        a=[dict(type='Side',quest='One',progress=6)]
        new=merge_visible(old,a,[],2)
        self.assertEqual(new['taskRoster']['rows'][0]['progress'],6)
        self.assertEqual(len(new['taskRoster']['rows']),2)
        self.assertIsNone(merge_visible(new,a,a,3))
        done=[dict(type='Side',quest='One',done=True)]
        self.assertIsNone(merge_visible(new,done,[],3))
        result=merge_visible(new,done,done,3)
        self.assertEqual(len(result['taskRoster']['rows']),1)
        self.assertEqual(result['taskRoster']['completed'],{'One':3})
        self.assertIsNone(merge_visible(result,done,done,4))
        self.assertNotIn('One',new['taskRoster']['completed'])
    def test_visible(self):
        g=sight.np.zeros((1440,2560),dtype='uint8')
        self.assertEqual(visible_tasks(g,sight.cv,lambda a:'',[]),[])
        g[19:49,1460:1655]=200
        g[69:109,224:362]=220
        g[289:312,1262:1378]=200
        answers=iter(['Task items','Active','Search Mission','Woods','0%'])
        rows=visible_tasks(g,sight.cv,lambda a:next(answers,''),[])
        self.assertEqual(rows[0]['quest'],'Search Mission')
        self.assertIsNone(merge_visible({},rows,[],1))
        self.assertEqual(merge_visible({},rows,rows,2)['taskRoster']['rows'][0]['map'],'Woods')

class CompletionTests(unittest.TestCase):
    def test_completion(self):
        import task_walk as tw,tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as d:
            feed=tw.CompletionFeed(Path(d))
            feed.start=100
            folder=Path(d)/'log_test'
            folder.mkdir()
            path=folder/'test push-notifications_000.log'
            msg='{"type":12,"dt":105,"text":"quest started","templateId":"5ac3475486f7741d6224abd3 successMessageText"}'
            path.write_text(msg.replace('105','95')+msg.replace('12,','10,')+msg[:40])
            self.assertEqual(feed.poll(106),{})
            with path.open('a') as f:f.write(msg[40:])
            events=feed.poll(111)
            self.assertEqual(events,{'Bad Habit':105})
            self.assertEqual(feed.poll(116),{})
            old=dict(taskRoster=dict(at=99,rows=[dict(type='Side',quest='Bad Habit'),dict(type='Side',quest='Other')]),taskFacts=[dict(snapshot=True,quest='Bad Habit')])
            result=tw.close_tasks(old,events,112)
            self.assertEqual(result['taskFacts'],[])
            self.assertEqual(result['taskRoster']['rows'],[dict(type='Side',quest='Other')])
            self.assertIsNone(tw.close_tasks(result,events,113))
            self.assertEqual(tw.snapshot(result,old['taskRoster']['rows'],114,'')['taskRoster']['rows'],result['taskRoster']['rows'])
