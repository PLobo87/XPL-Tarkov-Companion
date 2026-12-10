import json, threading, unittest
from unittest.mock import patch
from http.client import HTTPConnection
import app

class LifetimeTests(unittest.TestCase):
    def test_no_input_job_on_next_launch(self):
        prefs={'taskWalk':'123','syncRequest':'456','taskRoster':{'rows':[]},'map':'woods'}
        with patch.object(app,'store',return_value='mock'),patch.object(app.s,'read',return_value=prefs),patch.object(app.s,'save') as save:
            app.clear_requests()
            save.assert_called_once_with('mock',{'taskRoster':{'rows':[]},'map':'woods'})

    def test_reload_and_last_window(self):
        w=app.WindowLease()
        a,b='a'*36,'b'*36
        self.assertFalse(w.update('',True,0))
        w.update(a,False,0)
        w.update(b,False,1)
        w.update(a,True,2)
        self.assertFalse(w.expired(20))
        w.update(b,True,21)
        self.assertFalse(w.expired(30))
        w.update(a,False,30)
        self.assertFalse(w.expired(31))
        w.update(a,True,32)
        self.assertTrue(w.expired(42))

    def test_shutdown_guard_and_signal(self):
        with app.ThreadingHTTPServer(('127.0.0.1',0),app.Handler) as http, patch.object(app,'STOP',threading.Event()), patch.object(app.pf,'active',return_value='pvp'), patch.object(app.relay_addon,'status') as relay:
            def post(headers):
                con=HTTPConnection(*http.server_address,timeout=3)
                worker=threading.Thread(target=http.handle_request)
                worker.start()
                con.request('POST','/api/shutdown','{}',headers)
                response=con.getresponse()
                response.read()
                con.close()
                worker.join(3)
                return response.status
            headers={'Host':app.BASE.split('//')[1],'Origin':app.BASE,'Content-Type':'application/json','X-xPL':'local','X-Profile':'pvp'}
            self.assertEqual(post({**headers,'Origin':'https://example.org'}),403)
            self.assertEqual(post({**headers,'X-Profile':'pve'}),409)
            self.assertFalse(app.STOP.is_set())
            relay.assert_not_called()
            self.assertEqual(post(headers),200)
            self.assertTrue(app.STOP.is_set())
            relay.assert_called_once_with(stop=True)
