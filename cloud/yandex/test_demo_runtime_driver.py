"""Private test runner for actual local runtime HTTP service. Not a browser API."""
import json, tempfile, time, threading, sys
from demo_runtime import DemoAuthority, server
class FaultAuthority(DemoAuthority):
    fault=None
    def rpc(self,p,x,recovery=False):
        if self.fault and x.get("action")=="submit" and (x.get("payload") or {}).get("kind")==self.fault["kind"]:
            if self.fault["when"]=="after":self.store.unknown_after="submit"
            else:self.store.fail_before="submit"
            self.fault=None
        return super().rpc(p,x,recovery)
def main():
    with tempfile.TemporaryDirectory() as d:
        clock=[int(time.time())];a=FaultAuthority(d,lambda:clock[0],initial_money=2**53-2 if "--overflow" in sys.argv else 40,domain="property" if "--property" in sys.argv else "treasury",property_access="free" if "--property-free" in sys.argv else "steward",seed_stock="--seed-stock" in sys.argv,seed_request="--seed-request" in sys.argv);s=server(a)
        t=threading.Thread(target=s.serve_forever,daemon=True);t.start()
        print(json.dumps({"origin":f"http://127.0.0.1:{s.server_port}","codes":list(a.codes)}),flush=True)
        try:
            for line in sys.stdin:
                x=json.loads(line)
                try:
                    if x["command"]=="reconcile":
                        clock[0]+=10;r=a.reconcile()
                    elif x["command"]=="advance":clock[0]+=int(x["seconds"]);r=True
                    elif x["command"]=="fault":a.fault=x;r=True
                    elif x["command"]=="restart":a.store,a.service,a.gate=a.open_gateway();r=True
                    elif x["command"]=="metrics":
                        rows=a.rows();r={"wireCalls":len(a.metrics),"httpRPC":len(a.http_rpc_metrics),"maxHTTPBody":max((x[0] for x in a.http_rpc_metrics),default=0),"maxHTTPResponse":max((x[1] for x in a.http_rpc_metrics),default=0),"attempts":len(rows),"normal":sum(x["mode"]=="normal" for x in rows),"recovery":sum(x["mode"]=="recovery" for x in rows),"maxRequest":max(x[0] for x in a.metrics),"maxResponse":max(x[1] for x in a.metrics),"reserveMicro":sum(x["reserved"] for x in rows),"states":[x["state"] for x in rows]}
                    elif x["command"]=="revoke":r=a.revoke(x["index"])
                    else:raise ValueError("private test action")
                    print(json.dumps({"ok":True,"result":r}),flush=True)
                except Exception as e:print(json.dumps({"ok":False,"error":type(e).__name__}),flush=True)
        finally:s.shutdown();s.server_close();t.join()
if __name__=="__main__":main()
