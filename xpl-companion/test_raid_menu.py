import unittest
import raid_menu as menu
import sight

class RaidMenuTests(unittest.TestCase):
    def test_ring(self):
        for live,expected in [(False,['map','tasks','lager','check']),(True,['map','tasks','supplies'])]:
            self.assertEqual([v for _,v in menu.buttons(live)],expected)
    def test_exits(self):
        maps=[{'markers':[{'name':name,'type':'exit'} for name in ('Boat','Northern UN Roadblock')]}]
        self.assertEqual(menu.exit_names(['Boat'],maps),[])
        self.assertEqual(menu.exit_names(['EXFIL01 Boat','EXFIL02 Northern UN Roadblock','EXFIL03 Unknown','EXFIL04 Boat'],maps),['Boat','Northern UN Roadblock'])
    def test_slots(self):
        image=sight.np.zeros((1440,3440),dtype='uint8')
        image[230,900]=255
        image[230,2300]=255  # same label in the stash must not count
        self.assertEqual(menu.worn_slots(image,lambda tile:['SSh-68'] if tile.max() else []),{'Helm':'SSh-68'})
        self.assertFalse(menu.match_slot('Helm','HEADWEAR'))
        self.assertFalse(menu.match_slot('Helm','Triton'))
    def test_preparation(self):
        data=dict(updated=100,state='Aktiv · Inventar',inRaid=False,inventory=dict(at=100,zone='Mitte',side='Lager',items={'Bandage':1},other={'Painkillers':1},gear=menu.gear_read(['Berkut'])))
        self.assertEqual(menu.prep(data,101)['Rucksack'],'Berkut')
        self.assertIsNone(menu.prep(data,101)['Schmerzmittel'])
        data['inventory']['items']['Painkillers']=1
        self.assertEqual(menu.prep(data,101)['Schmerzmittel'],'Painkillers')
        self.assertFalse(menu.prep(data,200))
        self.assertFalse(menu.prep(dict(data,inRaid=True),101))
    def test_stock(self):
        data={'stockSync':{'manual':{'areas':{'Lager':{'at':25,'items':{'Water':2}}}},'latest':{'Lager|Water':{'at':22,'qty':6}}}}
        self.assertEqual(menu.stock(data,{}),[('item','Water','2','Lager')])
