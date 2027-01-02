"""CLOUD-04A compact row persistence. Local SQLite model + native YDB adapter.
No endpoint discovery/provisioning or automatic schema deployment.
"""
import sqlite3
import re
import threading
from dataclasses import dataclass


@dataclass(frozen=True)
class Table:
    keys: tuple
    text: tuple
    ints: tuple

    @property
    def fields(self):
        return self.text + self.ints

    def type(self, name):
        return "Utf8" if name in self.text else "Uint64"


AC = ("account", "campaign")
TABLES = {
    "control": Table(("account",), ("account","key_id"), ("deadline","stopped","campaign_count")),
    "budget": Table(("account",), ("account",), ("requests","window_id","window_count","last_now")),
    "authority": Table(AC, AC+("label","epoch","lease_holder"), ("expires","lease_expires","invite_count","session_count")),
    "invite": Table(AC+("code_hash",), AC+("code_hash","invite_id","epoch","issuer_hash","proof_hash","session_id"), ("expires","revoked")),
    "invite_code": Table(("account","code_hash"), ("account","code_hash","campaign"), ()),
    "invite_id": Table(AC+("invite_id",), AC+("invite_id","code_hash"), ()),
    "session": Table(AC+("token_hash",), AC+("token_hash","session_id","actor","session_role"), ("expires","revoked")),
    "session_id": Table(AC+("session_id",), AC+("session_id","token_hash"), ()),
    "projection": Table(AC, AC, ("counter","revision","cursor")),
    "op_count": Table(AC, AC, ("receipt_count",)),
    "receipt": Table(AC+("actor","op_id"), AC+("actor","op_id","fingerprint","status","reason","epoch","operation_epoch"), ("revision",)),
    "event": Table(AC+("cursor",), AC+("epoch","event_type"), ("cursor","revision","counter")),
}
# Separate opt-in fixture tables in the SAME compact transaction. Not included
# in the default/native schema; no automatic production migration.
GAME_TABLES = {
    "game_room": Table(AC, AC+("bindings","active_actor","active_id"), ("op_count","party_rev","paging","property_domain","battle_domain","records_domain")),
    "game_op": Table(AC+("actor","op_id"), AC+("actor","op_id","fingerprint","operation","phase","reply"), ()),
    "game_view": Table(AC+("actor",), AC+("actor","view","manifest"), ("revision","cursor")),
    "game_stage": Table(AC+("recipient",), AC+("recipient","claim_id","manifest"), ("seq","expires")),
    "game_page": Table(AC+("recipient","page_index"), AC+("recipient","chunk"), ("page_index",)),
}
EVENT_PAGE = 32


def table_spec(table):
    if table in TABLES:return TABLES[table]
    if table in GAME_TABLES:return GAME_TABLES[table]
    raise ValueError("unknown table")


def logical_bytes(row):
    # Scalar value payload only; not SQL, wire encoding or physical DB bytes.
    return sum(len(v.encode("utf-8")) if isinstance(v,str) else 8 for v in row.values())


def name(table):
    table_spec(table)
    return "cloud04a_" + table


def ident(field):
    return chr(96)+field+chr(96)


def ddl(native=True,game_fixture=False):
    queries = []
    for table,t in {**TABLES,**(GAME_TABLES if game_fixture else {})}.items():
        cols = ", ".join(f"{ident(k)} {t.type(k) if native else ('TEXT' if k in t.text else 'INTEGER')} NOT NULL" for k in t.fields)
        queries.append(f"CREATE TABLE {' ' if native else 'IF NOT EXISTS '}{name(table)} ({cols}, PRIMARY KEY ({', '.join(map(ident,t.keys))}));".replace("TABLE  ","TABLE "))
    return "\n".join(queries)+"\n"


class UnknownCommit(Exception):
    """Caller's observation cannot distinguish committed vs not committed."""


class Transaction:
    """Only predefined point keys and one bounded event range; no arbitrary SQL.
    native flag changes query syntax only. Values always parameter-bound.
    Capture numeric logical row/write metrics, never keys/values or credentials.
    """
    def __init__(self, executor, native=False, readonly=False, execute_many=None):
        self.executor, self.native, self.readonly = executor,native,readonly
        self.execute_many = execute_many
        self.metrics = []
        self.executions = 0  # SDK execute calls; not network packet/prepare/commit count.

    def _query(self, table, sql, params, mode):
        t = table_spec(table)
        if self.native:
            # One DECLARE per actual parameter; names in code-controlled schema.
            declarations = " ".join(f"DECLARE ${p} AS {t.type(p.removeprefix('v_').removeprefix('k_')) if p != 'end_cursor' else 'Uint64'};" for p in params)
            query = declarations+" "+sql
            args = {"$"+k:v for k,v in params.items()}
        else:
            query = sql.replace("$",":")
            args = params
        self.executions += 1
        rows = self.executor(query,args)
        size = logical_bytes(params) if mode!="read" else sum(logical_bytes(r) for r in rows)
        self.metrics.append((table,mode,len(rows) if mode=="read" else 1,size))
        return rows

    @staticmethod
    def _keys(table, key):
        t = table_spec(table)
        if len(key)!=len(t.keys):
            raise ValueError("incomplete primary key")
        return {"k_"+k:v for k,v in zip(t.keys,key)}

    def _point(self, table, key):
        t = table_spec(table)
        p = self._keys(table,key)
        where = " AND ".join(f"{ident(k)}=$k_{k}" for k in t.keys)
        return table,f"SELECT {', '.join(map(ident,t.fields))} FROM {name(table)} WHERE {where};",p,"read"

    def get(self, table, key):
        rows = self._query(*self._point(table,key))
        if len(rows)>1:
            raise RuntimeError("primary key not unique")
        return rows[0] if rows else None

    def _batch(self, statements, *, reads):
        """One multi-expression prepared YQL in the SAME transaction. No COMMIT.
        Per-statement typed, disjoint parameters. Sequential reference fallback
        only in local model; native errors are propagated, never blindly retried.
        """
        if not 1<=len(statements)<=4:
            raise ValueError("unbounded batch")
        if not self.native or self.execute_many is None:
            return [self._query(*x) for x in statements]
        decl, sqls, args = [],[],{}
        for n,(table,sql,p,mode) in enumerate(statements):
            t=table_spec(table)
            if (mode=="read")!=reads:
                raise ValueError("mixed batch")
            names={key:f"b{n}_{key}" for key in p}
            for key,value in p.items():
                field=key.removeprefix('v_').removeprefix('k_')
                typ=t.type(field)
                alias=names[key]
                decl.append(f"DECLARE ${alias} AS {typ};")
                args["$"+alias]=value
            sqls.append(re.sub(r"\$([A-Za-z0-9_]+)",lambda m:"$"+names[m.group(1)],sql))
        self.executions += 1
        sets=self.execute_many(" ".join(decl+sqls),args)
        if reads:
            if len(sets)!=len(statements):
                raise RuntimeError("batch result set count")
        elif any(sets):
            raise RuntimeError("unexpected write result")
        else:
            sets=[[] for _ in statements]
        for (table,_,p,mode),rows in zip(statements,sets):
            size=logical_bytes(p) if mode!="read" else sum(logical_bytes(r) for r in rows)
            self.metrics.append((table,mode,len(rows) if mode=="read" else 1,size))
        return sets

    def get_many(self, points):
        """Bounded independent, full-PK reads. Result order is validated; an
        empty result set represents precisely its missing row, not another key.
        """
        if not 1<=len(points)<=4:raise ValueError("unbounded batch")
        # Validate every point before executing any database statement.
        specs=[self._point(table,key) for table,key in points]
        sets=self._batch(specs,reads=True)
        result=[]
        for (table,key),rows in zip(points,sets):
            t=table_spec(table)
            if len(rows)>1:raise RuntimeError("primary key not unique")
            row=rows[0] if rows else None
            if row is not None and (set(row)!=set(t.fields) or tuple(row[k] for k in t.keys)!=tuple(key)):
                raise RuntimeError("batch result row mismatch")
            result.append(row)
        return tuple(result)

    def _insert(self, table, row):
        t = table_spec(table)
        if self.readonly or set(row)!=set(t.fields):
            raise ValueError("invalid insert")
        p = {"v_"+k:row[k] for k in t.fields}
        return table,f"INSERT INTO {name(table)} ({', '.join(map(ident,t.fields))}) VALUES ({', '.join('$v_'+k for k in t.fields)});",p,"insert"

    def insert(self, table, row):
        self._query(*self._insert(table,row))

    def _update(self, table, key, values):
        t = table_spec(table)
        if self.readonly or not values or not set(values)<=set(t.fields)-set(t.keys):
            raise ValueError("invalid update")
        p = self._keys(table,key)
        p.update({"v_"+k:v for k,v in values.items()})
        where = " AND ".join(f"{ident(k)}=$k_{k}" for k in t.keys)
        fields = ", ".join(f"{ident(k)}=$v_{k}" for k in values)
        # Caller reads target in same serializable transaction before modifying.
        return table,f"UPDATE {name(table)} SET {fields} WHERE {where};",p,"update"

    def update(self, table, key, values):
        self._query(*self._update(table,key,values))

    def delete(self,table,key):
        """Exact bounded fixture cleanup; no table/range deletion."""
        if self.readonly or table not in ("game_page","game_stage"):raise ValueError("invalid delete")
        t=table_spec(table);p=self._keys(table,key)
        where=" AND ".join(f"{ident(k)}=$k_{k}" for k in t.keys)
        self._query(table,f"DELETE FROM {name(table)} WHERE {where};",p,"delete")

    def mutate_many(self, changes):
        """Up to four independent, full-PK writes in one YQL. No COMMIT, no
        UPSERT substitution, no DDL/BATCH UPDATE, no dependence on write order.
        """
        if self.readonly or not 1<=len(changes)<=4:raise ValueError("invalid write batch")
        specs=[]; seen=set()
        for mode,table,key_or_row,values in changes:
            t=table_spec(table)
            if mode=="insert" and values is None:
                spec=self._insert(table,key_or_row)
                key=tuple(key_or_row[k] for k in t.keys)
            elif mode=="update":
                spec=self._update(table,key_or_row,values)
                key=tuple(key_or_row)
            else:raise ValueError("invalid mutation")
            ident_key=(table,key)
            if ident_key in seen:raise ValueError("dependent write batch")
            seen.add(ident_key)
            specs.append(spec)
        self._batch(specs,reads=False)

    def event_range(self, account,campaign,after,end):
        t = TABLES["event"]
        if not 0<=after<=end or end-after>EVENT_PAGE:
            raise ValueError("unbounded event range")
        q = f"SELECT {', '.join(map(ident,t.fields))} FROM {name('event')} WHERE {ident('account')}=$k_account AND {ident('campaign')}=$k_campaign AND {ident('cursor')}>$k_cursor AND {ident('cursor')}<=$end_cursor ORDER BY {ident('cursor')} LIMIT {EVENT_PAGE};"
        rows = self._query("event",q,{"k_account":account,"k_campaign":campaign,"k_cursor":after,"end_cursor":end},"read")
        if len(rows)>EVENT_PAGE:
            raise RuntimeError("event cap")
        return rows


class SQLiteCompactStore:
    """Local reference. BEGIN IMMEDIATE serializes real independent connections.
    A read transaction uses BEGIN, with a mutation guard on every write.
    Fault injection only in tests; no data or SQL parameters in metrics.
    """
    def __init__(self,path,*,game_fixture=False):
        self.game_fixture=game_fixture is True
        self.path=path
        self.metrics=[]
        self._lock=threading.Lock()
        self.fail_before=None
        self.unknown_after=None
        with sqlite3.connect(path) as con:
            con.executescript(ddl(False,self.game_fixture))

    def transact(self,fn,readonly=False,tag=""):
        con=sqlite3.connect(self.path,timeout=5,isolation_level=None)
        con.row_factory=sqlite3.Row
        def execute(q,p):
            rows=con.execute(q,p)
            return [dict(r) for r in rows] if rows.description else []
        tx=Transaction(execute,readonly=readonly)
        try:
            con.execute("BEGIN" if readonly else "BEGIN IMMEDIATE")
            result=fn(tx)
            if self.fail_before==tag:
                self.fail_before=None
                raise RuntimeError("injected rollback")
            con.commit()
            with self._lock:
                self.metrics.extend(tx.metrics)
            if self.unknown_after==tag:
                self.unknown_after=None
                raise UnknownCommit()
            return result
        except BaseException:
            con.rollback()
            raise
        finally:
            con.close()


class NativeCompactStore:
    """Native YDB Table SDK adapter, accepts a *trusted constructed* SessionPool.
    No driver creation/network performed here. Explicit single attempt;
    unknown commit is a client recovery condition, not a blind internal retry.
    Batch is opt-in until the optimized live proof can be completed; default
    preserves the CLOUD-04B sequential SDK path.
    """
    def __init__(self,pool,*,batch=False):
        import ydb
        if type(batch) is not bool:raise ValueError("explicit boolean batch mode")
        self.ydb,self.pool,self.batch=ydb,pool,batch

    def transact(self,fn,readonly=False,tag=""):
        ydb=self.ydb
        def work(session):
            # Serializable even for read-only; separate flag prevents writes.
            # Must see authority, revoke, control and projection consistently.
            transaction=session.transaction(ydb.SerializableReadWrite())
            settings=ydb.BaseRequestSettings().with_timeout(3).with_operation_timeout(2)
            def execute_many(q,p):
                prepared=session.prepare(q,settings=settings)
                sets=transaction.execute(prepared,p,commit_tx=False,settings=settings)
                return [[{k:r[k] for k in r.keys()} for r in result.rows] for result in sets]
            def execute(q,p):
                return [r for result in execute_many(q,p) for r in result]
            tx=Transaction(execute,native=True,readonly=readonly,execute_many=execute_many if self.batch else None)
            try:
                result=fn(tx)
            except BaseException:
                try:transaction.rollback(settings=settings)
                except Exception:pass
                raise
            try:
                transaction.commit(settings=settings)
            except Exception:
                # Any ambiguous or even definitive commit failure is treated
                # conservatively; caller checks same receipt/ID. No raw detail.
                try:transaction.rollback(settings=settings)
                except Exception:pass
                raise UnknownCommit() from None
            return result
        return self.pool.retry_operation_sync(work,retry_settings=ydb.RetrySettings(max_retries=0,idempotent=False))
