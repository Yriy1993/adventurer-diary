"""Bounded scoped party sections; same compact/paged transport envelope."""
import base64
import hashlib
import json
import zlib
from server import encode,reject
from invite_sessions import _exact
SECTION_BYTES=12288
MAX_SECTIONS=4
MAX_DECODED=SECTION_BYTES*MAX_SECTIONS
KEYS={"holds","log","receipts","requests","reserved"}
def digest(b):return hashlib.sha256(b).hexdigest()
def encode_sections(v):
    core={k:x for k,x in v.items() if k not in KEYS|{"storages"}}
    journal={k:v[k] for k in KEYS};groups=[];current=[]
    for item in v["storages"]:
        if len(encode([item]).encode())>SECTION_BYTES:reject(400,"invalid")
        if current and len(encode(current+[item]).encode())>SECTION_BYTES:groups.append(current);current=[]
        current.append(item)
    groups.append(current)
    if len(groups)>2:reject(400,"invalid")
    sections=[]
    for name,value in [("core",core)]+[("stock"+str(i),x) for i,x in enumerate(groups)]+[("journal",journal)]:
        raw=encode(value).encode()
        if len(raw)>SECTION_BYTES:reject(400,"invalid")
        sections.append({"name":name,"bytes":len(raw),"sha256":digest(raw),"data":base64.b64encode(zlib.compress(raw,6)).decode()})
    return {"format":"party-sections-v1","sections":sections}
def decode_sections(packet):
    _exact(packet,{"format","sections"})
    if packet["format"]!="party-sections-v1" or not isinstance(packet["sections"],list) or not 3<=len(packet["sections"])<=MAX_SECTIONS:reject(400,"invalid")
    values={};total=0
    def pairs(xs):
        result={}
        for k,v in xs:
            if k in result or k in ("__proto__","constructor","prototype"):reject(400,"invalid")
            result[k]=v
        return result
    for x in packet["sections"]:
        _exact(x,{"name","bytes","sha256","data"})
        if x["name"] not in ("core","stock0","stock1","journal") or x["name"] in values or type(x["bytes"]) is not int or not 1<=x["bytes"]<=SECTION_BYTES or not isinstance(x["data"],str) or len(x["data"])>16384:reject(400,"invalid")
        try:
            compressed=base64.b64decode(x["data"],validate=True)
            if base64.b64encode(compressed).decode()!=x["data"]:reject(400,"invalid")
            dec=zlib.decompressobj();raw=dec.decompress(compressed,SECTION_BYTES+1)
            if len(raw)!=x["bytes"] or not dec.eof or dec.unused_data or dec.unconsumed_tail or digest(raw)!=x["sha256"]:reject(400,"invalid")
            values[x["name"]]=json.loads(raw.decode("utf8"),object_pairs_hook=pairs,parse_constant=lambda _:reject(400,"invalid"))
            total+=len(raw)
        except (ValueError,TypeError,zlib.error,UnicodeError,RecursionError):reject(400,"invalid")
    if total>MAX_DECODED or not {"core","stock0","journal"}<=set(values) or not isinstance(values["core"],dict) or not isinstance(values["stock0"],list) or not isinstance(values.get("stock1",[]),list) or not isinstance(values["journal"],dict) or set(values["journal"])!=KEYS or (KEYS|{"storages"})&set(values["core"]):reject(400,"invalid")
    return {**values["core"],"storages":values["stock0"]+values.get("stock1",[]),**values["journal"]}
