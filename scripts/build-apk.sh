#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT_DIR/android"
APP_SRC="$ANDROID_DIR/app/src/main"
BUILD_TMP="$ANDROID_DIR/build/apk-build"
OUT_DIR="$ROOT_DIR/test"
APK_OUT="$OUT_DIR/confessions.apk"

ANDROID_SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"
BUILD_TOOLS="$ANDROID_SDK/build-tools/34.0.0"
PLATFORM_JAR="$ANDROID_SDK/platforms/android-34/android.jar"

if [ ! -f "$PLATFORM_JAR" ] || [ ! -x "$BUILD_TOOLS/aapt2" ]; then
  echo "Error: Android SDK 34 + build-tools 34.0.0 not found at $ANDROID_SDK" >&2
  echo "Set ANDROID_HOME to your Android SDK directory." >&2
  exit 1
fi

echo "==> 1/6 Building web bundle..."
cd "$ROOT_DIR"
npm run build

echo "==> 2/6 Staging web assets into Android APK..."
rm -rf "$BUILD_TMP" "$APP_SRC/assets/www"
mkdir -p "$BUILD_TMP/res-compiled" "$BUILD_TMP/gen" "$BUILD_TMP/classes" "$BUILD_TMP/dex" "$APP_SRC/assets/www" "$OUT_DIR"
cp -R "$ROOT_DIR/dist/." "$APP_SRC/assets/www/"
# Trim raw reference uploads not loaded at runtime to keep the APK lightweight
rm -f \
  "$APP_SRC/assets/www/assets/aistudio/1795166895562_d261ea53.jpg" \
  "$APP_SRC/assets/www/assets/aistudio/1795166921853_e70ece40.jpg" \
  "$APP_SRC/assets/www/assets/aistudio/file_000000001a2481f5a1974625e3199b1d_3d0427fd.png"

echo "==> 3/6 Compiling Android resources (aapt2)..."
"$BUILD_TOOLS/aapt2" compile \
  --dir "$APP_SRC/res" \
  -o "$BUILD_TMP/res-compiled/resources.zip"

"$BUILD_TOOLS/aapt2" link \
  -I "$PLATFORM_JAR" \
  --manifest "$APP_SRC/AndroidManifest.xml" \
  -A "$APP_SRC/assets" \
  --java "$BUILD_TMP/gen" \
  -o "$BUILD_TMP/unaligned.apk" \
  --auto-add-overlay \
  "$BUILD_TMP/res-compiled/resources.zip"

echo "==> 4/6 Compiling Java sources and DEX bytecode..."
JAVA_FILES=()
while IFS= read -r -d '' f; do
  JAVA_FILES+=("$f")
done < <(find "$APP_SRC/java" "$BUILD_TMP/gen" -name "*.java" -print0)

javac \
  --release 11 \
  -classpath "$PLATFORM_JAR" \
  -d "$BUILD_TMP/classes" \
  "${JAVA_FILES[@]}"

CLASS_FILES=()
while IFS= read -r -d '' f; do
  CLASS_FILES+=("$f")
done < <(find "$BUILD_TMP/classes" -name "*.class" -print0)

"$BUILD_TOOLS/d8" \
  --min-api 24 \
  --lib "$PLATFORM_JAR" \
  --output "$BUILD_TMP/dex" \
  "${CLASS_FILES[@]}"

echo "==> 5/6 Packaging and aligning APK..."
python3 - "$BUILD_TMP/unaligned.apk" "$BUILD_TMP/dex/classes.dex" <<'PYEOF'
import sys, zipfile
apk_path, dex_path = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk_path, "a") as zf:
    zf.write(dex_path, "classes.dex", compress_type=zipfile.ZIP_STORED)
PYEOF

"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_TMP/unaligned.apk" "$BUILD_TMP/aligned.apk"

echo "==> 6/6 Signing and verifying APK..."
KEYSTORE_PATH="${ANDROID_KEYSTORE_PATH:-$ANDROID_DIR/debug.keystore}"
KEY_ALIAS="${ANDROID_KEY_ALIAS:-confessionsdebug}"
KEY_PASS="${ANDROID_KEY_PASS:-confessions123}"

if [ ! -f "$KEYSTORE_PATH" ]; then
  keytool -genkeypair \
    -v \
    -keystore "$KEYSTORE_PATH" \
    -storepass "$KEY_PASS" \
    -keypass "$KEY_PASS" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Confessions, OU=Game, O=Confessions, L=NightCity, S=CA, C=US" \
    > /dev/null 2>&1
fi

"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE_PATH" \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --min-sdk-version 24 \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --v4-signing-enabled false \
  --out "$APK_OUT" \
  "$BUILD_TMP/aligned.apk"

"$BUILD_TOOLS/zipalign" -c -v 4 "$APK_OUT" > /dev/null
"$BUILD_TOOLS/apksigner" verify --verbose "$APK_OUT"

rm -rf "$BUILD_TMP" "$APP_SRC/assets/www"
ls -lh "$APK_OUT"
echo "Done! Signed APK created at: $APK_OUT"
