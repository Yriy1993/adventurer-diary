"""Loopback native WS fixture; emulates Gateway events, not Yandex network."""
import asyncio, json, os, sys, time, uuid
from aiohttp import web, WSMsgType
from server import SQLiteStore, dispatch, seed, encode

async def main():
    directory=sys.argv[1]
    fixture=os.path.join(directory,"fixture.json")
    db=SQLiteStore(os.path.join(directory,"local.sqlite"))
    now=int(time.time())
    d,creds=seed("synthetic-account","synthetic-campaign",now)
    db.insert(d)
    fd=os.open(fixture,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,"w") as f:json.dump({"credentials":creds,"until":d["expires"]},f)
    until=d["expires"];links={}
    async def push(targets):
        for cid in targets:
            ws=links.get(cid)
            if ws and not ws.closed:
                try:await ws.send_str('{"type":"wake"}')
                except Exception:pass
    async def rpc(req):
        e={"path":"/v1/rpc","httpMethod":"POST","headers":dict(req.headers),"body":await req.text()}
        out=dispatch(e,db,int(time.time()),until,notifier=lambda targets:asyncio.create_task(push(targets)))
        return web.Response(status=out["statusCode"],headers=out["headers"],text=out["body"])
    async def websocket(req):
        cid=uuid.uuid4().hex
        def event(kind,body=""):
            return {"path":"/v1/ws","httpMethod":"GET","requestContext":{"eventType":kind,"connectionId":cid},
                "queryStringParameters":dict(req.query),"headers":dict(req.headers),"body":body}
        out=dispatch(event("CONNECT"),db,int(time.time()),until)
        if out["statusCode"]!=200:return web.Response(status=out["statusCode"],text=out["body"])
        ws=web.WebSocketResponse(protocols=("anb-v1",),max_msg_size=8192)
        await ws.prepare(req);links[cid]=ws
        try:
            async for msg in ws:
                if msg.type==WSMsgType.TEXT:
                    out=dispatch(event("MESSAGE",msg.data),db,int(time.time()),until)
                    await ws.send_str(out["body"])
                    if out["statusCode"]!=200:await ws.close()
                else:await ws.close()
        finally:
            links.pop(cid,None);dispatch(event("DISCONNECT"),db,int(time.time()),until)
        return ws
    app=web.Application(client_max_size=8192)
    app.router.add_post("/v1/rpc",rpc);app.router.add_get("/v1/ws",websocket)
    runner=web.AppRunner(app,access_log=None)
    await runner.setup();site=web.TCPSite(runner,"127.0.0.1",0);await site.start()
    print(site._server.sockets[0].getsockname()[1],flush=True)
    await asyncio.Event().wait()
if __name__=="__main__":asyncio.run(main())
