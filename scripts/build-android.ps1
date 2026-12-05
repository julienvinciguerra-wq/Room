# Build Tidy locally: web bundle, APK, checksum.
# Toolchain paths are passed in, never committed. Usage:
#   powershell -File scripts/build-android.ps1
# Requires JAVA_HOME (JDK 17) and ANDROID_HOME (SDK with platform 34 + build-tools 34.0.0).

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $root

if (-not $env:JAVA_HOME) { throw "JAVA_HOME is not set (JDK 17)" }
if (-not $env:ANDROID_HOME) { throw "ANDROID_HOME is not set (Android SDK)" }

$bash = "C:\Program Files\Git\bin\bash.exe"
if (-not (Test-Path $bash)) { throw "bash from Git for Windows not found" }

bun run build
if ($LASTEXITCODE -ne 0) { throw "web build failed" }

& $bash "apps/android/build.sh"
if ($LASTEXITCODE -ne 0) { throw "apk build failed" }

Copy-Item "apps/android/build/tidy.apk" "public/downloads/tidy-android.apk" -Force
$hash = (Get-FileHash "public/downloads/tidy-android.apk" -Algorithm SHA256).Hash.ToLower()
[System.IO.File]::WriteAllText("$root\public\downloads\tidy-android.apk.sha256", $hash)

node scripts/check-apk.mjs
if ($LASTEXITCODE -ne 0) { throw "checksum check failed" }
Write-Output "APK ready: $hash"
