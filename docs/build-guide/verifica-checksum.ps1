# Verifica SHA-256 di un file scaricato (Windows).
#
#   powershell -ExecutionPolicy Bypass -File verifica-checksum.ps1 .\tidy-windows.exe
#
# Confronta il file con il digest atteso per quel nome. Esce 0 se coincide, 1 se no.

param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$File
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $File)) {
  Write-Error "File non trovato: $File"
  exit 1
}

# Digest pubblicati da GitHub per la release v2.0.2.
$attesi = @{
  "tidy-android.apk"       = "fa222aaa36ec038438041fd50fa498205991355b326fc60c83ce39c073327c69"
  "tidy-windows.exe"       = "97af267a1af4c825bdc392dada8c41c83eedafd76c7f9cfdf92595205721d8a1"
  "tidy-macos-x64.dmg"     = "8f7a29f9ef2a48065f3f29911c8f21a32b9f7d494473ff2524df6a00cf29cc78"
  "tidy-macos-arm64.dmg"   = "20e8d8dcd83ef3b4124134835cd84d21fee7fb67ea151d58ad25ec974d32de7c"
}

$nome = Split-Path $File -Leaf
$reale = (Get-FileHash $File -Algorithm SHA256).Hash.ToLowerInvariant()

Write-Host ""
Write-Host "File:     $nome"
Write-Host "Calcolato $reale"

if (-not $attesi.ContainsKey($nome)) {
  Write-Host ""
  Write-Host "Nessun digest noto per questo nome." -ForegroundColor Yellow
  Write-Host "Confrontalo a mano con la tabella in FILE-PRONTI.md." -ForegroundColor Yellow
  exit 0
}

$atteso = $attesi[$nome]
Write-Host "Atteso    $atteso"

if ($reale -eq $atteso) {
  Write-Host ""
  Write-Host "OK: il file corrisponde." -ForegroundColor Green
  exit 0
}

Write-Host ""
Write-Host "ATTENZIONE: il file NON corrisponde. Riscarica dalla release." -ForegroundColor Red
exit 1
