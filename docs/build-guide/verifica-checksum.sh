#!/usr/bin/env bash
# Verifica SHA-256 di un file scaricato (macOS / Linux).
#
#   ./verifica-checksum.sh ~/Downloads/tidy-macos-arm64.dmg
#
# Confronta il file con il digest atteso per quel nome. Esce 0 se coincide, 1 se no.
set -euo pipefail

FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "uso: $0 <file-scaricato>" >&2
  exit 1
fi

atteso_per_nome() {
  case "$1" in
    tidy-android.apk)     echo "fa222aaa36ec038438041fd50fa498205991355b326fc60c83ce39c073327c69" ;;
    tidy-windows.exe)     echo "97af267a1af4c825bdc392dada8c41c83eedafd76c7f9cfdf92595205721d8a1" ;;
    tidy-macos-x64.dmg)   echo "8f7a29f9ef2a48065f3f29911c8f21a32b9f7d494473ff2524df6a00cf29cc78" ;;
    tidy-macos-arm64.dmg) echo "20e8d8dcd83ef3b4124134835cd84d21fee7fb67ea151d58ad25ec974d32de7c" ;;
    *) echo "" ;;
  esac
}

NOME="$(basename "$FILE")"
if command -v shasum >/dev/null 2>&1; then
  REALE="$(shasum -a 256 "$FILE" | cut -d' ' -f1)"
else
  REALE="$(sha256sum "$FILE" | cut -d' ' -f1)"
fi
ATTESO="$(atteso_per_nome "$NOME")"

echo
echo "File:     $NOME"
echo "Calcolato $REALE"

if [ -z "$ATTESO" ]; then
  echo
  echo "Nessun digest noto per questo nome."
  echo "Confrontalo a mano con la tabella in FILE-PRONTI.md."
  exit 0
fi

echo "Atteso    $ATTESO"
echo

if [ "$REALE" = "$ATTESO" ]; then
  echo "OK: il file corrisponde."
else
  echo "ATTENZIONE: il file NON corrisponde. Riscarica dalla release." >&2
  exit 1
fi
