#!/usr/bin/env bash
# Publish this repository to GitHub.
#
# Usage:
#   ./scripts/push-github.sh                                   # uses the origin remote
#   ./scripts/push-github.sh git@github.com:UTENTE/REPO.git    # sets origin first
#
# Safe on a repository that already has commits (like a README created on GitHub):
# it integrates the remote history with a merge, never `--force`, so nothing is lost.
# It stores, asks for and prints no token: authentication is whatever git already uses.
set -euo pipefail

cd "$(dirname "$0")/.."

REMOTE_URL="${1:-}"

if [ ! -d .git ]; then
  echo "errore: questa cartella non è un repository git" >&2
  exit 1
fi

if [ -n "$REMOTE_URL" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git remote set-url origin "$REMOTE_URL"
  else
    git remote add origin "$REMOTE_URL"
  fi
fi

if ! git remote get-url origin >/dev/null 2>&1; then
  echo "errore: nessun remote 'origin'. Passa l'URL del repository:" >&2
  echo "  $0 git@github.com:UTENTE/REPO.git" >&2
  exit 1
fi

BRANCH="$(git branch --show-current)"
if [ "$BRANCH" != "main" ]; then
  echo "errore: sei sul ramo '$BRANCH', il push deve partire da 'main'" >&2
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "errore: ci sono modifiche non committate. Fai commit prima di pubblicare." >&2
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

ORIGIN="$(git remote get-url origin)"
echo "==> remote: $ORIGIN"

if ! git ls-remote --exit-code origin >/dev/null 2>&1; then
  echo "errore: non riesco a contattare il repository." >&2
  echo "Controlla che esista, che il nome utente/repo sia giusto e che la chiave SSH" >&2
  echo "(o il token) abbia accesso. Prova:  ssh -T git@github.com" >&2
  exit 1
fi

echo "==> integro la storia del repository, se esiste già"
git fetch origin main >/dev/null 2>&1 || true
if git rev-parse --verify --quiet origin/main >/dev/null; then
  if ! git merge-base --is-ancestor origin/main HEAD; then
    git -c user.name="Tidy" -c user.email="tidy@localhost" \
      merge --no-edit --allow-unrelated-histories -m "Merge the repository's existing history" origin/main
  fi
fi

echo "==> push di main e dei tag"
git push -u origin main
git push origin --tags

echo
if [[ "$ORIGIN" == *github.com* ]]; then
  REPO_LABEL="${ORIGIN%.git}"
  REPO_LABEL="${REPO_LABEL#git@github.com:}"
  REPO_LABEL="${REPO_LABEL#ssh://git@github.com/}"
  REPO_LABEL="${REPO_LABEL#https://github.com/}"
  echo "Fatto: https://github.com/$REPO_LABEL"
else
  echo "Fatto: push completato su $ORIGIN"
fi
echo "Le build automatiche partono da sole: .github/workflows/ compila APK, IPA e installer."
echo "Per l'IPA servono i secret Apple (vedi apps/apple/README.md); l'APK si compila senza."
