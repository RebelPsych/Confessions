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
# Trim unreferenced raw uploads/sheets not loaded at runtime to keep the APK lightweight
python3 - "$ROOT_DIR" "$APP_SRC/assets/www" <<'PYEOF'
import os, sys

root_dir, www_dir = sys.argv[1], sys.argv[2]
corpus_parts = []
for target in (os.path.join(root_dir, "src"), os.path.join(root_dir, "index.html")):
    if os.path.isfile(target):
        with open(target, "r", encoding="utf-8", errors="ignore") as f:
            corpus_parts.append(f.read())
    elif os.path.isdir(target):
        for dp, _, fns in os.walk(target):
            for fn in fns:
                if fn.endswith((".ts", ".tsx", ".js", ".jsx", ".css", ".html", ".json")):
                    with open(os.path.join(dp, fn), "r", encoding="utf-8", errors="ignore") as f:
                        corpus_parts.append(f.read())
corpus = "\n".join(corpus_parts)

removed = 0
saved = 0
for rel in ("assets/aistudio", "src/assets/images"):
    target_dir = os.path.join(www_dir, rel)
    if not os.path.isdir(target_dir):
        continue
    for fn in os.listdir(target_dir):
        full = os.path.join(target_dir, fn)
        if os.path.isfile(full) and fn not in corpus:
            saved += os.path.getsize(full)
            os.remove(full)
            removed += 1
print(f"    Trimmed {removed} unreferenced asset(s) ({saved / 1048576:.1f} MB)")
PYEOF

echo "==> 3/6 Compiling Android resources (aapt2)..."
MANIFEST_FILE="$APP_SRC/AndroidManifest.xml"
if [ -n "${ANDROID_VERSION_CODE:-}" ] || [ -n "${ANDROID_VERSION_NAME:-}" ]; then
  MANIFEST_FILE="$BUILD_TMP/AndroidManifest.xml"
  python3 - "$APP_SRC/AndroidManifest.xml" "$MANIFEST_FILE" "${ANDROID_VERSION_CODE:-}" "${ANDROID_VERSION_NAME:-}" <<'PYEOF'
import re, sys
src_path, dst_path, vcode, vname = sys.argv[1:5]
content = open(src_path, "r", encoding="utf-8").read()
if vcode:
    content = re.sub(r'android:versionCode="[^"]+"', f'android:versionCode="{vcode}"', content, count=1)
if vname:
    content = re.sub(r'android:versionName="[^"]+"', f'android:versionName="{vname}"', content, count=1)
open(dst_path, "w", encoding="utf-8").write(content)
print(f"    Patched APK version -> code={vcode or 'default'}, name={vname or 'default'}")
PYEOF
fi

"$BUILD_TOOLS/aapt2" compile \
  --dir "$APP_SRC/res" \
  -o "$BUILD_TMP/res-compiled/resources.zip"

"$BUILD_TOOLS/aapt2" link \
  -I "$PLATFORM_JAR" \
  --manifest "$MANIFEST_FILE" \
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

python3 - "$ROOT_DIR" "$APK_OUT" <<'PYEOF'
import os, re, sys, zipfile
root_dir, apk_path = sys.argv[1], sys.argv[2]
refs = set()
for dp, _, fns in os.walk(os.path.join(root_dir, "src")):
    for fn in fns:
        if fn.endswith((".ts", ".tsx", ".js", ".jsx", ".css", ".html", ".json")):
            text = open(os.path.join(dp, fn), "r", encoding="utf-8", errors="ignore").read()
            for m in re.findall(r"/(assets/aistudio/[^\"'`\s)]+|src/assets/images/[^\"'`\s)]+)", text):
                refs.add("assets/www/" + m)
with zipfile.ZipFile(apk_path, "r") as z:
    names = set(z.namelist())
missing = sorted(r for r in refs if r not in names)
if missing:
    print(f"ERROR: {len(missing)} referenced runtime asset(s) missing from APK:", file=sys.stderr)
    for m in missing:
        print(f"  - {m}", file=sys.stderr)
    sys.exit(1)
print(f"    Verified all {len(refs)} runtime asset(s) present in APK.")
PYEOF

rm -rf "$BUILD_TMP" "$APP_SRC/assets/www"
ls -lh "$APK_OUT"
echo "Done! Signed APK created at: $APK_OUT"
