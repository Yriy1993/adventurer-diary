#!/usr/bin/env bash
# Explicitly approved short test only. Run in authorized YC CLI Cloud Shell.
# No production resources, permanent services, tokens or passwords.
set -euo pipefail
umask 077
[[ $# == 2 && "$2" == "confirmed-cloud02d-test" ]] || { echo "Usage: $0 FOLDER confirmed-cloud02d-test"; exit 2; }
FOLDER="$1"
[[ "$FOLDER" =~ ^[a-z0-9]{20}$ ]] || exit 2
SOURCE="$(cd "$(dirname "$0")" && pwd)"
W="$(mktemp -d)"
cd "$W"
PREFIX="cloud02d-$(openssl rand -hex 5)"
DB="$PREFIX-db"; FN="$PREFIX-fn"; RUNTIME="$PREFIX-dbsa"; INVOKER="$PREFIX-invoker"; GW="$PREFIX-gw"
ycq() { yc --folder-id "$FOLDER" --no-pager --format json "$@"; }
getid() { jq -er '.id'; }
clean=0
cleanup() {
  set +e
  [[ "$clean" == 0 ]] || return
  clean=1
  echo "CLEANUP start"
  # Unique names generated in this invocation; never delete existing diagnostics.
  local resource unresolved=0 gateway_absent=1
  if [[ -f gw.attempt ]]; then
    ycq serverless api-gateway delete "$GW" >/dev/null 2>&1 || true
    if ! ycq serverless api-gateway list | jq -e --arg n "$GW" 'all(.[];.name!=$n)' >/dev/null; then
      # Independent emergency close before second delete. Do not silently report success.
      ycq serverless api-gateway stop "$GW" >/dev/null 2>&1 || true
      ycq serverless api-gateway delete "$GW" >/dev/null 2>&1 || true
    fi
    if ycq serverless api-gateway list | jq -e --arg n "$GW" 'all(.[];.name!=$n)' >/dev/null; then echo "Gateway absent"; else
      echo "CRITICAL Gateway absence unconfirmed: $GW; immediate operator cleanup required"
      gateway_absent=0; unresolved=1
    fi
    echo "Gateway window seconds through deletion check: $(( $(date +%s) - $(cat gw.attempt) ))"
  fi
  if [[ -n "${WATCHDOG:-}" && "$gateway_absent" == 1 ]]; then kill "$WATCHDOG" 2>/dev/null || true; wait "$WATCHDOG" 2>/dev/null || true; fi
  [[ ! -f fn.attempt ]] || ycq serverless function delete "$FN" >/dev/null 2>&1 || true
  [[ ! -f db.attempt ]] || ycq ydb database delete "$DB" >/dev/null 2>&1 || true
  [[ ! -f invoker.attempt ]] || ycq iam service-account delete "$INVOKER" >/dev/null 2>&1 || true
  [[ ! -f runtime.attempt ]] || ycq iam service-account delete "$RUNTIME" >/dev/null 2>&1 || true
  for resource in "serverless api-gateway" "serverless function" "ydb database" "iam service-account"; do
    # shellcheck disable=SC2086
    if ycq $resource list | jq -e --arg p "$PREFIX" 'all(.[];(.name|startswith($p)|not))' >/dev/null; then echo "CLEAN $resource"; else echo "CRITICAL unresolved $resource prefix=$PREFIX"; unresolved=1; fi
  done
  cd /
  rm -rf "$W"
  if (( unresolved )); then exit 9; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
echo "TEST prefix=$PREFIX; prior cost model: <=70 planned gateway requests plus JWKS, <0.02 RUB gateway above free; no hard cap."
for cmd in yc jq python3 openssl timeout; do command -v "$cmd" >/dev/null; done
# Preflight folder/cloud public binding readback, verify operator's access before creation.
CLOUD=$(ycq resource-manager folder get "$FOLDER" | jq -er '.cloud_id')
for resource in folder cloud; do
  id="$FOLDER"; [[ "$resource" == folder ]] || id="$CLOUD"
  ycq resource-manager "$resource" list-access-bindings "$id" > access.json
  if grep -Eq 'allUsers|allAuthenticatedUsers' access.json; then echo "BLOCKED inherited public binding"; exit 3; fi
done
# Collision check also verifies listing rights, then mark every creation attempt for cleanup.
for resource in "serverless api-gateway" "serverless function" "ydb database" "iam service-account"; do
  # shellcheck disable=SC2086
  ycq $resource list | jq -e --arg p "$PREFIX" 'all(.[];(.name|startswith($p)|not))' >/dev/null
done
cp "$SOURCE"/{server.py,jwt_live_handler.py,jwt_live_probe.py,requirements.txt} .
touch db.attempt
ycq ydb database create "$DB" --serverless --sls-enable-throttling-rcu --sls-throttling-rcu 10 --sls-provisioned-rcu 0 --sls-storage-size 1GB > db.json
DBID=$(getid < db.json)
echo "DB created $DBID"
ycq ydb database get "$DBID" > db.json
jq '{status,serverless_database,endpoint_present:(.endpoint!=null)}' db.json
ENDPOINT=$(jq -er '.endpoint' db.json)
DBPATH="${ENDPOINT#*database=}"; ENDPOINT="${ENDPOINT%%/\?database=*}"
[[ "$ENDPOINT" == grpcs://* && "$DBPATH" == */"$DBID" ]] || { echo "BLOCKED DB connection format"; exit 4; }
jq -e '.serverless_database.enable_throttling_rcu_limit==true and (.serverless_database.throttling_rcu_limit|tonumber)==10 and (.serverless_database.storage_size_limit|tonumber)==1073741824 and ((.serverless_database.provisioned_rcu_limit//"0")|tonumber)==0' db.json >/dev/null
touch runtime.attempt
RID=$(ycq iam service-account create "$RUNTIME" | getid)
touch invoker.attempt
IID=$(ycq iam service-account create "$INVOKER" | getid)
echo "SA created runtime=$RID invoker=$IID"
ycq ydb database add-access-binding "$DBID" --role ydb.editor --service-account-id "$RID" >/dev/null
touch fn.attempt
FID=$(ycq serverless function create "$FN" | getid)
echo "Function created $FID"
ycq serverless function add-access-binding "$FID" --role serverless.functions.invoker --service-account-id "$IID" >/dev/null
ycq serverless function list-access-bindings "$FID" > access.json
grep -q "$IID" access.json
if grep -Eq 'allUsers|allAuthenticatedUsers' access.json; then echo "BLOCKED Function public"; exit 5; fi
# Set separate timeout and no provisioned instances; prepare only private Function.
mkdir package
cp server.py jwt_live_handler.py requirements.txt package/
UNTIL=$(( $(date +%s) + 580 ))
ycq serverless function version create --function-id "$FID" --runtime python312 --entrypoint jwt_live_handler.handler --memory 256MB --execution-timeout 15s --source-path package --service-account-id "$RID" --no-logging --concurrency 1 --environment "CLOUD02_ENABLED=1,CLOUD02_UNTIL=$UNTIL,CLOUD02_YDB_DATABASE=$DBPATH,CLOUD02_YDB_ENDPOINT=$ENDPOINT,CLOUD02D_DB_ID=$DBID,CLOUD02_ORIGIN=https://cloud02d.invalid" > version.json
jq '{id,status,resources,execution_timeout,concurrency,log_options}' version.json
ycq serverless function set-scaling-policy "$FID" --tag '$latest' --zone-instances-limit 2 --zone-requests-limit 2 --provisioned-instances-count 0 >/dev/null
ycq serverless function list-scaling-policies "$FID"
python3 jwt_live_probe.py make "$UNTIL"
ycq serverless function invoke "$FID" --data-file init.json > prepared.json
python3 - <<'PY'
import json
with open("prepared.json") as f: r=json.load(f)
assert r=={"prepared":True}, "private fixture not prepared"
print("Private fixture prepared")
PY
# Need at least 180 s remaining to complete; no publication otherwise.
[[ $(( UNTIL-$(date +%s) )) -ge 180 ]] || { echo "BLOCKED insufficient handler window"; exit 6; }
python3 jwt_live_probe.py spec
date +%s > gw.attempt
# Separate emergency close watchdog, armed before creation (460s, 140s cleanup margin).
( sleep 460; ycq serverless api-gateway delete "$GW" >/dev/null 2>&1 || true ) &
WATCHDOG=$!
ycq serverless api-gateway create "$GW" --spec gateway.json --no-logging --execution-timeout 15s > gateway-result.json
GID=$(getid < gateway-result.json)
DOMAIN=$(jq -er '.domain' gateway-result.json)
[[ "$DOMAIN" =~ ^[a-z0-9.-]+\.apigw\.yandexcloud\.net$ ]] || { echo "BLOCKED unknown gateway domain"; exit 7; }
echo "Gateway created (address withheld)"
python3 jwt_live_probe.py spec "$DOMAIN" "$FID" "$IID"
ycq serverless api-gateway update "$GID" --spec gateway.json --no-logging --execution-timeout 15s >/dev/null
# Bounded test; cleanup on any failed prerequisite/timeout.
remaining=$(( UNTIL-$(date +%s)-10 ))
(( remaining>0 )) || exit 8
(( remaining<=180 )) || remaining=180
timeout "$remaining" python3 jwt_live_probe.py run "$DOMAIN"
