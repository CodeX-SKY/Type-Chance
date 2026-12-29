$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Check-Build { if ($LASTEXITCODE -ne 0) {throw "Build failed ($LASTEXITCODE)"} }
$tools='.build/android-15'
if(Test-Path .build/sdk){ $env:ANDROID_HOME="$PWD\.build\sdk" }
$env:GRADLE_USER_HOME="$PWD\.build\gradle-home"
$gradle=if(Test-Path .build/gradle-8.11.1/bin/gradle.bat){'.build/gradle-8.11.1/bin/gradle.bat'}else{'gradle'}
New-Item -ItemType Directory -Force .build/assets | Out-Null
python pack.py
Check-Build
Copy-Item type_chance.html .build/assets/
& $gradle --console plain testReleaseUnitTest assembleRelease
Check-Build
$out='build/outputs/apk/release'
$ks="signing/type.jks"
$pwdFile="signing/password.txt"
if(!(Test-Path $ks)){throw 'Original signing key required'}
java -jar "$tools/lib/apksigner.jar" sign --ks $ks --ks-pass "file:$pwdFile" --out Type-Chance-1.2.1-beta.3.apk "$out/TypeChance-release-unsigned.apk"
Check-Build
java -jar "$tools/lib/apksigner.jar" verify --verbose Type-Chance-1.2.1-beta.3.apk
Check-Build
Get-FileHash Type-Chance-1.2.1-beta.3.apk

