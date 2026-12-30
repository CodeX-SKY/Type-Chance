#!/bin/bash
set -euo pipefail
umask 077
: "${CERT:?missing certificate}" "${PROFILE:?missing profile}" "${TEAM:?missing team}" "${PASSWORD:?missing password}"
: "${ARCHIVE_PASSWORD:?missing artifact password}"
[[ "${#ARCHIVE_PASSWORD}" -ge 20 ]]
case "$METHOD" in
  debugging) identity="Apple Development";;
  release-testing|app-store-connect) identity="Apple Distribution";;
  *) exit 2;;
esac
BUNDLE=${BUNDLE:-uz.codexsky.deeds}
[[ "$BUNDLE" =~ ^[A-Za-z0-9.-]+$ ]]
[[ -z "$STORE" || "$STORE" =~ ^[0-9]+$ ]]
[[ -z "$GOOGLE" || "$GOOGLE" =~ ^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$ ]]
[[ -z "$REPORT" || "$REPORT" =~ ^https://[a-zA-Z0-9.-]+/reports$ ]]
[[ -z "$FIREBASE" || "$FIREBASE" =~ ^[a-zA-Z0-9_-]{12,}$ ]]
[[ -z "$REPORT" && -z "$FIREBASE" || -n "$REPORT" && -n "$FIREBASE" ]]
if ! command -v 7zz >/dev/null && ! command -v 7z >/dev/null; then
  brew install sevenzip
fi
zipper=$(command -v 7zz || command -v 7z)
tmp=$(mktemp -d "$RUNNER_TEMP/deeds.XXXXXXXX")
chain="$tmp/ci.keychain-db"
pass=$(openssl rand -hex 32)
installed=""
cleanup() {
  security delete-keychain "$chain" 2>/dev/null || true
  if [[ -n "$installed" ]]; then rm -f "$installed"; fi
  rm -f "$tmp/cert.p12" "$tmp/app.mobileprovision" "$tmp/profile.plist" "$tmp/export.plist"
}
trap cleanup EXIT
printf %s "$CERT" | base64 -D > "$tmp/cert.p12"
printf %s "$PROFILE" | base64 -D > "$tmp/app.mobileprovision"
unset CERT PROFILE
security create-keychain -p "$pass" "$chain"
security set-keychain-settings -lut 1800 "$chain"
security unlock-keychain -p "$pass" "$chain"
security import "$tmp/cert.p12" -k "$chain" -P "$PASSWORD" -T /usr/bin/codesign -T /usr/bin/security
unset PASSWORD
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$pass" "$chain" >/dev/null
security list-keychains -d user -s "$chain"
security cms -D -i "$tmp/app.mobileprovision" > "$tmp/profile.plist"
export BUNDLE
uuid=$(python3 - "$tmp" <<'PY'
import datetime, os, pathlib, plistlib, sys, uuid
folder = pathlib.Path(sys.argv[1])
p = plistlib.loads((folder / 'profile.plist').read_bytes())
team, bundle = os.environ['TEAM'], os.environ['BUNDLE']
assert team in p['TeamIdentifier']
assert p['Entitlements']['application-identifier'].endswith('.' + bundle)
assert p['ExpirationDate'] > datetime.datetime.utcnow()
profile = str(uuid.UUID(p['UUID'])).upper()
options = dict(method=os.environ['METHOD'], destination='export', teamID=team, signingStyle='manual',
               provisioningProfiles={bundle:profile}, manageAppVersionAndBuildNumber=False)
(folder / 'export.plist').write_bytes(plistlib.dumps(options))
print(profile)
PY
)
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
installed="$profiles/$uuid.mobileprovision"
cp "$tmp/app.mobileprovision" "$installed"
scheme=uz.codexsky.deeds.disabled
if [[ -n "$GOOGLE" ]]; then scheme="com.googleusercontent.apps.${GOOGLE%%.*}"; fi
mkdir -p build
xcodebuild -quiet -project ios/Deeds.xcodeproj -scheme Deeds -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$tmp/Deeds.xcarchive" \
  CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_IDENTITY="$identity" \
  PROVISIONING_PROFILE_SPECIFIER="$uuid" DEEDS_BUNDLE_ID="$BUNDLE" CURRENT_PROJECT_VERSION="$GITHUB_RUN_NUMBER" \
  DEEDS_GOOGLE_CLIENT="$GOOGLE" DEEDS_GOOGLE_SCHEME="$scheme" DEEDS_STORE_ID="$STORE" \
  DEEDS_FIREBASE_KEY="$FIREBASE" DEEDS_REPORT_URL="$REPORT" archive
xcodebuild -exportArchive -archivePath "$tmp/Deeds.xcarchive" -exportOptionsPlist "$tmp/export.plist" -exportPath "$tmp/out"
# A public repository's artifact must not expose the profile or device IDs.
"$zipper" a -mhe=on -p"$ARCHIVE_PASSWORD" build/Deeds.7z "$tmp"/out/*.ipa >/dev/null
"$zipper" t -p"$ARCHIVE_PASSWORD" build/Deeds.7z >/dev/null
