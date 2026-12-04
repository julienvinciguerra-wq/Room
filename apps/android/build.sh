#!/usr/bin/env bash
# Build a signed Tidy APK without Gradle.
# Requires: JDK 17, Android SDK with platforms/android-34 + build-tools/34.0.0.
set -euo pipefail

cd "$(dirname "$0")"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ] || [ ! -d "$SDK" ]; then
  echo "error: set ANDROID_HOME to your Android SDK" >&2
  exit 1
fi

BT="$(ls -d "$SDK"/build-tools/*/ 2>/dev/null | sort -V | tail -1)"
PLATFORM="$(ls -d "$SDK"/platforms/android-*/ 2>/dev/null | sort -V | tail -1)"
JAR="${PLATFORM}android.jar"
WEB_DIST="../../dist"

if [ -z "$BT" ] || [ ! -f "$JAR" ]; then
  echo "error: build-tools or platform not found in $SDK" >&2
  exit 1
fi
if [ ! -f "$WEB_DIST/index.html" ]; then
  echo "error: $WEB_DIST is missing — run the web build first: (cd ../.. && bun run build)" >&2
  exit 1
fi

# Keep the keystore OUTSIDE build/ so `rm -rf build` never rotates the signing key.
# A new key per build would make Android refuse to update an installed Tidy.
KEYSTORE="${KEYSTORE:-keystore/tidy.jks}"
KEYSTORE_PASSWORD="${KEYSTORE_PASSWORD:-tidykeystore}"
KEY_ALIAS="${KEY_ALIAS:-tidy}"
APK_NAME="${APK_NAME:-tidy.apk}"

rm -rf build
mkdir -p build/gen build/classes build/dex

echo "==> resources"
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link \
  -o build/base.apk \
  -I "$JAR" \
  --manifest AndroidManifest.xml \
  -R build/res.zip \
  --java build/gen \
  --auto-add-overlay

echo "==> java"
javac -source 8 -target 8 -bootclasspath "$JAR" \
  -d build/classes \
  src/com/tidy/app/*.java \
  build/gen/com/tidy/app/R.java 2>&1 | grep -v "bootstrap class path" || true

echo "==> dex"
"$BT/d8" --min-api 26 --output build/dex $(find build/classes -name "*.class")

echo "==> package web app"
rm -rf assets
mkdir -p assets
cp -r "$WEB_DIST" assets/web
rm -rf assets/web/downloads assets/web/.well-known

python3 - "$@" <<'PY'
import os, sys, zipfile

base, out = "build/base.apk", "build/unsigned.apk"
src = zipfile.ZipFile(base)
dst = zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED)
seen = set()

def add_bytes(name, data):
    if name in seen:
        return
    seen.add(name)
    dst.writestr(name, data)

for item in src.infolist():
    add_bytes(item.filename, src.read(item.filename))

with open("build/dex/classes.dex", "rb") as fh:
    add_bytes("classes.dex", fh.read())

for root, dirs, files in os.walk("assets"):
    for name in files:
        full = os.path.join(root, name)
        add_bytes(full.replace(os.sep, "/"), open(full, "rb").read())

dst.close()
src.close()
print("packed", out, os.path.getsize(out), "bytes")
PY

echo "==> align"
"$BT/zipalign" -f 4 build/unsigned.apk build/aligned.apk

if [ ! -f "$KEYSTORE" ]; then
  echo "==> keystore (first run)"
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair \
    -keystore "$KEYSTORE" \
    -storepass "$KEYSTORE_PASSWORD" \
    -keypass "$KEYSTORE_PASSWORD" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Tidy, OU=Tidy, O=Tidy, L=Internet, C=IT"
fi

echo "==> sign"
"$BT/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$KEYSTORE_PASSWORD" \
  --key-pass "pass:$KEYSTORE_PASSWORD" \
  --ks-key-alias "$KEY_ALIAS" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --out "build/$APK_NAME" \
  build/aligned.apk

"$BT/apksigner" verify "build/$APK_NAME"
sha256sum "build/$APK_NAME"
echo "OK: build/$APK_NAME"
