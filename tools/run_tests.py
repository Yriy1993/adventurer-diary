#!/usr/bin/env python3
"""Explicit allowlist runner for isolated, autonomous tests. Never runs browsers,
live MQTT/YDB, provisioning, diagnostic probes with external side effects."""
import argparse, importlib.util, json, os, re, shutil, signal, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
REGISTRY=ROOT/'tools/test-registry.json'
def run_child(cmd,cwd,env,seconds):
    opts={'cwd':cwd,'env':env,'stdout':subprocess.PIPE,'stderr':subprocess.STDOUT,'text':True,'encoding':'utf-8','errors':'replace'}
    if os.name=='nt':opts['creationflags']=subprocess.CREATE_NEW_PROCESS_GROUP
    else:opts['start_new_session']=True
    p=subprocess.Popen(cmd,**opts)
    try:out,_=p.communicate(timeout=seconds);return p.returncode,out
    except subprocess.TimeoutExpired:
        if os.name=='nt':subprocess.run(['taskkill','/PID',str(p.pid),'/T','/F'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        else:
            try:os.killpg(p.pid,signal.SIGKILL)
            except ProcessLookupError:pass
        out,_=p.communicate();return 124,out+'\nTIMEOUT\n'
def missing(req,cwd,env):
    if req=='python':return False
    if req in ('node','git'):return shutil.which(req,path=env.get('PATH')) is None
    if req.startswith('py-module:'):return importlib.util.find_spec(req.split(':',1)[1]) is None
    if req.startswith('node-module:'):
        if not shutil.which('node',path=env.get('PATH')):return True
        c,_=run_child(['node','-e','require.resolve(process.argv[1])',req.split(':',1)[1]],cwd,env,5);return c!=0
    if req=='node-websocket':
        if not shutil.which('node',path=env.get('PATH')):return True
        c,_=run_child(['node','-e','process.exit(typeof WebSocket==="function"?0:1)'],cwd,env,5);return c!=0
    return True # unknown prerequisite fails closed
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--group',choices=['quick','full','cloud','evidence'],default='quick')
    parser.add_argument('--list',action='store_true');parser.add_argument('--logs-dir',type=Path);parser.add_argument('--json-out',type=Path)
    args=parser.parse_args();reg=json.loads(REGISTRY.read_text(encoding='utf-8'))
    build=re.search(r"var BUILD = '(\d+)'",(ROOT/'index.html').read_text(encoding='utf-8')).group(1)
    # No inherited service tokens, endpoints, or historic scenario flags. Only
    # local runtime resolution / platform essentials and the actual candidate.
    allowed={'PATH','HOME','USERPROFILE','SYSTEMROOT','WINDIR','TEMP','TMP','TMPDIR','LANG','LC_ALL','NODE_PATH','VIRTUAL_ENV','PYTHONHOME','PYTHONPATH','PATHEXT','COMSPEC'}
    env={k:v for k,v in os.environ.items() if k.upper() in allowed};env['SELFTEST_BUILD']=build;env['PYTHONDONTWRITEBYTECODE']='1'
    selected=[e for e in reg['entries'] if e.get('safe') is True and args.group in e.get('groups',[]) and e.get('category') in ('game','guard','cloud-local','evidence')]
    if args.list:
        for e in selected:print(e['id'],':',' '.join(e['command']),'(cwd '+e['cwd']+')')
        return 0
    results=[]
    for e in selected:
        cwd=(ROOT/e['cwd']).resolve()
        if cwd!=ROOT and ROOT not in cwd.parents:raise ValueError('Unsafe cwd')
        cmd=list(e['command'])
        if not cmd or cmd[0] not in ('python','node'):raise ValueError('Unsafe command')
        if cmd[0]=='python':cmd[0]=sys.executable
        absent=[r for r in e['prerequisites'] if missing(r,cwd,env)]
        if absent:status,code,out,reason='SKIP',None,'','missing '+', '.join(absent)
        else:
            code,out=run_child(cmd,cwd,env,int(e['timeout_seconds']))
            status='PASS' if code==0 else 'FAIL';reason='timeout' if code==124 else 'exit '+str(code)
        print(f"{status:4} {e['id']}  {reason}",flush=True)
        if status=='FAIL':print('\n'.join(out.splitlines()[-12:]),flush=True)
        if args.logs_dir:
            args.logs_dir.mkdir(parents=True,exist_ok=True)
            (args.logs_dir/(re.sub(r'[^a-zA-Z0-9._-]','_',e['id'])+'.log')).write_text(out,encoding='utf-8')
        results.append({'id':e['id'],'status':status,'exit':code,'reason':reason,'category':e['category']})
    counts={s:sum(r['status']==s for r in results) for s in ('PASS','FAIL','SKIP')}
    print(f"BUILD {build} / {args.group}: {counts}; counts are invocations, not unique assertions or live coverage.")
    if args.json_out:args.json_out.write_text(json.dumps({'build':build,'group':args.group,'counts':counts,'results':results},indent=2)+'\n',encoding='utf-8')
    return 1 if counts['FAIL'] else 0
if __name__=='__main__':raise SystemExit(main())
