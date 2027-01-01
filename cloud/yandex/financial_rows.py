"""Private 05F financial row access over the existing compact transaction.
No alternate ledger, arbitrary user queries, schema application on native YDB
or native credentials. Native SQL shape is exercised by the local SDK recorder.
"""
from compact_store import NativeCompactStore, logical_bytes
from server import MAX_REQUESTS

# Existing fg_* table names/keys, plus candidate finish marker already in 05E.
FIELDS={
 "control":(("account",),{"account","policy","operator_campaign","reason","snapshot"},
             {"fence","paused","last_now","command_count"},{"snapshot"}),
 "attempt":(("account","attempt"),{"account","attempt","campaign","actor","session","mode","state","op_id","op_fp","evidence"},
             {"ts","bytes","reserved","cost","fence","finished_at"},{"evidence","finished_at"}),
 "audit":(("account","seq"),{"account","action"},{"seq","ts","fence"},set()),
}
ATTEMPT_LIMIT=MAX_REQUESTS+5+1

def _ident(k):return "`"+k+"`"

class FinancialRows:
    """Fixed tables and complete primary keys, except bounded account prefix.
    SQLite reference and NativeCompactStore.Transaction share the same logic;
    no native batch or independent commit. NULL only for declared nullable fields.
    """
    @staticmethod
    def _query(tx,table,columns,params,statement,mode):
        keys,texts,ints,nullable=FIELDS[table]
        args={}
        declarations=[]
        for alias,(field,value) in params.items():
            if field not in texts|ints:raise ValueError("financial column")
            if value is None:
                if field not in nullable:raise ValueError("non-null financial field")
                raise ValueError("null should be an explicit statement literal")
            if field in texts:
                if not isinstance(value,str):raise ValueError("financial text")
                typ="Utf8"
            else:
                if type(value) is not int or not 0<=value<2**63:raise ValueError("financial integer")
                typ="Uint64"
            if tx.native:
                declarations.append("DECLARE $"+alias+" AS "+typ+";")
                args["$"+alias]=value
            else:args[alias]=value
        if mode!="read" and tx.readonly:raise ValueError("financial readonly transaction")
        q=(" ".join(declarations)+" "+statement) if tx.native else statement.replace("$",":")
        tx.executions+=1
        rows=tx.executor(q,args)
        size=sum(logical_bytes(r) for r in rows) if mode=="read" else logical_bytes(args)
        tx.metrics.append(("fg_"+table,mode,len(rows) if mode=="read" else 1,size))
        return rows

    @staticmethod
    def _keys(table,key):
        keys=FIELDS[table][0]
        if len(key)!=len(keys):raise ValueError("financial full key required")
        p={"k_"+k:(k,v) for k,v in zip(keys,key)}
        where=" AND ".join(_ident(k)+"=$k_"+k for k in keys)
        return where,p

    def get(self,tx,table,key):
        where,p=self._keys(table,key)
        rows=self._query(tx,table,None,p,f"SELECT * FROM fg_{table} WHERE {where};","read")
        if len(rows)>1:raise RuntimeError("financial point key")
        if rows and tuple(rows[0][k] for k in FIELDS[table][0])!=tuple(key):
            raise RuntimeError("financial wrong row")
        return rows[0] if rows else None

    def attempts(self,tx,account):
        rows=self._query(tx,"attempt",None,{"k_account":("account",account)},
            f"SELECT * FROM fg_attempt WHERE account=$k_account LIMIT {ATTEMPT_LIMIT};","read")
        if len(rows)>ATTEMPT_LIMIT or any(r["account"]!=account for r in rows):raise RuntimeError("financial account range")
        return rows

    def insert(self,tx,table,row):
        keys,texts,ints,nullable=FIELDS[table]
        if set(row)!=(texts|ints) and not (table=="attempt" and set(row)==(texts|ints)-{"finished_at"}):
            raise ValueError("financial row shape")
        params={};values=[]
        for k,v in row.items():
            if v is None:
                if k not in nullable:raise ValueError("financial null")
                values.append("NULL")
            else:
                alias="v_"+k; params[alias]=(k,v);values.append("$"+alias)
        # 05A SQLite schema has no finished_at; old insert explicitly omits it.
        q=f"INSERT INTO fg_{table} ({', '.join(map(_ident,row))}) VALUES ({', '.join(values)});"
        self._query(tx,table,None,params,q,"insert")

    def update(self,tx,table,key,values):
        keys,texts,ints,nullable=FIELDS[table]
        if not values or not set(values)<=(texts|ints)-set(keys):raise ValueError("financial update")
        where,p=self._keys(table,key);fields=[]
        for k,v in values.items():
            if v is None:
                if k not in nullable:raise ValueError("financial null")
                fields.append(_ident(k)+"=NULL")
            else:
                alias="v_"+k;p[alias]=(k,v);fields.append(_ident(k)+"=$"+alias)
        self._query(tx,table,None,p,f"UPDATE fg_{table} SET {', '.join(fields)} WHERE {where};","update")

ROWS=FinancialRows()

class FinancialRecorderStore(NativeCompactStore):
    """Explicit *local* wrapper around the pre-existing SDK recorder pool.
    No caller-supplied pool/driver/endpoint; batch fixed off. The local SQLite
    recorder is not a YDB parser or evidence for real native isolation."""
    def __init__(self,path,*,fixture_only=False):
        if fixture_only is not True:raise ValueError("local recorder only")
        from test_compact import Recorder
        self.path=path
        self.recorder=Recorder(path)
        super().__init__(self.recorder,batch=False)
