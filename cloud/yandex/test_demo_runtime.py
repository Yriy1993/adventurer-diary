"""Actual loopback HTTP authorization and lifecycle, no browser claim."""
import json, tempfile, threading, unittest
from http.client import HTTPConnection
from demo_runtime import DemoAuthority, server

class DemoRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.now=2_000_000_000
        self.a=DemoAuthority(self.tmp.name,lambda:self.now)
        self.s=server(self.a);self.origin=f"http://127.0.0.1:{self.s.server_port}"
        self.t=threading.Thread(target=self.s.serve_forever,daemon=True);self.t.start()
        self.addCleanup(self.close)
        self.codes=list(self.a.codes)
    def close(self):self.s.shutdown();self.s.server_close();self.t.join()
    def call(self,path,data=None,cookie=None,csrf=None,holder=None,headers=None):
        h={"Host":self.origin[7:],"Origin":self.origin,"Content-Type":"application/json"}
        if cookie:h["Cookie"]=cookie
        if csrf:h["X-Demo-CSRF"]=csrf
        if holder:h["X-Demo-Holder"]=holder
        if headers:h.update(headers)
        conn=HTTPConnection("127.0.0.1",self.s.server_port,timeout=5)
        try:
            conn.request("GET" if data is None else "POST","/demo/"+path,None if data is None else json.dumps(data).encode(),h)
            res=conn.getresponse();raw=res.read();return res.status,raw,res.getheaders()
        finally:conn.close()
    def login(self,i):
        st,raw,h=self.call("enter",{"code":self.codes[i]});self.assertEqual(st,200)
        c=next(v for k,v in h if k.lower()=="set-cookie")
        self.assertIn("HttpOnly",c);self.assertIn("SameSite=Strict",c)
        cookie=c.split(";")[0];st,r,_=self.call("session",{},cookie);self.assertEqual(st,200)
        return cookie,json.loads(r)
    def own(self,i):
        c,p=self.login(i);st,r,_=self.call("claim",{},c,p["csrf"]);self.assertEqual(st,200)
        return c,p,json.loads(r)["holder"]
    def test_explicit_login_and_entry_fail_closed(self):
        self.assertEqual(self.call("app")[0],401)
        self.assertEqual(self.call("session",{})[0],401)
        self.assertEqual(self.call("enter",{"code":"fake"})[0],401)
        c,p=self.login(0)
        self.assertEqual(p["role"],"gm")
        st,html,h=self.call("app",cookie=c);self.assertEqual(st,200)
        self.assertIn(b"SW_DEMO_REQUIRED",html);self.assertIn(b"runtime-boundary.js",html)
        self.assertIn("worker-src 'none'",next(v for k,v in h if k.lower()=="content-security-policy"))
        self.assertEqual(self.call("app?demo=1",cookie=c)[0],404)
        self.assertEqual(self.call("app1.js?t=123",cookie=c)[0],200)
        self.assertEqual(self.call("app1.js?v=281-123",cookie=c)[0],200)
        self.assertEqual(self.call("app1.js?bad=1",cookie=c)[0],404)
        self.assertEqual(self.call("reset.html",cookie=c)[0],404)
        self.assertEqual(self.call("sw.js",cookie=c)[0],404)
        self.assertEqual(self.call("enter",{"code":self.codes[0]})[0],401)
    def test_origin_host_csrf_role_binding(self):
        self.assertEqual(self.call("enter",{"code":self.codes[0]},headers={"Origin":"http://evil.invalid"})[0],403)
        self.assertEqual(self.call("enter",{"code":self.codes[0]},headers={"Host":"localhost:9999"})[0],403)
        c,p=self.login(1);self.assertEqual(p["role"],"player");self.assertIsNotNone(p["heroId"])
        self.assertNotIn("actorId",p["members"][0])
        self.assertNotIn("token",p);self.assertNotIn("gameJwt",p);self.assertNotIn("operator",p)
        self.assertEqual(self.call("claim",{},c)[0],403)
        self.assertEqual(self.call("claim",{"role":"gm"},c,p["csrf"])[0],400)
        self.assertEqual(self.call("claim",{},c,"wrong")[0],403)
        self.assertEqual(self.call("claim",{},c,p["csrf"])[0],200)
    def test_holder_expiry_replay_reload_and_profiles(self):
        c,p,h=self.own(0);c2,p2,h2=self.own(1);c3,p3,h3=self.own(2)
        self.assertEqual(len({p["namespace"],p2["namespace"],p3["namespace"]}),3)
        st,body,hdr=self.call("claim",{},c,p["csrf"]);self.assertEqual(st,409)
        self.assertEqual(json.loads(body),{"error":"writer_occupied","retryAfter":15})
        self.assertEqual(next(v for k,v in hdr if k.lower()=="retry-after"),"15")
        self.assertEqual(self.call("renew",{},c,p["csrf"],h)[0],200)
        self.assertEqual(self.call("renew",{},c,p["csrf"],h2)[0],409)
        self.assertEqual(self.call("renew",{},c,p["csrf"],h)[0],200)
        self.assertEqual(self.call("release",{},c,p["csrf"],h)[0],200)
        st,r,_=self.call("claim",{},c,p["csrf"]);self.assertEqual(st,200)
        h_new=json.loads(r)["holder"];self.assertNotEqual(h,h_new)
        self.assertEqual(self.call("renew",{},c,p["csrf"],h)[0],409)
        self.now+=16
        self.assertEqual(self.call("renew",{},c,p["csrf"],h_new)[0],409)
        self.assertEqual(self.call("claim",{},c,p["csrf"])[0],200)
    def test_revocation_no_game_route_or_control(self):
        c,p,h=self.own(1);g,gm,gh=self.own(0)
        for path in ("reconcile","operator_stop","v1/rpc"):
            self.assertEqual(self.call(path,{},g,gm["csrf"],gh)[0],404)
        self.assertEqual(self.call("configure",{},c,p["csrf"],h)[0],403)
        self.assertEqual(self.call("rpc",{},g,gm["csrf"],gh)[0],400)
        # Local web session is immediately revoked independent of billing.
        self.a.revoke(1)
        st,body,_=self.call("renew",{},c,p["csrf"],h);self.assertEqual(st,401);self.assertEqual(json.loads(body)["error"],"session_revoked")
        self.now=self.a.deadline
        self.assertEqual(self.call("session",{},g)[0],401)
    def test_bound_and_method(self):
        c,p,h=self.own(0)
        self.assertEqual(self.call("renew",{"x":"x"*8192},c,p["csrf"],h)[0],400)
        self.assertEqual(self.call("renew",None,c,p["csrf"],h)[0],404)

if __name__=="__main__":unittest.main()
