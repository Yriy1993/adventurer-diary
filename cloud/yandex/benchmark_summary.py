"""Standard-library-only aggregation, run outside Function on durable block files."""
import hashlib
import json
import math
import statistics
import sys
from pathlib import Path

MODES=("json","sequential","batch")
QUERY_STATS="unavailable: pinned Table SDK returns ResultSets only; no query stats on data-query path"


def expected(n):return {"counter":n,"revision":n,"cursor":n,"receipts":n,"requests":6*n}


def latency(values):
    if not values:return None
    return {"count":len(values),"min_ms":round(min(values),2),"p50_ms":round(statistics.median(values),2),
            "p95_ms":round(sorted(values)[math.ceil(.95*len(values))-1],2),"mean_ms":round(statistics.mean(values),2),
            "max_ms":round(max(values),2),"first_ms":round(values[0],2),
            "subsequent_mean_ms":round(statistics.mean(values[1:]),2) if len(values)>1 else None}


def summarize(blocks,read):
    models={};refs={};counts_ok=True
    for mode in MODES:
        parts=sorted((x for x in blocks if x.get("mode")==mode),key=lambda x:x["block"])
        responses=[];samples=[];metrics={};valid=[];overhead=[];steps={};partial=[]
        if len(parts)!=2 or [p["block"] for p in parts]!=[0,1]:counts_ok=False
        for i,p in enumerate(parts):
            if (p["block"]!=i or not p.get("ok") or p.get("completed")!=30 or p.get("before")!=expected(i*5)
                or len(p.get("responses",[]))!=30 or len(p.get("samples_ms",[]))!=30
                or any(x[0]!=200 for x in p["responses"])):
                partial.append({"block":p["block"],"completed":p.get("completed",0),"ok":p.get("ok",False),
                                "error_type":p.get("error_type"),"latency":p.get("latency"),
                                "trace":p.get("trace"),"metrics_attempted":p.get("metrics")})
                break
            responses+=p["responses"];samples+=p["samples_ms"];valid.append(p["block"])
            for k,v in p["metrics"].items():
                if v is None or k in metrics and metrics[k] is None:metrics[k]=None
                else:metrics[k]=metrics.get(k,0)+v
            for k,v in p.get("business_stages",{}).items():
                row=steps.setdefault(k,{"calls":0,"ms":0.0});row["calls"]+=v["calls"];row["ms"]+=v["ms"]
            window_ms=(p["window"]["to"]-p["window"]["from"])*1000
            overhead.append({"block":i,"business_wall_ms":round(window_ms,2),
                             "outside_samples_ms":round(max(0,window_ms-sum(p["samples_ms"])),2),
                             "invocation_elapsed_ms":p.get("trace",{}).get("elapsed_ms"),
                             "driver_discovery_ms":p.get("trace",{}).get("stages",{}).get("driver_discovery",{}).get("ms"),
                             "first_ms":round(p["samples_ms"][0],2),
                             "subsequent_mean_ms":round(statistics.mean(p["samples_ms"][1:]),2)})
        refs[mode]=responses
        models[mode]={"complete_blocks":valid,"count":len(responses),"latency":latency(samples),
                      "metrics":metrics or None,"windows":[p["window"] for p in parts if "window" in p],
                      "block_overhead":overhead,"business_stages":steps,"partial":partial,
                      "responses_sha256":hashlib.sha256(json.dumps(responses,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest() if responses else None}
    counts={mode:sum(a==b for a,b in zip(refs["json"],refs[mode])) for mode in ("sequential","batch")}
    eq=counts_ok and all(len(refs[m])==60 for m in MODES) and refs["json"]==refs["sequential"]==refs["batch"]
    fresh=False
    if read and read.get("ok"):
        rows=read["models"]
        fresh=all({k:v for k,v in rows[m].items() if k!="receipt_rows"}==expected(10) and len(rows[m]["receipt_rows"])==10 and
                  set(rows[m]["receipt_rows"])=={"operation-"+str(i) for i in range(10)} and
                  all(x["same_digest"] for x in rows[m]["receipt_rows"].values()) for m in MODES)
        fresh=fresh and rows["json"]["receipt_rows"]==rows["sequential"]["receipt_rows"]==rows["batch"]["receipt_rows"]
    return {"equivalent":eq,"matched_responses":counts,"fresh_readback":fresh,"models":models,
            "readback":read,"native_ru":None,"native_function_gibh":None,"query_stats":QUERY_STATS}


def main():
    files=sorted(Path(".").glob("block-*.json"))
    blocks=[json.loads(p.read_text()) for p in files]
    read=json.loads(Path("readback.json").read_text()) if Path("readback.json").exists() else None
    result=summarize(blocks,read)
    print(json.dumps(result,sort_keys=True))
    sys.exit(0 if result["equivalent"] and result["fresh_readback"] else 1)


if __name__=="__main__":main()
