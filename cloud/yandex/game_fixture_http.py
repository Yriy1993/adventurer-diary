"""Private 07C integration probe: actual HTTP loopback to FinancialGateway.

Test-only. The runner retains all synthetic credentials and operator/control
actions in-process/IPC. No CORS, public listener, PWA or new trusted route.
The gateway receives original RPC path, body and authentication headers.
"""
import hmac
import json
import secrets
import sys
import threading
import unittest
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
from game_fixture_bridge import GameHarness
from server import Fault

class HTTPGameHarness(GameHarness):
    def __init__(self,test):
        self.http_calls=0
        self.proof_header=secrets.token_urlsafe(32)
        outer=self
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*_):pass
            def do_POST(self):
                if (self.path not in ("/v1/rpc","/v1/recovery") or
                    self.headers.get("Host")!="127.0.0.1:"+str(outer.server.server_port) or
                    not hmac.compare_digest(self.headers.get("X-Local-Test-Proof",""),outer.proof_header) or
                    self.headers.get("Origin") is not None):
                    self.send_error(403);return
                try:size=int(self.headers.get("Content-Length",""))
                except ValueError:size=-1
                if not 0<size<=8192 or self.headers.get("Transfer-Encoding"):
                    self.send_error(400);return
                raw=self.rfile.read(size).decode("utf-8")
                # Do not forward the private local runner proof into the gateway.
                headers={k:self.headers[k] for k in ("content-type","Authorization","X-Game-Session") if k in self.headers}
                e={"path":self.path,"httpMethod":"POST","headers":headers,"body":raw}
                out=outer.gate.dispatch(e)
                outer.http_calls+=1
                self.send_response(out["statusCode"])
                self.send_header("Content-Type","application/json")
                self.send_header("Cache-Control","no-store")
                self.end_headers();self.wfile.write(out["body"].encode())
        self.server=HTTPServer(("127.0.0.1",0),Handler)
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True)
        self.thread.start()
        test.addCleanup(self.close_http)
        super().__init__(test)
    def close_http(self):
        self.server.shutdown();self.server.server_close();self.thread.join(5)
    def dispatch(self,e,gate=None):
        # Concurrent distinct gateways are intentionally not covered by this
        # HTTP probe; their independently opened DB connection test stays IPC.
        if gate is not None:raise ValueError("concurrent HTTP not covered")
        conn=HTTPConnection("127.0.0.1",self.server.server_port,timeout=10)
        try:
            conn.request("POST",e["path"],e["body"].encode(),{**e["headers"],"X-Local-Test-Proof":self.proof_header})
            res=conn.getresponse();raw=res.read();status=res.status
            self.wire_sizes.append((len(e["body"].encode()),len(raw),status))
            return status,json.loads(raw)
        finally:conn.close()
    def request(self,x):
        r=super().request(x)
        if x["command"]=="rows":
            r["actualLoopbackHTTPCalls"]=self.http_calls
            # Initial trusted invitation/bootstrap may also pass through this
            # dispatch, but all financial gameplay wire calls must be real HTTP.
            if self.http_calls!=r["wireCalls"]:raise ValueError("HTTP mismatch")
        return r

def main():
    test=unittest.TestCase()
    try:
        h=HTTPGameHarness(test)
        for line in sys.stdin:
            try:out={"ok":True,"result":h.request(json.loads(line))}
            except Fault as e:out={"ok":False,"status":e.status,"error":e.code}
            except Exception as e:out={"ok":False,"error":type(e).__name__,"detail":str(e)[:200]}
            print(json.dumps(out,ensure_ascii=True,separators=(",",":")),flush=True)
    finally:test.doCleanups()
if __name__=="__main__":main()
