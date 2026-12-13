#!/usr/bin/env bash
# QA LOCAL ONLY: builds an isolated Supabase on 127.0.0.1 with synthetic data and points
# `vite --mode qa` at it through the git-ignored .env.qa.local. Never touches production.
#
# Requires: Docker running, Node. Usage (from the repository root):
#   bash scripts/qa-local/setup.sh          # build or refresh
#   bash scripts/qa-local/setup.sh --reset  # throw away the local database first
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${QA_LOCAL_DIR:-$ROOT/.qa-local}"
PROJECT_ID="nauti-qa-local"
DB="supabase_db_${PROJECT_ID}"
SUPABASE="${SUPABASE_BIN:-npx --yes supabase@3.6.0}"
EXCLUDE="realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor,mailpit,postgres-meta"
QA_EMAIL="qa.sintetico@example.test"
export DO_NOT_TRACK=1 SUPABASE_TELEMETRY_DISABLED=1

log() { printf '[qa-local] %s\n' "$*"; }
docker info >/dev/null 2>&1 || { log "Docker is not running."; exit 2; }

mkdir -p "$WORK/report"
cd "$WORK"
if [ ! -f supabase/config.jsonc ] && [ ! -f supabase/config.toml ]; then
  $SUPABASE init >/dev/null
fi
CONFIG=supabase/config.jsonc
[ -f "$CONFIG" ] || { log "supabase init did not create $CONFIG (CLI 3.x expected)."; exit 2; }
# Same Postgres major as the hosted project; fixed project id so container names are known.
sed -i -E 's/"project_id": "[^"]*"/"project_id": "'"$PROJECT_ID"'"/; s/"major_version": [0-9]+/"major_version": 15/' "$CONFIG"

if [ "${1:-}" = "--reset" ]; then
  log "Stopping and discarding the local database."
  $SUPABASE stop --no-backup >/dev/null 2>&1 || true
fi

# The stack starts with no migrations; they are applied one by one below so that the
# ones that no longer apply to an empty database are reported instead of aborting.
rm -rf supabase/migrations && mkdir -p supabase/migrations
log "Starting the local stack (first run downloads images)."
$SUPABASE start -x "$EXCLUDE" >"$WORK/report/start.log" 2>&1 || { tail -20 "$WORK/report/start.log"; exit 1; }

psql_db() { docker exec -i "$DB" psql -U postgres -d postgres -q "$@"; }

if [ "$(psql_db -tAc "select to_regclass('public.qa_local_marker') is not null")" != "t" ]; then
  log "Applying repository migrations (several passes for out-of-order dependencies)."
  pending=$(ls "$ROOT"/supabase/migrations/*.sql | sort)
  : >"$WORK/report/migrations-failed.txt"
  for pass in 1 2 3 4; do
    failed=""
    for f in $pending; do
      if ! psql_db -v ON_ERROR_STOP=1 --single-transaction <"$f" >/dev/null 2>"$WORK/report/last.err"; then
        failed="$failed $f"
        echo "$(basename "$f")|$(grep -m1 ERROR "$WORK/report/last.err" | sed -E 's/^psql:[^:]*:[0-9]+: //')" >>"$WORK/report/migrations-pass$pass.txt"
      fi
    done
    remaining=$(echo $failed | wc -w)
    log "  pass $pass: $remaining migrations still failing"
    next=$(echo $failed | tr ' ' '\n' | sed '/^$/d')
    [ "$remaining" = 0 ] || [ "$next" = "$pending" ] && { pending=$next; break; }
    pending=$next
  done
  for f in $pending; do grep "^$(basename "$f")|" "$WORK/report/migrations-pass"*.txt | tail -1 | cut -d: -f2-; done >"$WORK/report/migrations-failed.txt"
  psql_db -c "create table public.qa_local_marker(created_at timestamptz default now());"
fi

log "Reconciling the local schema with src/integrations/supabase/types.ts."
(cd "$ROOT" && node scripts/qa-local/reconcile-schema.mjs) >"$WORK/report/reconcile.sql" 2>"$WORK/report/reconcile.log"
psql_db -v ON_ERROR_STOP=0 <"$WORK/report/reconcile.sql" >/dev/null 2>"$WORK/report/reconcile.err" || true
log "  reconcile statements with errors: $(grep -c ERROR "$WORK/report/reconcile.err" || true)"

eval "$($SUPABASE status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
PASS_FILE="$WORK/qa-user.pass"
[ -s "$PASS_FILE" ] || openssl rand -hex 12 | sed 's/^/Qa-/' >"$PASS_FILE"
chmod 600 "$PASS_FILE"
curl -s --noproxy 127.0.0.1 -X POST "$API_URL/auth/v1/admin/users" \
  -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H "Content-Type: application/json" \
  -d "{\"email\":\"$QA_EMAIL\",\"password\":\"$(cat "$PASS_FILE")\",\"email_confirm\":true,\"user_metadata\":{\"full_name\":\"Usuário QA Sintético\"}}" \
  >"$WORK/report/create-user.json"
TOKEN=$(curl -s --noproxy 127.0.0.1 -X POST "$API_URL/auth/v1/token?grant_type=password" -H "apikey: $ANON_KEY" \
  -H "Content-Type: application/json" -d "{\"email\":\"$QA_EMAIL\",\"password\":\"$(cat "$PASS_FILE")\"}" | grep -c access_token || true)
[ "$TOKEN" = 1 ] || { log "Synthetic login failed; see $WORK/report/create-user.json"; exit 1; }

printf 'VITE_QA_SUPABASE_URL=%s\nVITE_QA_SUPABASE_ANON_KEY=%s\n' "$API_URL" "$ANON_KEY" >"$ROOT/.env.qa.local"
log "Ready. Synthetic user: $QA_EMAIL (password in $PASS_FILE)."
log "Run the app: npx vite --mode qa   |   failed migrations: $WORK/report/migrations-failed.txt"
