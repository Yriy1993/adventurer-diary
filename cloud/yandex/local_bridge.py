"""Loopback integration fixture only. Bound to 127.0.0.1, no cloud access."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json, os, sys, time
from server import SQLiteStore, dispatch, seed, encode

def main():
    directory=sys.argv[1]
    fixture=os.path.join(directory,"fixture.json")
    db=SQLiteStore(os.path.join(directory,"local.sqlite"))
    if not os.path.exists(fixture):
        now=int(time.time())
        d,creds=seed("synthetic-account","synthetic-campaign",now)
        db.insert(d)
        fd=os.open(fixture,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,"w") as f:json.dump({"credentials":creds,"until":d["expires"]},f)
    with open(fixture) as f:until=json.load(f)["until"]
    class Bridge(BaseHTTPRequestHandler):
        def log_message(self,*_):pass
        def do_POST(self):
            if self.path!="/gateway-event":
                self.send_error(404);return
            size=int(self.headers.get("Content-Length","0"))
            if size>65536:
                self.send_error(400);return
            event=json.loads(self.rfile.read(size))
            out=dispatch(event,db,int(time.time()),until)
            self.send_response(out["statusCode"])
            for k,v in out["headers"].items():self.send_header(k,v)
            self.end_headers();self.wfile.write(out["body"].encode())
    server=ThreadingHTTPServer(("127.0.0.1",0),Bridge)
    print(server.server_address[1],flush=True)
    server.serve_forever()
if __name__=="__main__":main()
