"""Generate isolated test data offline; optional explicit INSERT into separate
previously approved YDB. No resource creation. Never run in repo, no stdout secrets."""
import argparse, json, os, sys, time, subprocess
from pathlib import Path
from server import seed, YDBStore

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--directory",required=True)
    p.add_argument("--account",required=True)
    p.add_argument("--campaign",required=True)
    p.add_argument("--lifetime",type=int,default=600)
    p.add_argument("--confirm-isolated-test-db",action="store_true")
    p.add_argument("--endpoint")
    p.add_argument("--database")
    a=p.parse_args()
    directory=Path(a.directory).resolve()
    parent=next(x for x in directory.parents if x.is_dir())
    try:
        # git checks genuine worktrees (also worktree .git files); some managed
        # filesystems have empty .git mountpoints outside a real checkout.
        check=subprocess.run(["git","-C",str(parent),"rev-parse","--is-inside-work-tree"],
            capture_output=True,text=True,check=False)
    except OSError:p.error("git is required to verify secret directory")
    if check.returncode==0 or "not a git repository" not in check.stderr:
        p.error("credentials directory must be verified outside any Git checkout")
    if a.confirm_isolated_test_db:
        if not (a.endpoint and a.endpoint.startswith("grpcs://") and a.database and a.database.startswith("/")):
            p.error("explicit isolated test YDB endpoint/database required")
    elif a.endpoint or a.database:
        p.error("database write requires explicit isolation confirmation")
    directory.mkdir(mode=0o700,parents=True,exist_ok=False)
    os.chmod(directory,0o700)
    doc,credentials=seed(a.account,a.campaign,int(time.time()),a.lifetime)
    def write(name,obj):
        fd=os.open(directory/name,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,"w") as f:json.dump(obj,f)
    write("document.json",doc)
    write("sessions.json",{"credentials":credentials,"until":doc["expires"]})
    if a.confirm_isolated_test_db:
        import ydb
        token=sys.stdin.readline().strip()
        if not token:raise RuntimeError("read temporary IAM token from stdin")
        YDBStore(a.endpoint,a.database,ydb.AccessTokenCredentials(token)).insert(doc)
    print("Synthetic fixture created; secret files mode 0600. expires UTC unix:",doc["expires"])
if __name__=="__main__":main()
