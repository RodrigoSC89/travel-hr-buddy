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
# realtime stays on: the app subscribes to channels, and without it every page logs
# WebSocket 503 errors that the E2E "no console errors" checks rightly count.
EXCLUDE="imgproxy,studio,edge-runtime,logflare,vector,supavisor,mailpit,postgres-meta"
QA_EMAIL="qa.sintetico@example.test"
# Second synthetic user, only for session checks (logout revokes every session of the user
# signing out, so the shared QA session must not be the one that signs out) and for
# cross-user RLS checks.
QA_SESSION_EMAIL="qa.sessao@example.test"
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
# Long E2E runs reuse one saved session; a 6 h access token avoids mid-run refreshes
# (local QA only; the hosted project keeps its own setting).
sed -i -E 's/"jwt_expiry": [0-9]+/"jwt_expiry": 21600/' "$CONFIG"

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

# Applies the given migration files in up to four passes (out-of-order dependencies).
# Leaves the files that still fail in $pending and their first error in report/$1-*.txt.
apply_passes() {
  local label=$1; shift
  pending=$(printf '%s\n' "$@" | sed '/^$/d')
  rm -f "$WORK/report/$label-pass"*.txt
  for pass in 1 2 3 4; do
    local failed=""
    for f in $pending; do
      if ! psql_db -v ON_ERROR_STOP=1 --single-transaction <"$f" >/dev/null 2>"$WORK/report/last.err"; then
        failed="$failed $f"
        echo "$(basename "$f")|$(grep -m1 ERROR "$WORK/report/last.err" | sed -E 's/^psql:[^:]*:[0-9]+: //')" >>"$WORK/report/$label-pass$pass.txt"
      fi
    done
    local next; next=$(echo $failed | tr ' ' '\n' | sed '/^$/d')
    log "  $label pass $pass: $(echo $failed | wc -w) still failing"
    if [ -z "$next" ] || [ "$next" = "$pending" ]; then pending=$next; break; fi
    pending=$next
  done
}

reconcile() {
  (cd "$ROOT" && node scripts/qa-local/reconcile-schema.mjs) >"$WORK/report/reconcile.sql" 2>"$WORK/report/reconcile.log"
  psql_db -v ON_ERROR_STOP=0 <"$WORK/report/reconcile.sql" >/dev/null 2>"$WORK/report/reconcile.err" || true
  log "  reconcile statements with errors: $(grep -c ERROR "$WORK/report/reconcile.err" || true)"
}

if [ "$(psql_db -tAc "select to_regclass('public.qa_local_marker') is not null")" != "t" ]; then
  # Production was built from the migrations Lovable generated (<14 digits>_<uuid>.sql):
  # 537 of the 538 tables they create are in the generated types, against 77 of the 417
  # created only by the other files, which were never applied there. QA_MIGRATIONS=all
  # applies every file instead.
  if [ "${QA_MIGRATIONS:-lovable}" = "all" ]; then
    ALL=$(ls "$ROOT"/supabase/migrations/*.sql | sort)
  else
    ALL=$( (ls "$ROOT"/supabase/migrations/*.sql | grep -E '/[0-9]{14}_[0-9a-f-]{36}\.sql$'
            grep -vE '^\s*(#|$)' "$ROOT/scripts/qa-local/pending-migrations.txt" | sed "s|^|$ROOT/supabase/migrations/|") | sort)
  fi
  log "  $(echo "$ALL" | wc -l) migration files selected (QA_MIGRATIONS=${QA_MIGRATIONS:-lovable})."
  log "Applying repository migrations."
  apply_passes initial $ALL
  log "Reconciling the schema with src/integrations/supabase/types.ts, then retrying the failures."
  reconcile
  apply_passes retry $pending
  for f in $pending; do grep -h "^$(basename "$f")|" "$WORK/report/retry-pass"*.txt | tail -1; done >"$WORK/report/migrations-failed.txt"
  # Retried (older) migrations ran after newer ones; replay everything in order once so the
  # latest definitions of functions, policies and triggers are the ones left in place.
  log "Replaying all migrations in chronological order."
  # Statement by statement (no single transaction): a CREATE that already exists must not
  # roll back the DROPs and redefinitions in the same file.
  for f in $ALL; do psql_db -v ON_ERROR_STOP=0 <"$f" >/dev/null 2>&1 || true; done
  psql_db -c "create table public.qa_local_marker(created_at timestamptz default now());"
fi

log "Reconciling the local schema with src/integrations/supabase/types.ts."
reconcile
# audit_log.entity_id is TEXT in the migrations (triggers write NEW.id::text); the
# reconciler infers uuid from the *_id suffix, which made every insert/update on the 18
# audited tables fail locally (42804). Restore the real type.
psql_db -c "alter table if exists public.audit_log alter column entity_id type text using entity_id::text;" >/dev/null 2>&1 || true
# The module catalog seed upserts ON CONFLICT (slug). types.ts carries no unique keys, so the
# reconciled table lacks one and the seed fails; without the catalog every non-core module
# (including the dashboard) shows "Módulo Bloqueado" to non-admin users. Add the key and
# replay that one file.
psql_db -c "create unique index if not exists qa_system_modules_slug on public.system_modules(slug);" >/dev/null
psql_db -v ON_ERROR_STOP=0 <"$ROOT/supabase/migrations/20260223222153_c7f9ef40-a50f-4f13-87b7-09abdb3bfb1a.sql" >/dev/null 2>&1 || true
log "  system modules seeded: $(psql_db -tAc 'select count(*) from public.system_modules')"
log "  migrations that never applied: $(grep -c . "$WORK/report/migrations-failed.txt" || true) (report/migrations-failed.txt)"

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

# The synthetic user is a plain employee with no module grants, so every non-core module
# showed "Módulo Bloqueado" and the E2E suite could not reach SGSO, PEOTRAM, voyages or AI.
# Grant every active module to this local user only (QA data, never production).
psql_db -c "insert into public.user_module_access(user_id, module_id, is_active, granted_at, granted_by, notes)
  select u.id, m.id, true, now(), 'qa-local', 'synthetic QA user'
  from auth.users u cross join public.system_modules m
  where u.email = '$QA_EMAIL'
    and not exists (select 1 from public.user_module_access a where a.user_id = u.id and a.module_id = m.id);" >/dev/null
log "  module grants for the synthetic user: $(psql_db -tAc "select count(*) from public.user_module_access a join auth.users u on u.id = a.user_id where u.email = '$QA_EMAIL'")"

SESSION_PASS_FILE="$WORK/qa-session.pass"
[ -s "$SESSION_PASS_FILE" ] || openssl rand -hex 12 | sed 's/^/Qa-/' >"$SESSION_PASS_FILE"
chmod 600 "$SESSION_PASS_FILE"
curl -s --noproxy 127.0.0.1 -X POST "$API_URL/auth/v1/admin/users" \
  -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H "Content-Type: application/json" \
  -d "{\"email\":\"$QA_SESSION_EMAIL\",\"password\":\"$(cat "$SESSION_PASS_FILE")\",\"email_confirm\":true,\"user_metadata\":{\"full_name\":\"Usuário QA Sessão\"}}" \
  >"$WORK/report/create-session-user.json"

printf 'VITE_QA_SUPABASE_URL=%s\nVITE_QA_SUPABASE_ANON_KEY=%s\nQA_SESSION_USER_EMAIL=%s\nQA_SESSION_USER_PASSWORD=%s\n' \
  "$API_URL" "$ANON_KEY" "$QA_SESSION_EMAIL" "$(cat "$SESSION_PASS_FILE")" >"$ROOT/.env.qa.local"
log "Ready. Synthetic user: $QA_EMAIL (password in $PASS_FILE)."
log "Run the app: npx vite --mode qa   |   failed migrations: $WORK/report/migrations-failed.txt"
