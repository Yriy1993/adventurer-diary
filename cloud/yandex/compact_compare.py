"""Reproducible LOCAL logical workload comparison; not measured RU or billing."""
import json
import math
import secrets
import tempfile
from pathlib import Path
from collections import Counter

from server import SQLiteStore, seed, call, digest, key, encode
from compact_store import SQLiteCompactStore
from compact_service import CompactService
from bootstrap import BootstrapService, Profile, SigningKeys, TrustedProfiles, GAME_AUD, GAME_SCOPE


def run():
    with tempfile.TemporaryDirectory() as tmp:
        now=10000
        account,campaign="account-a","campaign"
        # Align the two fixtures: two active sessions, identical actor IDs and scope.
        compact=SQLiteCompactStore(str(Path(tmp)/"compact.sqlite"))
        svc=CompactService(compact,account,secrets.token_bytes(32),now+600,lambda:now)
        svc.initialize_fixture()
        profile=Profile("compare","account-a","https://compare.invalid")
        keys=SigningKeys();server=BootstrapService(svc,profile,keys)
        directory=TrustedProfiles();directory.add_verified(profile,keys.jwks(now))
        m=server.private_master_fixture(campaign,"Synthetic")
        st,i=server.invoke("issue",encode({"scope":m["scope"],"epoch":m["epoch"]}),m["gameJwt"],m["token"]);assert st==200
        route=directory.decode(i["envelope"],now)
        proof=secrets.token_urlsafe(32)
        st,preview=server.invoke("preview",encode({"code":route["code"],"proof":proof}),route["bootstrapJwt"]);assert st==200
        st,p=server.invoke("join",encode({"code":route["code"],"proof":proof,"ticket":preview["ticket"],"confirm":True}),route["bootstrapJwt"]);assert st==200
        old,creds=seed(account,campaign,now)
        old["epoch"]=m["epoch"]
        old["sessions"]={digest(c["token"]):{"id":c["sessionId"],"actor":c["scope"]["actorId"],"role":c["role"],"expires":c["expiresAt"],"revoked":False}
                         for c in (m,p)}
        old["lease"]={"holder":digest(m["token"]),"expires":m["expiresAt"]}
        legacy=SQLiteStore(str(Path(tmp)/"legacy.sqlite"));legacy.insert(old)
        oldmetrics=[]
        compact.metrics.clear()
        counts=Counter()
        def record(action,cred,payload):
            def work(d):
                # Exact bytes of old document payload including shared key, not SQLite file bytes.
                k=key(cred["scope"])
                oldmetrics.append(("old_document","read",1,len(encode(d).encode())+len(k.encode())))
                result=call(d,cred["scope"],digest(cred["token"]),action,payload,now)
                oldmetrics.append(("old_document","update",1,len(encode(d).encode())+len(k.encode())))
                return result
            a=legacy.transact(key(cred["scope"]),work)
            # Only benchmark storage for the same calls, not token refresh overhead.
            # Private synthetic signer per request; actual bootstrap verification.
            jwt=keys.sign(profile,GAME_AUD,GAME_SCOPE,digest(cred["token"]),now,now+30)
            b=server.invoke(action,encode({"scope":cred["scope"],"payload":payload}),jwt,cred["token"])
            assert a==b, (action,a[0],b[0])
            counts[action]+=1
        for n in range(10):
            now+=10
            op={"protocol":1,"scope":m["scope"],"id":"operation-"+str(n),"epoch":m["epoch"],
                "baseRevision":n,"kind":"test.increment","payload":{"amount":1},"createdAt":now}
            record("submit",m,op)
            record("receipt",m,op)
            record("state",m,None);record("state",p,None)
            record("events",m,n);record("events",p,n)
        def summary(metrics):
            read=[x for x in metrics if x[1]=="read"]
            write=[x for x in metrics if x[1]!="read"]
            return {"read_statements":len(read),"read_rows":sum(x[2] for x in read),
                    "write_statements":len(write),"read_value_bytes":sum(x[3] for x in read),
                    "write_value_bytes":sum(x[3] for x in write),
                    "projection_writes":sum(x[0]=="projection" and x[1]!="read" for x in write),
                    "writes_by_table":dict(Counter(x[0] for x in write)),
                    # Deliberately simplistic lower-level row payload estimate,
                    # not a bill: read >=1 RU per returned row or point lookup,
                    # 1/4KiB, writes 2/1KiB per statement; excludes query CPU,
                    # prefetch, transaction overhead, min charging and retries.
                    "illustrative_data_ru":sum(max(1,x[2],math.ceil(x[3]/4096)) for x in read)
                                          +sum(2*max(1,math.ceil(x[3]/1024)) for x in write)}
        return {"calls":dict(counts),"legacy":summary(oldmetrics),"compact":summary(compact.metrics)}


if __name__=="__main__":
    print(json.dumps(run(),indent=2,sort_keys=True))
