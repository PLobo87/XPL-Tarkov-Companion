"""Synthetic trader view only. No live capture, notebook writes, or game input."""
import unittest
import sight as s
import task_sync as t

class TaskTests(unittest.TestCase):
    def test_cowboy_turnin(self):
        r=t.objective('Hand over Kinda Cowboy hats 1/2',s.quest_names,s.quest_lookup)
        self.assertEqual(r['name'],'Kinda Cowboy hat')
        r.update(quest='Dressed to Kill',trader='Ragman')
        old=dict(taskRoster=dict(at=20,rows=[dict(r,type='Side')]),taskFacts=[
            dict(r,action=a,have=0,at=20,snapshot=True,fir=True) for a in ('Fund','Abgabe')])
        new=t.update_counters(old,[r],25)
        self.assertEqual([f['have'] for f in new['taskFacts']],[1,1])
        self.assertEqual(old['taskFacts'][0]['have'],0)
        self.assertIsNone(t.update_counters(new,[dict(r,have=0)],30))
        self.assertIsNone(t.update_counters(old,[dict(r,goal=3)],30))
        self.assertIsNone(t.update_counters(old,[dict(r,trader='Fence')],30))

    def test_paired_rows(self):
        prev=dict(action='Fund',name='Kinda Cowboy hat',have=1,goal=2,fir=True)
        self.assertEqual(t.paired_handover('Hand over the items 1/2',prev),dict(prev,action='Abgabe'))
        for label in ('Hand over the items 2/2','Hand over the items 1/3','Hand over the items 1/2 0/1','Hand over the items Sugar 1/2'):
            self.assertIsNone(t.paired_handover(label,prev))
        self.assertIsNone(t.paired_handover('Hand over the items 1/2',None))
        sync=t.TaskSync({})
        g=s.np.zeros((1440,3440),s.np.uint8)
        self.assertEqual([sync.due(g,x,s.cv) for x in (0,1,2,6)],[True,True,False,True])

    def test_ragman_two_pairs(self):
        g=s.np.zeros((1440,3440),s.np.uint8);g[222:295,1451:1611]=205
        def label(text,x,y):
         s.cv.putText(g,text,(x,y),s.cv.FONT_HERSHEY_SIMPLEX,.72,218,2,s.cv.LINE_AA)
        label('active!',2832,357);label('Dressed to Kill',1267,359)
        for i,(text,x,end,count) in enumerate([('Find the item in raid: Kinda Cowboy hat',1728,2477,'1/2'),('Hand over the items',1840,2363,'1/2'),('Find the item in raid: any Ushanka hat',1702,2436,'2/2'),('Hand over the items',1809,2332,'2/2')]):
         y=858+75*i
         g[y-40:y+25,1216:2963]=44
         label(text,x,y);label(count,end,y)
         s.cv.rectangle(g,(end-260,y-18),(end-16,y),83,-1)
        api=s.engine();api.SetPageSegMode(s.tess.PSM.SINGLE_LINE);fallback=s.engine()
        stage,rows=t.read_page(g,lambda tile:s.task_line(api,tile),lambda a:s.ocr(fallback,a,1.6),s.quest_names,s.quest_lookup)
        self.assertEqual(stage,'Erfasst')
        self.assertEqual([(x['name'],x['action'],x['have'],x['goal']) for x in rows],[(item,act,n,2) for item,n in [('Kinda Cowboy hat',1),('Ushanka',2)] for act in ('Fund','Abgabe')])

    def test_passive_jaeger(self):
        g=s.np.zeros((1440,3440),s.np.uint8)
        self.assertFalse(t.passive_page(g,{},False,False))
        g[232:286,440+25+166*7:440+144+166*7]=210
        self.assertTrue(t.passive_page(g,{},False,False))
        self.assertEqual(t.trader_panel(g)[0],'Jaeger')
        for prefs,raid,busy in [({},True,False),({},False,True),({'sightPaused':True},False,False),({'syncRequest':'1'},False,False)]:
            self.assertFalse(t.passive_page(g,prefs,raid,busy))
        data={}
        sync=t.TaskSync(data)
        self.assertFalse(sync.configure({},100))
        sync.accept('Aktive Aufgabe',[],100)
        self.assertNotIn('taskSync',data)
        row=dict(trader='Jaeger',quest='Sample',name='Salewa',action='Abgabe',goal=2,have=0,fir=True)
        sync.accept('Erfasst',[row],101)
        sync.accept('Erfasst',[dict(row,have=1)],102)
        self.assertEqual(data['taskSync']['seen'],0)
        self.assertEqual(len(data['taskSync']['rows']),1)
        self.assertEqual(data['taskSync']['rows'][0]['have'],1)
        sync.configure({'taskRequest':'1609459200000'},1609459201)
        sync.accept('Erfasst',[row],1609459202)
        sync.configure({},1609459203)
        sync.accept('Erfasst',[dict(row,have=1)],1609459204)
        self.assertEqual(data['taskSync']['seen'],1)
        self.assertEqual(len(data['taskSync']['rows']),1)
        self.assertEqual(data['taskSync']['rows'][0]['run'],'passive')

    def test_explicit_sync_only(self):
        book={'taskRequest':'1609459200000'}
        self.assertTrue(t.request(book,1609459201))
        self.assertFalse(t.request(book,1609461000))
        for flag in ('sightPaused','syncRequest'):
            self.assertFalse(t.request(dict(book,**{flag:True}),1609459201))

    def test_skip_unclear(self):
        for line in ['Screwdriver 0/2','Find Matches','Find Matches and Sugar 0/2',
                     'Find Matches and Unknown 0/2','Find "Matches" or Unknown 0/2',
                     'Find Matches 3/2','Find Matches 0/0','Find Matches 0/2 1/2',
                     'Hand over "Sample Screwdriver" 0/2']:
            self.assertIsNone(t.objective(line,s.names,s.lookup),line)

    def test_repeated_progress_and_separate_traders(self):
        data={}
        sync=t.TaskSync(data)
        sync.configure({'taskRequest':'1609459200000'},1609459201)
        a=dict(name='Matches',action='Abgabe',quest='Find and transfer',trader='Mechanic',goal=2,have=0,fir=True,ttl=360)
        sync.accept('Erfasst',[a,a,dict(a,trader='Therapist')],1609459202)
        sync.accept('Erfasst',[dict(a,have=1)],1609459203)
        rows=data['taskSync']['rows']
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]['have'],1)
        self.assertEqual(rows[0]['until'],1609459563)

    def test_ocr_trader(self):
        api=s.engine()
        api.SetPageSegMode(s.tess.PSM.SINGLE_LINE)
        g=s.np.zeros((1440,3440),s.np.uint8)
        g[222:295,1285:1444]=205
        g[817:885,1216:2963]=44
        for text,x,y,scale in [('active!',2832,357,.75),('Find and transfer',1267,359,.96),
                               ('Hand over the found in raid item: "Screwdriver"',1581,859,.66),
                               ('0/2',2430,859,.72)]:
            s.cv.putText(g,text,(x,y),s.cv.FONT_HERSHEY_SIMPLEX,scale,235,2,s.cv.LINE_AA)
        def scan():
            return t.read_page(g,lambda img:s.task_line(api,img),lambda img:[],s.names,s.lookup)[1]
        self.assertEqual(scan(),[dict(name='Screwdriver',action='Abgabe',have=0,goal=2,
                                     fir=True,trader='Mechanic',quest='Find and transfer')])
        g[310:380,2790:]=0
        self.assertEqual(scan(),[])

if __name__=='__main__':unittest.main()
