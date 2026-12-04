#!/usr/bin/env bash
# Publish this repository to GitHub.
#
# Usage:
#   ./scripts/push-github.sh git@github.com:TUO-UTENTE/tidy.git
#   ./scripts/push-github.sh https://github.com/TUO-UTENTE/tidy.git
#
# It does not store, ask for, or print any token. Authentication is whatever git
# already uses on your machine: an SSH key, the GitHub CLI, or a credential helper.
set -euo pipefail

REMOTE_URL="${1:-}"

if [ -z "$REMOTE_URL" ]; then
  echo "Uso: $0 <url-del-repository-github>" >&2
  echo "Esempio: $0 git@github.com:mario/tidy.git" >&2
  exit 1
fi

cd "$(dirname "$0")/.."

if [ ! -d .git ]; then
  echo "errore: questa cartella non è un repository git" >&2
  exit 1
fi

BRANCH="$(git branch --show-current)"
if [ "$BRANCH" != "main" ]; then
  echo "errore: sei sul ramo '$BRANCH', il push deve partire da 'main'" >&2
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "errore: ci sono modifiche non committate. Fai commit (o stash) prima di pubblicare." >&2
  git status --short >&2
  exit 1
fi

echo "==> verifica build"
if ! command -v bun >/dev/null 2>&1; then
  echo "errore: bun non trovato. Installalo da https://bun.sh" >&2
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "    dipendenze mancanti: bun install"
  bun install >/dev/null
fi
if ! bun run build >/tmp/tidy-push-build.log 2>&1; then
  echo "errore: la build fallisce, non pubblico un progetto rotto." >&2
  tail -20 /tmp/tidy-push-build.log >&2
  exit 1
fi
echo "    build ok"

if git remote get-url origin >/dev/null 2>&1; then
  CURRENT="$(git remote get-url origin)"
  if [ "$CURRENT" != "$REMOTE_URL" ]; then
    echo "==> aggiorno origin: $CURRENT -> $REMOTE_URL"
    git remote set-url origin "$REMOTE_URL"
  fi
else
  echo "==> aggiungo origin: $REMOTE_URL"
  git remote add origin "$REMOTE_URL"
fi

echo "==> push di main e dei tag"
git push -u origin main
git push origin --tags

echo
echo "Fatto. Il repository è su: ${REMOTE_URL%.git}"
echo "Le build automatiche partono da sole: .github/workflows/ compila APK, IPA e installer."
echo "Per l'IPA servono i secret Apple (vedi apps/apple/README.md); l'APK si compila senza."
