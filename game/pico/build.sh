#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK}"
bt="$sdk/build-tools/36.0.0"
android="$sdk/platforms/android-35/android.jar"
out="$PWD/../../PICO"
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/assets" "$tmp/dex"
(cd .. && npm run share)
python3 - "$tmp/assets/index.html" <<'PY'
from pathlib import Path
import sys
src=Path('../七瓣花园.html').read_text()
assert '<head>' in src and 'id="garden-app-bundle"' in src
Path(sys.argv[1]).write_text(src.replace('<head>','<head><meta name="pico-party" content="1">',1))
PY
"$bt/aapt2" compile --dir res -o "$tmp/res.zip"
"$bt/aapt2" link -I "$android" --manifest AndroidManifest.xml -A "$tmp/assets" -o "$tmp/app.apk" "$tmp/res.zip"
javac --release 17 -encoding UTF-8 -classpath "$android" -d "$tmp/classes" PartyActivity.java
"$bt/d8" --min-api 35 --lib "$android" --output "$tmp/dex" "$tmp/classes"/com/sevenpetal/midnight/*.class
(cd "$tmp/dex" && zip -q "$tmp/app.apk" classes.dex)
"$bt/zipalign" -f 4 "$tmp/app.apk" "$tmp/aligned.apk"
# Dedicated local test key. Never distribute it with the install kit.
umask 077
mkdir -p .signing
if [[ ! -f .signing/party.p12 ]]; then
  openssl rand -hex 24 > .signing/pass
  keytool -genkeypair -storetype PKCS12 -keystore .signing/party.p12 -alias garden -keyalg RSA -keysize 3072 -validity 3650 -storepass:file .signing/pass -dname 'CN=Garden Local Test'
fi
"$bt/apksigner" sign --ks .signing/party.p12 --ks-pass file:.signing/pass --v4-signing-enabled false --out "$tmp/signed.apk" "$tmp/aligned.apk"
"$bt/apksigner" verify --verbose "$tmp/signed.apk"
"$bt/zipalign" -c 4 "$tmp/signed.apk"
install -m 644 "$tmp/signed.apk" "$out/Everybody-Does-It-0.1.apk"
"$bt/aapt" dump badging "$tmp/signed.apk" | grep -E '^package:|^application-label:|^launchable-activity:|^uses-permission:'
