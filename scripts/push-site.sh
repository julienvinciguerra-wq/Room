#!/usr/bin/env bash
# Build the site and publish it to the Site-tidy repository.
#
#   ./scripts/push-site.sh git@github.com:julienvinciguerra-wq/Site-tidy.git
#
# Refuses a dirty tree, builds first (so a broken build never reaches the web),
# and checks that every download link in the build points at a stable asset name.
set -euo pipefail

cd "$(dirname "$0")/.."

REMOTE="${1:-git@github.com:julienvinciguerra-wq/Site-tidy.git}"
BRANCH="main"

if [ -n "$(git status --porcelain | grep -v '^ M site/' || true)" ]; then
  echo "error: commit your changes first (uncommitted files besides site/):" >&2
  git status --short >&2
  exit 1
fi

echo "==> build the site"
(cd site && bun install --frozen-lockfile && bun run build)

echo "==> check the download links"
node site/scripts/check-links.mjs

DIST="$(mktemp -d)"
trap 'rm -rf "$DIST"' EXIT
cp -a site/dist/. "$DIST/"
touch "$DIST/.nojekyll"

cd "$DIST"
git init -q -b "$BRANCH"
git config user.name "Tidy site"
git config user.email "site@localhost"
git add -A
git -c commit.gpgsign=false commit -q -m "Site: build $(date -u +%Y-%m-%dT%H:%MZ)"
git remote add origin "$REMOTE"

echo "==> publish to $REMOTE ($BRANCH)"
git push --force origin "$BRANCH"

echo
echo "Fatto: https://julienvinciguerra-wq.github.io/Site-tidy/"
echo "Se è il primo push, attiva Pages: Settings > Pages > Deploy from a branch > main / root."
