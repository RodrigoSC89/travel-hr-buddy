#!/usr/bin/env bash
# Exclui as branches antigas listadas em stale-branches.txt (1.660).
# Pré-requisitos: GitHub CLI autenticado (gh auth login) com permissão de escrita no repositório.
# Backup: nauti-one-todas-branches.bundle (restaurar: git clone <bundle> && git push origin 'refs/heads/*').
# Uso: bash docs/cleanup/delete-stale-branches.sh
set -u
REPO="RodrigoSC89/travel-hr-buddy"
DIR="$(cd "$(dirname "$0")" && pwd)"
ok=0; fail=0
while IFS= read -r b; do
  [ -z "$b" ] && continue
  case "$b" in main|claude/*) echo "pulando $b"; continue;; esac
  if gh api -X DELETE "repos/$REPO/git/refs/heads/$b" --silent 2>/dev/null; then ok=$((ok+1)); else fail=$((fail+1)); echo "falhou: $b"; fi
  [ $(( (ok+fail) % 100 )) -eq 0 ] && echo "$((ok+fail)) processadas..."
done < "$DIR/stale-branches.txt"
echo "Excluídas: $ok | Falhas: $fail"
echo "Branches restantes: $(gh api "repos/$REPO/branches?per_page=100" --paginate --jq '.[].name' | wc -l)"
