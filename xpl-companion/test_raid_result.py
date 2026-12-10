import unittest
import raid_result as rr
import flight

class EndTests(unittest.TestCase):
    def test_quest_loop(self):
        points=[flight.result_pose('quest',i/50)[:2] for i in range(101)]
        self.assertEqual(points[0],(0,0))
        self.assertEqual(points[-1],points[0])
        self.assertEqual(points[50],(-68,0))
        self.assertLessEqual(max(x for x,y in points),0)
        self.assertLessEqual(max(abs(x-a)+abs(y-b) for (x,y),(a,b) in zip(points,points[1:])),6)

    def test_timeout_interpolation(self):
        poses=[flight.result_pose('mia',i/50) for i in range(101)]
        self.assertEqual(poses[0][:3],poses[-1][:3])
        self.assertGreater(len({p[2] for p in poses}),60)
        for a,b in zip(poses,poses[1:]):
            self.assertLess(abs(a[2]-b[2]),.7)
            self.assertLess(abs(a[1]-b[1]),1.1)
        self.assertTrue(all(b[1]>=a[1] for a,b in zip(poses,poses[1:72])))

    def test_clock_cue(self):
        for end,blocked,expected in [(123,False,True),(117,False,False),(139,False,False),(123,True,False)]:
            d=rr.Deadline()
            d.observe(94,24)
            d.observe(100,18)
            d.ended(end)
            self.assertFalse(d.due(end+1,blocked))
            self.assertEqual(d.due(end+4,False),expected)
            self.assertFalse(d.due(end+5,False))
        for samples in [[(100,18)],[(90,46),(100,18)]]:
            d=rr.Deadline()
            for pair in samples:d.observe(*pair)
            d.ended(123)
            self.assertFalse(d.due(127,False))

    def test_gate(self):
        d=rr.Detector()
        def poll(t,raid=False,text='Survived'):
            return d.poll(raid,t,lambda:['Raid ended',text])
        self.assertIsNone(poll(0))
        poll(1,True)
        self.assertIsNone(poll(4,False,'Killed in action'))
        self.assertIsNone(poll(5))
        self.assertEqual(poll(6),'survived')
        self.assertIsNone(poll(7))
        poll(10,True)
        poll(11)
        self.assertIsNone(poll(105))
    def test_ambiguous(self):
        for text in ['Survived','Raid ended run through','Raid ended survived KIA','Raid ended time in raid']:
            self.assertIsNone(rr.classify([text]))
        self.assertEqual(rr.classify(['RAID BEENDET','Überlebt']),'survived')
        self.assertEqual(rr.classify(['Raid beendet','Vermisst']),'mia')
    def test_drone_uses_current_journal(self):
        old={'map':'Customs','event':'old','quests':['old quest'],'items':['Water']}
        event='2000-01-01T12:00:00.000'
        key='2000-01-01_12-00-00-000'
        row=dict(date=event,map='Woods',status='Suche / Laden')
        self.assertEqual(flight.session_brief(old,row,key),dict(map='Woods',event=event,items=['Water'],quests=[]))
        for bad in [None,'other']:
            self.assertEqual(flight.session_brief(old,row,bad),old)
        self.assertEqual(flight.session_brief(old,dict(row,status='Abgebrochen'),key),old)
        self.assertEqual(flight.session_brief(old,dict(row,map='Unbekannt'),key),old)
        self.assertEqual(flight.session_brief(old,dict(row,map='Customs'),key)['quests'],old['quests'])

    def test_dark_result_badge(self):
        import sight as s
        api=s.engine()
        def sample(w,h,label='Killed in Action'):
         img=s.np.full((h,w),12,s.np.uint8)
         x=w//2
         def text(line,xx,yy,size,c):
          s.cv.putText(img,line,(x+int(xx*h),round(yy*h)),s.cv.FONT_HERSHEY_SIMPLEX,size*h/1440,c,max(1,round(h/720)),s.cv.LINE_AA)
         text('RAID ENDED',-.121,.05,1.8,243)
         text('EARLY EXTRACTION',-.084,.072,.75,210)
         s.cv.rectangle(img,(x-round(.18*h),round(.59*h)),(x+round(.035*h),round(.64*h)),61,-1)
         text(label,-.145,.625,.97,18)
         text('RAID TIME',.06,.61,.54,190)
         return img
        for w,h in [(1280,720),(1920,1080),(3440,1440),(3840,2160),(5120,1440)]:
         g=sample(w,h)

         self.assertEqual(rr.classify(s.result_lines(api,g,True)),'death')
         self.assertIsNone(rr.classify(s.result_lines(api,sample(w,h,'Unknown'),True)))

    def test_layouts(self):
        import sight as s
        api=s.engine()
        for w,h in [(1280,720),(1280,1024),(1920,1080),(3440,1440),(3840,2160),(5120,1440)]:
            with self.subTest(resolution=(w,h)):
                img=s.np.zeros((h,w),s.np.uint8)
                for x,y,line in [(.04,.09,'RAID ENDED'),(.62,.67,'Killed in action')]:
                    s.cv.putText(img,line,(round(w*x),round(h*y)),s.cv.FONT_HERSHEY_SIMPLEX,h/960,235,max(1,round(h/540)),s.cv.LINE_AA)
                self.assertEqual(rr.classify(s.result_lines(api,img)),'death')
                self.assertEqual(rr.classify(s.result_lines(api,img,wide=True)),'death')

    def test_transition(self):
        d=rr.Detector()
        end=lambda:['RAID ENDED','Killed in action']
        d.poll(True,0,end)
        self.assertIsNone(d.poll(True,3,lambda:[]))
        self.assertIsNone(d.poll(True,4.1,end))
        self.assertEqual(d.poll(False,4.5,end),'death')
        self.assertIsNone(d.poll(False,5,end))
        self.assertIsNone(rr.classify(['Disconnected','Killed in action']))
        self.assertIsNone(rr.classify(['RAID ENDED','Connection lost']))
        self.assertEqual(rr.classify(['RA1D ENDED','Killed in action']),'death')

    def test_screen(self):
        import sight as s
        api=s.engine()
        for kind,line in zip(rr.LABELS,['Survived','Killed in action','Missing in action']):
            img=s.np.zeros((1080,2560),s.np.uint8)
            for y,label in [(110,'RAID ENDED'),(405,line)]:
                s.cv.putText(img,label,(1050,y),s.cv.FONT_HERSHEY_SIMPLEX,1.1,240,2,s.cv.LINE_AA)
            self.assertEqual(rr.classify(s.result_lines(api,img)),kind)
            for frame in range(51):
                x,y,a,color=flight.result_pose(kind,frame/25)
                self.assertTrue(abs(x)<45 and -65<=y<=25)
            self.assertEqual((x,y),(0,0))
