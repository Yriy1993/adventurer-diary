"""07B-2 bounded whole scoped generation transport, not game state authority.
Staged raw JSON pages are never visible to readers. Each page is exact PK.
"""
import base64
import hashlib
import json
from server import encode, natural, valid_id, reject
from invite_sessions import _exact

PAGE_BYTES=768
MAX_PAGES=16
MAX_VIEW_BYTES=PAGE_BYTES*MAX_PAGES
TTL=60

def hash_bytes(raw):return hashlib.sha256(raw).hexdigest()
def generation(claim,recipient,seq):return "g:"+hash_bytes(encode([claim,recipient,seq]).encode())
def manifest(raw,generation,seq,expires):
    if not 0<len(raw)<=MAX_VIEW_BYTES:reject(400,"invalid")
    return {"generation":valid_id(generation),"seq":seq,"expiresAt":expires,"bytes":len(raw),"pages":(len(raw)+PAGE_BYTES-1)//PAGE_BYTES,"sha256":hash_bytes(raw)}
def validate_manifest(m):
    _exact(m,{"generation","seq","expiresAt","bytes","pages","sha256"})
    valid_id(m["generation"]);natural(m["expiresAt"])
    if not 1<=natural(m["seq"])<=32 or not 1<=natural(m["bytes"])<=MAX_VIEW_BYTES or m["pages"]!=(m["bytes"]+PAGE_BYTES-1)//PAGE_BYTES or type(m["pages"]) is not int or not isinstance(m["sha256"],str) or len(m["sha256"])!=64 or any(c not in "0123456789abcdef" for c in m["sha256"]):reject(400,"invalid")
    return m
def decode_page(m,i,chunk):
    if type(i) is not int or not 0<=i<m["pages"] or not isinstance(chunk,str) or len(chunk)>4*((PAGE_BYTES+2)//3):reject(400,"invalid")
    try:
        raw=base64.b64decode(chunk,validate=True)
        if base64.b64encode(raw).decode()!=chunk:reject(400,"invalid")
    except (ValueError,TypeError):reject(400,"invalid")
    n=PAGE_BYTES if i<m["pages"]-1 else m["bytes"]-PAGE_BYTES*i
    if len(raw)!=n:reject(400,"invalid")
    return raw
def piece(raw,i):
    return base64.b64encode(raw[i*PAGE_BYTES:(i+1)*PAGE_BYTES]).decode()
def safe_json(raw):
    def pairs(xs):
        d={}
        for k,v in xs:
            if k in d or k in ("__proto__","prototype","constructor"):reject(400,"invalid")
            d[k]=v
        return d
    try:
        if len(raw)>MAX_VIEW_BYTES:reject(400,"invalid")
        d=json.loads(raw.decode("utf-8"),object_pairs_hook=pairs,parse_constant=lambda _:reject(400,"invalid"))
        if not isinstance(d,dict):reject(400,"invalid")
        return d
    except (ValueError,UnicodeError,RecursionError):reject(400,"invalid")

def clear_pages(tx,pair,recipient,m):
    for i in range(m["pages"]):
        k=(*pair,recipient,i)
        if tx.get("game_page",k):tx.delete("game_page",k)

def stage(tx,s,pair,recipient,claim,m,index,chunk,now,deadline,allow_first_seq=1):
    validate_manifest(m);decode_page(m,index,chunk)
    if m["generation"]!=generation(claim,recipient,m["seq"]):reject(409,"conflict")
    if not now<m["expiresAt"]<=min(now+TTL,deadline):reject(409,"conflict")
    key=(*pair,recipient);row=tx.get("game_stage",key)
    if row:
        if row["claim_id"]!=claim:reject(409,"conflict")
        if row["manifest"]:
            if row["expires"]<=now or json.loads(row["manifest"])!=m:reject(409,"conflict")
        else:
            if m["seq"]!=row["seq"]+1:reject(409,"conflict")
            tx.update("game_stage",key,{"manifest":encode(m),"seq":m["seq"],"expires":m["expiresAt"]})
    else:
        if m["seq"]!=allow_first_seq:reject(409,"conflict")
        tx.insert("game_stage",s._row(pair[1],recipient=recipient,claim_id=claim,manifest=encode(m),seq=m["seq"],expires=m["expiresAt"]))
    k=(*pair,recipient,index);old=tx.get("game_page",k)
    if old and old["chunk"]!=chunk:reject(409,"id_collision")
    if not old:tx.insert("game_page",s._row(pair[1],recipient=recipient,page_index=index,chunk=chunk))

def discard(tx,pair,recipient,claim,m,now):
    validate_manifest(m)
    row=tx.get("game_stage",(*pair,recipient))
    if not row or row["claim_id"]!=claim or not row["manifest"] or json.loads(row["manifest"])!=m or row["expires"]>now:reject(409,"conflict")
    clear_pages(tx,pair,recipient,m)
    # Keep seq fence for same claim; receipt/intent untouched.
    tx.update("game_stage",(*pair,recipient),{"manifest":"","expires":0})

def assemble(tx,pair,recipient,claim,m,now):
    validate_manifest(m);row=tx.get("game_stage",(*pair,recipient))
    if not row or row["claim_id"]!=claim or not row["manifest"] or row["expires"]<=now or json.loads(row["manifest"])!=m:reject(409,"conflict")
    parts=[]
    for i in range(m["pages"]):
        item=tx.get("game_page",(*pair,recipient,i))
        if not item:reject(409,"conflict")
        parts.append(decode_page(m,i,item["chunk"]))
    raw=b"".join(parts)
    if len(raw)!=m["bytes"] or hash_bytes(raw)!=m["sha256"]:reject(409,"conflict")
    return raw,safe_json(raw)

def cleanup_published(tx,pair,recipient,m):
    clear_pages(tx,pair,recipient,m)
    tx.delete("game_stage",(*pair,recipient))
