"""CLOUD-04A local/native row authority. Only synthetic state; no handler/routes.
Reuses CLOUD-03B token/proof and CLOUD-03C signed bootstrap contract, plus
CLOUD-02 operation and receipt shapes. Account chosen by trusted configuration.
"""
import hashlib
import hmac
import secrets
import time

from server import (Fault, encode, parse, reject, valid_id, scope, natural, validate_op,
                    fingerprint, MAX_SECONDS, MAX_REQUESTS, MAX_SESSIONS, MAX_RECEIPTS)
from invite_sessions import (_token_hash, _code_hash, _exact, _b64, PREFIX, INVITE_TTL,
                             RATE_LIMIT, RATE_WINDOW, MAX_CAMPAIGNS, MAX_INVITES)
from compact_store import EVENT_PAGE, UnknownCommit


READ_ACTIONS = {"preview","verify","read","state","receipt","watch","events"}


class CompactService:
    def __init__(self,store,account,server_key,deadline,clock=None):
        self.store,self.account,self._key,self.deadline=store,valid_id(account),server_key,deadline
        self.clock=clock or (lambda:int(time.time()))
        if not isinstance(server_key,bytes) or len(server_key)!=32:
            raise ValueError("private 32-byte key required")
        if type(deadline) is not int or not self.clock()<deadline<=self.clock()+MAX_SECONDS:
            raise ValueError("bounded deadline required")
        self.key_id=self._key_identity(server_key)

    def _key_identity(self,server_key):
        return hashlib.sha256(server_key).hexdigest()

    def initialize_fixture(self):
        """Private, offline synthetic operator; schema applied separately by operator.
        Idempotent exact configuration, never clears stop or counters on restart."""
        def work(tx):
            c=tx.get("control",(self.account,))
            if c:
                if c["deadline"]!=self.deadline or not hmac.compare_digest(c["key_id"],self.key_id):
                    reject(503,"unavailable")
                return
            now=self._now()
            tx.insert("control",{"account":self.account,"key_id":self.key_id,"deadline":self.deadline,"stopped":0,"campaign_count":0})
            tx.insert("budget",{"account":self.account,"requests":0,"window_id":now//RATE_WINDOW,"window_count":0,"last_now":now})
        self.store.transact(work,tag="init")

    def _now(self):
        now=self.clock()
        if type(now) is not int or not 0<=now<self.deadline:
            reject(503,"unavailable")
        return now

    def _control(self,tx):
        return self._check_control(tx.get("control",(self.account,)))

    def _check_control(self,r):
        if (not r or r["stopped"] or r["deadline"]!=self.deadline
                or not hmac.compare_digest(r["key_id"],self.key_id)):
            reject(503,"unavailable")
        return r

    def _charge(self,tx):
        now=self._now()
        c,r=tx.get_many((("control",(self.account,)),("budget",(self.account,))))
        self._check_control(c)
        window=now//RATE_WINDOW
        if not r or now<r["last_now"] or window<r["window_id"]:
            reject(503,"unavailable")
        used=r["window_count"] if window==r["window_id"] else 0
        if r["requests"]>=MAX_REQUESTS or used>=RATE_LIMIT:
            reject(429,"quota")
        tx.update("budget",(self.account,),{"requests":r["requests"]+1,"window_id":window,"window_count":used+1,"last_now":now})
        return now

    def _mac(self,domain,*fields):
        # Same HMAC construction as 03B, including independent proof.
        return _b64(hmac.new(self._key,encode([domain,*fields]).encode(),hashlib.sha256).digest())

    def _pair(self,campaign):
        return (self.account,campaign)

    def _row(self,campaign,**fields):
        return {"account":self.account,"campaign":campaign,**fields}

    def _session_scope(self,s):
        return scope({"providerId":"yandex","accountRef":s["account"],"campaignId":s["campaign"],"actorId":s["actor"]})

    def _result(self,s,token=None):
        d={"scope":self._session_scope(s),"role":s["session_role"],"sessionId":s["session_id"],"expiresAt":s["expires"]}
        if token is not None:d["token"]=token
        return d

    def _new_session(self,tx,campaign,actor,role,token,sid,expires):
        th=_token_hash(token)
        s=self._row(campaign,token_hash=th,session_id=sid,actor=actor,session_role=role,expires=expires,revoked=0)
        tx.insert("session",s)
        tx.insert("session_id",self._row(campaign,session_id=sid,token_hash=th))
        return s

    def provision_fixture(self,account,campaign,label,lifetime=MAX_SECONDS):
        """Same private synthetic fixture entry used by BootstrapService; no route."""
        if account!=self.account:reject(401,"unauthorized")
        valid_id(campaign)
        if (not isinstance(label,str) or not 1<=len(label)<=80 or len(label.encode())>256
                or not label.isprintable() or type(lifetime) is not int or not 1<=lifetime<=MAX_SECONDS):
            reject(400,"invalid")
        token,sid,actor,epoch=secrets.token_urlsafe(32),secrets.token_hex(16),secrets.token_hex(16),secrets.token_hex(16)
        def work(tx):
            now=self._now()
            control=self._control(tx)
            if control["campaign_count"]>=MAX_CAMPAIGNS:reject(429,"quota")
            end=min(self.deadline,now+lifetime)
            tx.insert("authority",self._row(campaign,label=label,epoch=epoch,lease_holder=_token_hash(token),expires=end,lease_expires=end,invite_count=0,session_count=1))
            s=self._new_session(tx,campaign,actor,"master",token,sid,end)
            tx.insert("projection",self._row(campaign,counter=0,revision=0,cursor=0))
            tx.insert("op_count",self._row(campaign,receipt_count=0))
            tx.update("control",(self.account,),{"campaign_count":control["campaign_count"]+1})
            return {**self._result(s,token),"epoch":epoch}
        return self.store.transact(work,tag="provision")

    def _check_authority(self,a,now):
        if not a or now>=a["expires"]:reject(401,"unauthorized")
        return a

    def _authority(self,tx,campaign,now):
        return self._check_authority(tx.get("authority",self._pair(campaign)),now)

    def _session(self,tx,campaign,th,now,authority=None):
        pair=self._pair(campaign)
        if authority is None:
            a,r=tx.get_many((("authority",pair),("session",(*pair,th))))
            self._check_authority(a,now)
        else:
            a=authority
            r=tx.get("session",(*pair,th))
        if not r or r["revoked"] or now>=r["expires"]:reject(401,"unauthorized")
        return r,a

    def _auth(self,tx,requested,bearer,now):
        s=scope(requested)
        if s["accountRef"]!=self.account:reject(401,"unauthorized")
        r,a=self._session(tx,s["campaignId"],_token_hash(bearer),now)
        if self._session_scope(r)!=s:reject(401,"unauthorized")
        return s,r,a

    def _master(self,tx,b,bearer,now):
        s,r,a=self._auth(tx,b["scope"],bearer,now)
        if (r["session_role"]!="master" or r["token_hash"]!=a["lease_holder"]
                or now>=a["lease_expires"] or valid_id(b["epoch"])!=a["epoch"]):
            reject(403,"forbidden")
        return s,r,a

    def invite_account(self,tx,ch):
        """Bootstrap guard: account-specific point lookup; does not reveal other accounts."""
        return self.account if tx.get("invite_code",(self.account,ch)) else None

    def _invite(self,tx,code,now,consumed=False):
        ch=_code_hash(code)
        index=tx.get("invite_code",(self.account,ch))
        if not index:reject(401,"unauthorized")
        campaign=index["campaign"]
        pair=self._pair(campaign)
        i,a=tx.get_many((("invite",(*pair,ch)),("authority",pair)))
        if not i or i["revoked"] or now>=i["expires"]:reject(401,"unauthorized")
        self._check_authority(a,now)
        if i["session_id"]:
            if not consumed:reject(401,"unauthorized")
        else:
            issuer,_=self._session(tx,campaign,i["issuer_hash"],now,a)
            if (issuer["session_role"]!="master" or a["epoch"]!=i["epoch"]
                    or a["lease_holder"]!=i["issuer_hash"] or now>=a["lease_expires"]):
                reject(401,"unauthorized")
        return i,a

    def _by_id(self,tx,campaign,sid):
        m=tx.get("session_id",(*self._pair(campaign),valid_id(sid)))
        if not m:reject(401,"unauthorized")
        s=tx.get("session",(*self._pair(campaign),m["token_hash"]))
        if not s or s["session_id"]!=sid:reject(401,"unauthorized")
        return s

    def emergency_revoke(self,account,campaign,session_id):
        """Trusted operator, outside public rate/deadline. No public invoke route."""
        if account!=self.account:reject(401,"unauthorized")
        valid_id(campaign)
        def work(tx):
            # Check configured instance ownership without requiring active status.
            c=tx.get("control",(self.account,))
            if not c or c["key_id"]!=self.key_id or c["deadline"]!=self.deadline:reject(503,"unavailable")
            s=self._by_id(tx,campaign,session_id)
            tx.update("session",(*self._pair(campaign),s["token_hash"]),{"revoked":1})
            return True
        return self.store.transact(work,tag="emergency_revoke")

    def emergency_stop(self):
        """Atomic persistent account-wide revocation via control gate.
        No enumeration or rewrite of invites/sessions; no client reopen path."""
        def work(tx):
            c=tx.get("control",(self.account,))
            if not c or c["key_id"]!=self.key_id or c["deadline"]!=self.deadline:reject(503,"unavailable")
            tx.update("control",(self.account,),{"stopped":1})
        return self.store.transact(work,tag="emergency_stop")

    def invoke(self,action,raw,bearer=None,*,authorize=None):
        """Private local entry compatible with BootstrapService. No public listener.
        Requires a trusted bootstrap authorization hook, not a raw bearer-only API.
        Separate admission transaction (including invalid attempts) then business
        serializable transaction; on unknown admission commit do not run business.
        """
        try:
            charged=self.store.transact(self._charge,tag="charge")
            def work(tx):
                now=self._now()
                if now<charged:reject(503,"unavailable")
                self._control(tx)
                b=parse(raw)
                if authorize is None:reject(401,"unauthorized")
                authorize(tx,action,b,bearer,now)
                return self._action(tx,action,b,bearer,now)
            # Even read-only checks control/session/authority in one snapshot.
            result=self.store.transact(work,readonly=action in READ_ACTIONS,tag=action)
            return 200,result
        except UnknownCommit:
            return 503,{"error":"unknown_commit"}
        except Fault as e:
            return e.status,{"error":e.code}
        except Exception:
            return 503,{"error":"storage"}

    def _action(self,tx,action,b,bearer,now):
        if action in ("issue","revoke_invite","revoke_session"):
            fields={"scope","epoch"}
            if action!="issue":fields.add("inviteId" if action=="revoke_invite" else "sessionId")
            _exact(b,fields)
            _,r,a=self._master(tx,b,bearer,now)
            campaign=a["campaign"]; pair=self._pair(campaign)
            if action=="issue":
                if a["invite_count"]>=MAX_INVITES:reject(429,"quota")
                code=secrets.token_urlsafe(32); ch=_token_hash(code); iid=secrets.token_hex(16)
                end=min(now+INVITE_TTL,r["expires"],a["expires"],a["lease_expires"])
                tx.insert("invite",self._row(campaign,code_hash=ch,invite_id=iid,epoch=a["epoch"],issuer_hash=r["token_hash"],proof_hash="",session_id="",expires=end,revoked=0))
                tx.insert("invite_code",{"account":self.account,"code_hash":ch,"campaign":campaign})
                tx.insert("invite_id",self._row(campaign,invite_id=iid,code_hash=ch))
                tx.update("authority",pair,{"invite_count":a["invite_count"]+1})
                return {"inviteId":iid,"code":PREFIX+code,"expiresAt":end}
            if action=="revoke_invite":
                iid=valid_id(b["inviteId"])
                m=tx.get("invite_id",(*pair,iid))
                if not m:reject(401,"unauthorized")
                i=tx.get("invite",(*pair,m["code_hash"]))
                if not i or i["invite_id"]!=iid:reject(401,"unauthorized")
                linked=self._by_id(tx,campaign,i["session_id"]) if i["session_id"] else None
                tx.update("invite",(*pair,i["code_hash"]),{"revoked":1})
                if linked:tx.update("session",(*pair,linked["token_hash"]),{"revoked":1})
            else:
                target=self._by_id(tx,campaign,b["sessionId"])
                if target["session_role"]!="player":reject(401,"unauthorized")
                tx.update("session",(*pair,target["token_hash"]),{"revoked":1})
            return {"revoked":True}
        if action in ("preview","join"):
            if bearer is not None:reject(400,"invalid")
            _exact(b,{"code","proof"} if action=="preview" else {"code","proof","ticket","confirm"})
            ph=_token_hash(b["proof"])
            i,a=self._invite(tx,b["code"],now,consumed=action=="join")
            campaign=a["campaign"];pair=self._pair(campaign)
            ticket=self._mac("preview-v1",i["code_hash"],ph)
            if action=="preview":
                return {"providerId":"yandex","campaignLabel":a["label"],"role":"player","expiresAt":i["expires"],"ticket":ticket}
            if b["confirm"] is not True:reject(400,"invalid")
            _token_hash(b["ticket"])
            if not hmac.compare_digest(ticket,b["ticket"]):reject(401,"unauthorized")
            if i["session_id"]:
                if not hmac.compare_digest(i["proof_hash"],ph):reject(401,"unauthorized")
                token=self._mac("game-session-v1",i["code_hash"],ph,i["session_id"])
                s,_=self._session(tx,campaign,_token_hash(token),now,a)
                if s["session_id"]!=i["session_id"]:reject(401,"unauthorized")
                return self._result(s,token)
            if a["session_count"]>=MAX_SESSIONS:reject(429,"quota")
            sid,actor=secrets.token_hex(16),secrets.token_hex(16)
            token=self._mac("game-session-v1",i["code_hash"],ph,sid)
            s=self._new_session(tx,campaign,actor,"player",token,sid,min(a["expires"],self.deadline,now+MAX_SECONDS))
            tx.update("invite",(*pair,i["code_hash"]),{"proof_hash":ph,"session_id":sid})
            tx.update("authority",pair,{"session_count":a["session_count"]+1})
            return self._result(s,token)
        if action=="verify":
            _exact(b,{"scope"})
            _,r,_=self._auth(tx,b["scope"],bearer,now)
            return self._result(r)
        if action not in ("read","state","watch","events","receipt","submit"):reject(404,"unavailable")
        _exact(b,{"scope","payload"})
        s,r,a=self._auth(tx,b["scope"],bearer,now)
        return self._game(tx,action,s,r,a,b["payload"],now)

    def _snapshot(self,s,r,a,p):
        state={"counter":p["counter"]}
        if r["session_role"]=="master":state["privateMarker"]="synthetic-master-only"
        return {"scope":s,"epoch":a["epoch"],"revision":p["revision"],"eventCursor":p["cursor"],"state":state}

    def _receipt(self,s,row):
        if not row:return None
        return {"protocol":1,"scope":s,"operationId":row["op_id"],"operationEpoch":row["operation_epoch"],
                "status":row["status"],"reason":row["reason"] or None,"epoch":row["epoch"],"revision":row["revision"]}

    def _game(self,tx,action,s,r,a,payload,now):
        campaign=a["campaign"]; pair=self._pair(campaign)
        if action in ("receipt","submit"):
            op=validate_op(payload)
            if op["scope"]!=s:reject(403,"forbidden")
            if op["kind"]!="test.increment":reject(400,"invalid")
            rk=(*pair,s["actorId"],op["id"]); fp=fingerprint(op)
            old=tx.get("receipt",rk)
            if old and old["fingerprint"]!=fp:reject(409,"id_collision")
            if action=="receipt":return {"receipt":self._receipt(s,old)}
            if old:return self._receipt(s,old)
            p,cap=tx.get_many((("projection",pair),("op_count",pair)))
            if cap["receipt_count"]>=MAX_RECEIPTS:reject(429,"quota")
            reason=""
            if r["session_role"]!="master" or r["token_hash"]!=a["lease_holder"] or now>=a["lease_expires"]:reason="forbidden"
            elif op["epoch"]!=a["epoch"]:reason="epoch"
            elif op["baseRevision"]!=p["revision"]:reason="revision"
            changes=[]
            if not reason:
                values={"counter":p["counter"]+1,"revision":p["revision"]+1,"cursor":p["cursor"]+1}
                p={**p,**values}
                changes.extend((("update","projection",pair,values),
                                ("insert","event",self._row(campaign,epoch=a["epoch"],event_type="test.increment",cursor=p["cursor"],revision=p["revision"],counter=p["counter"]),None)))
            row=self._row(campaign,actor=s["actorId"],op_id=op["id"],fingerprint=fp,status="rejected" if reason else "applied",reason=reason,
                          epoch=a["epoch"],operation_epoch=op["epoch"],revision=p["revision"])
            changes.extend((("insert","receipt",row,None),
                            ("update","op_count",pair,{"receipt_count":cap["receipt_count"]+1})))
            tx.mutate_many(changes)
            return self._receipt(s,row)
        p=tx.get("projection",pair)
        if action in ("read","state"):
            if payload is not None:reject(400,"invalid")
            return self._snapshot(s,r,a,p)
        cursor=natural(payload)
        if action=="watch":
            return {"type":"invalidate","scope":s,"epoch":a["epoch"],"eventCursor":p["cursor"],"changed":cursor!=p["cursor"]}
        if cursor>p["cursor"] or p["cursor"]-cursor>EVENT_PAGE:
            return {"scope":s,"events":[],"eventCursor":p["cursor"],"reset":True,"snapshot":self._snapshot(s,r,a,p)}
        # No deletion of events/receipts during bounded fixture lifetime.
        rows=tx.event_range(self.account,campaign,cursor,p["cursor"])
        if [x["cursor"] for x in rows]!=list(range(cursor+1,p["cursor"]+1)):
            return {"scope":s,"events":[],"eventCursor":p["cursor"],"reset":True,"snapshot":self._snapshot(s,r,a,p)}
        return {"scope":s,"events":[{"cursor":x["cursor"],"epoch":x["epoch"],"revision":x["revision"],"type":x["event_type"],"counter":x["counter"]} for x in rows],"eventCursor":p["cursor"],"reset":False}
