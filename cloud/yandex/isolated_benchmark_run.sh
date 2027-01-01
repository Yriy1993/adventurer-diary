#!/usr/bin/env bash
# CLOUD-04D isolated benchmark, manual owner-authorized single stand only; no public Gateway.
# Execute in authenticated Cloud Shell after checking current billing/quotas.
set -Eeuo pipefail
umask 077
[[ $# == 2 && "$2" == confirmed-cloud04d-test ]] || exit 2
F="$1"; [[ "$F" =~ ^[a-z0-9]{20}$ ]] || exit 2
S="$(cd "$(dirname "$0")" && pwd)"
W="$(mktemp -d)"
cd "$W"
PREFIX="cloud04d-$(openssl rand -hex 5)"
DB="$PREFIX-db"; FN="$PREFIX-fn"; SA="$PREFIX-sa"
ycq(){ timeout -k 5s "${YC_TIMEOUT:-35}s" yc --folder-id "$F" --no-pager --format json "$@"; }
getid(){ jq -er .id; }
echo "PREFIX=$PREFIX; at most 720s presence, 10 RU/s + 300s burst, 9x150s 256MiB IAM-only Function; estimate <=0.87 RUB beyond free, not hard cap."
for c in yc jq timeout flock openssl python3 setsid nohup; do command -v "$c" >/dev/null; done
CLOUD="$(ycq resource-manager folder get "$F" | jq -er .cloud_id)"
[[ "$(ycq resource-manager folder get "$F" | jq -r .name)" == default ]] || exit 3
[[ "$(ycq resource-manager cloud get "$CLOUD" | jq -r .name)" == cloud-gale-265 ]] || exit 3
for r in folder cloud; do
  id="$F"; [[ "$r" == folder ]] || id="$CLOUD"
  ycq resource-manager "$r" list-access-bindings "$id" > access.json
  if grep -Eq 'allUsers|allAuthenticatedUsers' access.json; then echo "BLOCKED inherited public binding"; exit 3; fi
done
# Restrict all baseline checks and cleanup to known resource types.
snapshot(){
  for r in 'serverless function' 'serverless api-gateway' 'ydb database' 'iam service-account'; do
    ycq $r list | jq -c --arg type "$r" '[.[]|{id,name}]|sort_by(.name)|{type:$type,items:.}'
  done
}
snapshot > before.json
cat before.json
# A fresh baseline must agree with the observed diagnostic deployment exactly.
jq -se 'map(.items|map(.name)) == [["adventurer-diag-function"],["adventurer-diag-gateway"],["adventurer-diag-ydb"],["adventurer-diag-invoker","adventurer-diag-runtime"]]' before.json >/dev/null
if grep -Fq "$PREFIX" before.json; then echo "BLOCKED prefix collision"; exit 3; fi
# Cleanup script is separate from application, armed before creation. Mark each attempt;
# unique names, not any broad prefix search/deletion. A lock avoids concurrent cleanup.
cat > cleanup.sh <<'CLEAN'
#!/usr/bin/env bash
set -uo pipefail
cd "$1"; F="$2"; DB="$3"; FN="$4"; SA="$5"
exec 9>cleanup.lock
flock -w 40 9 || exit 8
[[ ! -f cleaned.ok ]] || exit 0
rm -f after.tmp
ycq(){ timeout -k 3s 18s yc --folder-id "$F" --no-pager --format json "$@"; }
echo "CLEANUP start"
for r in fn db sa; do
  [[ -f "$r.attempt" ]] || continue
  case "$r" in
    fn) ycq serverless function delete "$FN" >/dev/null 2>&1 || true;;
    db) ycq ydb database delete "$DB" >/dev/null 2>&1 || true;;
    sa) ycq iam service-account delete "$SA" >/dev/null 2>&1 || true;;
  esac
done
failed=0
for r in 'serverless function' 'serverless api-gateway' 'ydb database' 'iam service-account'; do
  if ! ycq $r list | jq -ec --arg type "$r" '[.[]|{id,name}]|sort_by(.name)|{type:$type,items:.}' >> after.tmp; then failed=1; fi
done
if [[ "$failed" == 0 ]] && cmp -s before.json after.tmp; then
  echo "CLEANUP verified: all baseline lists exactly equal"; mv after.tmp after.json; touch cleaned.ok; exit 0
fi
echo "CRITICAL cleanup/baseline unconfirmed; exact names: $FN $DB $SA"
[[ ! -f after.tmp ]] || { cat after.tmp; mv after.tmp after.failed.json; }
exit 9
CLEAN
chmod 700 cleanup.sh
cleanup(){
  code=$?
  trap - EXIT INT TERM HUP
  # IAM deletion may be eventually consistent. One bounded recheck, never
  # treat first stale list as success; only disarm after exact baseline match.
  if bash "$W/cleanup.sh" "$W" "$F" "$DB" "$FN" "$SA" || { sleep 8; bash "$W/cleanup.sh" "$W" "$F" "$DB" "$FN" "$SA"; }; then
    uncertain=0
    for part in db sa fn; do
      if [[ -f "$part.attempt" && ! -f "$part.created" ]]; then uncertain=1; fi
    done
    if (( uncertain )); then
      rm -f cleaned.ok
      echo "UNCERTAIN create acknowledgment; watchdog remains armed for delayed recheck"
      code=9
    else
      if [[ -n "${WATCHDOG:-}" ]]; then
        group="$(ps -p "$WATCHDOG" -o pgid= | tr -d ' ' || true)"
        if [[ "$group" == "$WATCHDOG" ]]; then kill -- "-$WATCHDOG" 2>/dev/null || true
        else kill "$WATCHDOG" 2>/dev/null || true; fi
      fi
    fi
    echo "WINDOW seconds $(( $(date +%s)-START ))"
  else
    echo 'CRITICAL watchdog remains armed or independent cleanup required'; code=9
  fi
  echo "EVIDENCE=$W STATUS=$code"
  exit "$code"
}
START=$(date +%s); echo "START_UTC=$(date -u +%FT%TZ)"
# Detached operator watchdog stops the shell script, then runs cleanup with fresh lock.
# Main trap remains primary. Watchdog never deletes unmarked objects.
PARENT_STARTED="$(ps -p "$$" -o lstart=)"
nohup setsid bash -c 'sleep 600; [[ ! -f "$2/cleaned.ok" ]] || exit 0; if [[ -n "$7" && "$(ps -p "$1" -o lstart=)" == "$7" ]]; then kill -TERM "$1" 2>/dev/null || true; fi; sleep 5; for n in 1 2; do bash "$2/cleanup.sh" "$2" "$3" "$4" "$5" "$6" && exit 0; done' _ "$$" "$W" "$F" "$DB" "$FN" "$SA" "$PARENT_STARTED" >watchdog.log 2>&1 </dev/null &
WATCHDOG=$!
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
kill -0 "$WATCHDOG" || exit 3
[[ "$(ps -p "$WATCHDOG" -o sid= | tr -d ' ')" == "$WATCHDOG" ]] || { sleep 1; [[ "$(ps -p "$WATCHDOG" -o sid= | tr -d ' ')" == "$WATCHDOG" ]]; }
echo "WATCHDOG armed independent session; deadline=$((START+600))"
# Verify the cleanup path and exact baseline before any create; do not disarm.
bash "$W/cleanup.sh" "$W" "$F" "$DB" "$FN" "$SA"
rm -f cleaned.ok after.json
remaining(){ echo $((START+600-$(date +%s))); }
checktime(){ (( $(remaining) > "$1" )); }
mkdir package
cp "$S"/{isolated_benchmark.py,benchmark_summary.py,compact_live_probe.py,compact_store.py,compact_service.py,compact_schema.yql,server.py,bootstrap.py,invite_sessions.py} package/
printf 'ydb==3.40.1\nPyJWT==2.13.0\ncryptography==50.0.0\n' > package/requirements.txt
# 9 × 150s × .25 GiB × 6.48/3600 + 9 × 18.97/1e6 +
# (720+300) × 10 RU × 24.64/1e6 = .859-ish RUB before storage.
# Estimate only. Reserve .02 RUB for small storage/metrics; no Gateway.
python3 -c 'assert 9*150*.25*6.48/3600+9*18.97/1e6+10200*24.64/1e6+.02 < 1'
echo "BUDGET_PRECHECK_OK: estimated <0.88 RUB; CLI 55s/invoke; handler 45s guard; watchdog 600s"
checktime 475
touch db.attempt
YC_TIMEOUT=90 ycq ydb database create "$DB" --serverless --sls-enable-throttling-rcu --sls-throttling-rcu 10 --sls-provisioned-rcu 0 --sls-storage-size 1GB > db.json
DBID=$(getid < db.json)
touch db.created
ycq ydb database get "$DBID" > db.json
jq '{status,serverless_database,endpoint_present:(.endpoint!=null)}' db.json
jq -e '.serverless_database.enable_throttling_rcu_limit==true and (.serverless_database.throttling_rcu_limit|tonumber)==10 and (.serverless_database.storage_size_limit|tonumber)==1073741824 and ((.serverless_database.provisioned_rcu_limit//"0")|tonumber)==0' db.json >/dev/null
ENDPOINT=$(jq -er .endpoint db.json); DBPATH="${ENDPOINT#*database=}"; ENDPOINT="${ENDPOINT%%/\?database=*}"
[[ "$ENDPOINT" == grpcs://* && "$DBPATH" == */"$DBID" ]] || exit 4
touch sa.attempt
SID=$(ycq iam service-account create "$SA" | getid)
touch sa.created
ycq ydb database add-access-binding "$DBID" --role ydb.editor --service-account-id "$SID" >/dev/null
ycq ydb database list-access-bindings "$DBID" > db-access.json
jq -e --arg id "$SID" 'any(.[];.role_id=="ydb.editor" and .subject.id==$id)' db-access.json >/dev/null
grep -Eq 'allUsers|allAuthenticatedUsers' db-access.json && exit 5
echo "DB/SA verified"
touch fn.attempt
FID=$(ycq serverless function create "$FN" | getid)
touch fn.created
ycq serverless function list-access-bindings "$FID" > fn-access.json
grep -Eq 'allUsers|allAuthenticatedUsers' fn-access.json && exit 5
checktime 300
UNTIL=$((START+600))
SEED=$(openssl rand -hex 32)
YC_TIMEOUT=135 ycq serverless function version create --function-id "$FID" --runtime python312 --entrypoint isolated_benchmark.handler --memory 256MB --execution-timeout 150s --source-path package --service-account-id "$SID" --no-logging --concurrency 1 --environment "CLOUD04D_ENABLED=1,CLOUD04D_UNTIL=$UNTIL,CLOUD04D_DATABASE=$DBPATH,CLOUD04D_ENDPOINT=$ENDPOINT,CLOUD04D_TEMP_DB_ID=$DBID,CLOUD04D_SEED=$SEED" | jq 'del(.environment)' > version.json
unset SEED
VID=$(getid < version.json)
ycq serverless function version get "$VID" | jq 'del(.environment)' > version.json
jq '{status,runtime,resources,execution_timeout,concurrency,log_options}' version.json
jq -e --arg sid "$SID" '.status=="ACTIVE" and .runtime=="python312" and (.resources.memory|tonumber)==268435456 and .execution_timeout=="150s" and (.concurrency|tonumber)==1 and .log_options.disabled==true and .service_account_id==$sid' version.json >/dev/null
ycq serverless function set-scaling-policy "$FID" --tag '$latest' --zone-instances-limit 1 --zone-requests-limit 1 --provisioned-instances-count 0 >/dev/null
ycq serverless function list-scaling-policies "$FID" > scale.json
cat scale.json
# Read back required limits (fields may be string or number); missing field is failure.
jq -e 'any(.[];(.zone_instances_limit|tonumber)==1 and (.zone_requests_limit|tonumber)==1 and ((.provisioned_instances_count//0)|tonumber)==0)' scale.json >/dev/null
echo "Private Function verified; FID=$FID DBID=$DBID"
# Allow DB endpoint and scoped IAM to settle. No extra invocation.
checktime 60
sleep 8
INVOKES=0
invoke(){
  local label="$1" payload="$2" rc
  checktime 60 || { echo "BLOCKED remaining deadline before $label"; return 2; }
  (( INVOKES < 9 )) || return 2
  INVOKES=$((INVOKES+1))
  printf '%s' "$payload" > input.json
  echo "$label START $(date -u +%FT%TZ) invoke=$INVOKES"
  # Save each finished block outside Function; no overwrites or retries.
  [[ ! -e "$label.json" && ! -e "$label.partial" ]] || return 2
  if YC_TIMEOUT=55 ycq serverless function invoke "$FID" --data-file input.json > "$label.partial"; then
    if ! jq -e 'type=="object" and (.ok|type)=="boolean"' "$label.partial" >/dev/null; then
      echo "$label malformed result"; return 2
    fi
    mv "$label.partial" "$label.json"
  else
    rc=$?; echo "$label CLI_ERROR=$rc; uncertain invocation; no further workloads"; return 2
  fi
  jq -c 'del(.responses,.samples_ms,.models) | if .trace then .trace |= {elapsed_ms,last_stage,op_index,errors,stages} else . end' "$label.json"
  echo "$label END $(date -u +%FT%TZ)"
  jq -e '.ok==true' "$label.json" >/dev/null || return 1
}
# A failed handler response is not a successful invocation. Seed/prepare never
# repeated; partial seed is not safe for workload, so stop immediately.
invoke prepare '{"action":"prepare"}'
jq -e '.select1==1 and .schema_count==13 and .compact_pk_match==12' prepare.json >/dev/null
invoke seed '{"action":"seed"}'
jq -e '.seeded==["json","sequential","batch"]' seed.json >/dev/null
FAILED=0
for mode in json sequential batch; do
  for block in 0 1; do
    label="block-$mode-$block"
    if invoke "$label" "$(jq -cn --arg m "$mode" --argjson b "$block" '{action:"run",mode:$m,block:$b}')"; then
      if ! jq -e --arg m "$mode" --argjson b "$block" '.mode==$m and .block==$b and .completed==30 and (.responses|length)==30 and (.samples_ms|length)==30' "$label.json" >/dev/null; then
        FAILED=2; break 2
      fi
    else
      FAILED=$?; break 2
    fi
  done
  # Different modes in separate coarse metrics windows (observed 15s sampling).
  [[ "$mode" == batch ]] || { checktime 90 || { FAILED=2; break; }; sleep 20; }
done
if (( FAILED == 1 )); then
  # Handler returned a bounded error; no repeat/other writes. Verify fresh control
  # plane state and use only read-only independent receipts if still safe.
  echo "BLOCKED workload failed; attempting only independent readback if still safe"
  if checktime 65 && ycq ydb database get "$DBID" | jq -e '.status=="RUNNING"' >/dev/null &&
      ycq serverless function version get "$VID" | jq -e '.status=="ACTIVE"' >/dev/null; then
    invoke readback '{"action":"readback"}' || true
  fi
elif (( FAILED == 0 )); then
  invoke readback '{"action":"readback"}' || FAILED=$?
else
  echo "BLOCKED uncertain CLI/response/deadline; skip all further invocation"
fi
# Stdlib-only aggregation outside Function. Raw files remain in private work dir.
if python3 "$S/benchmark_summary.py" > summary.json; then SUMMARY=0; else SUMMARY=$?; fi
jq -c '{equivalent,matched_responses,fresh_readback,models:(.models|map_values(del(.business_stages))),readback:(.readback|if .models then .models|map_values(del(.receipt_rows)) else . end),native_ru,native_function_gibh,query_stats}' summary.json
echo "INVOKES=$INVOKES SUMMARY=$SUMMARY FAILED=$FAILED"
(( FAILED == 0 && SUMMARY == 0 ))
echo "LIVE THREE-MODE COMPARISON COMPLETE"
