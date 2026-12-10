import unittest
from flight import motion,signal,anchor

class FlightTests(unittest.TestCase):
    def test_lens(self):
        from flight import notify
        row=dict(at=20,text='Beute · Water')
        self.assertTrue(notify(row,19,21,10,True,True))
        for args in [(None,21,10,True),(20,21,10,True),(19,24,10,True),(19,21,9,True),(19,21,10,False)]:
            self.assertFalse(notify(row,*args,True))
        row['text']='Inventar · Water'
        self.assertFalse(notify(row,19,21,10,True,True))
        self.assertTrue(notify(row,19,21,10,True,False))
    def test_f9_checklist(self):
        from flight import checklist,symbols
        rows=checklist(dict(map='Woods',items=['2 × Salewa · FiR'],hideout=['Ausbaustufen fehlen'],quests=['Test']))
        self.assertEqual(rows[1],('item','Salewa','2','FiR'))
        self.assertTrue(all('Woods' not in row[1] for row in rows[:4]))
        self.assertEqual(rows[4][1],'Aufgaben · Woods  (1)')
        self.assertEqual(len(symbols('PMC-Dogtag')),2)
        self.assertEqual(len(symbols('Malboro, Wilston oder Strike')),3)
    def test_raid_and_table(self):
        import flight
        for signal,in_raid,label in [('SCAN',True,'IM RAID'),('SCAN',False,'MENÜ'),('PAUSE',True,'UNBEKANNT'),('OFFLINE',False,'UNBEKANNT'),('BEREIT',True,'WARTEN')]:
            self.assertEqual(flight.context(signal,{'inRaid':in_raid}),label)
        rows=flight.checklist({'map':'Customs','quests':['Other','Bad Rep Evidence','Background Check · 0 %']})
        self.assertEqual([x[1] for x in rows if x[0]=='quest'],['Background Check','Bad Rep Evidence','Other'])
        self.assertEqual(flight.capacity(range(23),1440),23)
        self.assertLessEqual(flight.capacity(range(23),768)*29+334,768)
        self.assertEqual([flight.reveal(t) for t in [-1,0,.5,1,2]],[0,0,.5,1,1])
    def test_preflight(self):
        import flight
        inv=dict(at=20,zone='Mitte',side='Lager',items={'AI-2':1},other={'Analgin':1})
        data=dict(updated=20,state='Aktiv · Inventar',inventory=inv,inRaid=False)
        self.assertIsNone(flight.medcheck(data,22)['Schmerzmittel'])
        inv['items']['Analgin']=1
        self.assertEqual(flight.medcheck(data,22)['Schmerzmittel'],'Analgin')
        for change in [dict(inRaid=True),dict(state='Pausiert'),dict(updated=1),dict(inventory=dict(inv,side='Beute')),dict(inventory=dict(inv,items={}))]:
            self.assertIsNone(flight.medcheck(dict(data,**change),22))
        self.assertIsNone(flight.medcheck(dict(data,updated=120),120))
    def test_launch_pose(self):
        from flight import launch_pose
        self.assertEqual(launch_pose(0),(0,0,0,False))
        self.assertEqual(launch_pose(1.65),(0,0,0,False))
        self.assertTrue(launch_pose(.7)[3])
        self.assertTrue(launch_pose(.1)[2]>0>launch_pose(.3)[2])
        self.assertGreater(launch_pose(1.60)[2],350)
    def test_game_window(self):
        from flight import game_anchor
        self.assertEqual(game_anchor((0,0,3440,1440),False),(3273,148))
        self.assertEqual(game_anchor((0,0,3440,1440),False),game_anchor((0,0,3440,1440),True))
        self.assertEqual(game_anchor((-1920,120,0,1200),True),(-167,268))
    def test_indicator(self):
        for state,expect in [('Aktiv · Hideout','SCAN'),('Wartet auf Tarkov','BEREIT'),('Fehler · OCR','OFFLINE'),('Aus','OFFLINE')]:
            data=dict(updated=10,state=state)
            self.assertEqual(signal({},data,12),expect)
            self.assertEqual(signal({},data,25),'OFFLINE')
            self.assertEqual(signal(dict(sightPaused=True),data,12),'PAUSE')
        self.assertEqual(signal({},dict(updated=10,state='Relay',walk=dict(running=True)),12),'SCAN')
    def test_landing(self):
        h,p=0,0
        for _ in range(12):h,p,x,y,r=motion(h,True,p,120)
        self.assertEqual((h,r),(1,23))
        heights=[]
        for _ in range(10):
            h,p,x,y,r=motion(h,False,p,120)
            heights.append(h)
        self.assertEqual(sorted(heights,reverse=True),heights)
        self.assertEqual((h,p,x,y,r),(0,0,165,159,37))
    def test_desktop_edges(self):
        for rect in [(0,0,1280,720),(-1920,0,0,1040),(0,-1440,3440,0),(0,0,800,600)]:
            l,t,r,b=rect
            for x in (l,r-1):
                for y in (t,b-1):
                    a,c=anchor(x,y,rect,True)
                    self.assertTrue(l<=a-165 and a+165<=r and t<=c-146 and c+146<=b)
