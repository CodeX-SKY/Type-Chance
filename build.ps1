param([switch]$Offline)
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
$gradleArgs = @('--console','plain','testReleaseUnitTest','assembleRelease')
if ($Offline) { $gradleArgs += '--offline' }
& $gradle @gradleArgs
Check-Build
$out='build/outputs/apk/release'
$ks="signing/type.jks"
$pwdFile="signing/password.txt"
if(!(Test-Path $ks)){throw 'Original signing key required'}
java -jar "$tools/lib/apksigner.jar" sign --ks $ks --ks-pass "file:$pwdFile" --out Deeds-1.3.1.apk "$out/TypeChance-release-unsigned.apk"
Check-Build
java -jar "$tools/lib/apksigner.jar" verify --verbose Deeds-1.3.1.apk
Check-Build
Get-FileHash Deeds-1.3.1.apk

