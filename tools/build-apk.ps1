# Builds the release APK on this PC and copies it to Downloads. Started by build-apk.bat in the project root.
#   build-apk.bat            asks which one
#   build-apk.bat hp         the phone (arm64)
#   build-apk.bat emulator   the Android emulator (x86_64)
param([ValidateSet('hp', 'emulator')][string]$Target)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$android = Join-Path $root 'android'

if (-not $Target) {
    Write-Host ''
    Write-Host '  1 = APK untuk HP'
    Write-Host '  2 = APK untuk emulator'
    $Target = if ((Read-Host 'Pilih 1 atau 2') -eq '2') { 'emulator' } else { 'hp' }
}
$abi, $name = if ($Target -eq 'emulator') { 'x86_64', 'mono-finance-emulator.apk' } else { 'arm64-v8a', 'mono-finance.apk' }

if (-not (Test-Path (Join-Path $android 'gradlew.bat'))) {
    Write-Host 'Folder android belum ada. Jalankan dulu:  npx expo prebuild -p android' -ForegroundColor Red
    exit 1
}
$running = Get-CimInstance Win32_Process -Filter "Name='java.exe'" | Where-Object { $_.CommandLine -match 'GradleWrapperMain|gradle-wrapper' }
if ($running) {
    Write-Host 'Masih ada build lain yang jalan. Tunggu sampai selesai dulu.' -ForegroundColor Red
    exit 1
}

# temporary and Gradle folders on D: (the same ones the earlier builds used)
$temp = 'D:\mf-build-tmp'
New-Item -ItemType Directory -Force $temp | Out-Null
$env:TEMP = $temp
$env:TMP = $temp
if (Test-Path 'D:\gradle-home') { $env:GRADLE_USER_HOME = 'D:\gradle-home' }
$env:JAVA_TOOL_OPTIONS = "-Djavax.net.ssl.trustStoreType=Windows-ROOT -Djava.io.tmpdir=$temp"

Write-Host "Build $name ($abi). Biasanya 5 sampai 20 menit, jangan ditutup." -ForegroundColor Cyan
$started = Get-Date
Push-Location $android
try {
    # Gradle writes warnings to stderr; that alone is not a failure
    $ErrorActionPreference = 'Continue'
    & .\gradlew.bat assembleRelease "-PreactNativeArchitectures=$abi" --max-workers=2 --no-daemon `
        '-Pkotlin.compiler.execution.strategy=in-process' `
        -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease `
        -I (Join-Path $PSScriptRoot 'short-cxx.init.gradle')
    $code = $LASTEXITCODE
} finally {
    Pop-Location
    $ErrorActionPreference = 'Stop'
}
if ($code -ne 0) {
    Write-Host 'Build GAGAL. Baca pesan error di atas (cari tulisan "What went wrong").' -ForegroundColor Red
    exit $code
}

$apk = Join-Path $android 'app\build\outputs\apk\release\app-release.apk'
$out = Join-Path $HOME "Downloads\$name"
Copy-Item $apk $out -Force
$mb = [math]::Round((Get-Item $out).Length / 1MB, 1)
$minutes = [math]::Round(((Get-Date) - $started).TotalMinutes, 1)
Write-Host ''
Write-Host "Selesai dalam $minutes menit: $out ($mb MB)" -ForegroundColor Green

if ($Target -eq 'emulator') {
    $adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
    if ((Test-Path $adb) -and (& $adb devices | Select-String '^emulator-\d+\s+device')) {
        & $adb -e install -r $out
        & $adb -e shell monkey -p com.anonymous.monofinance -c android.intent.category.LAUNCHER 1 | Out-Null
        Write-Host 'Sudah dipasang di emulator dan dibuka.' -ForegroundColor Green
    } else {
        Write-Host 'Emulator belum nyala. Nyalakan, lalu seret file APK itu ke layarnya.'
    }
} else {
    Write-Host 'Kirim file itu ke HP, backup dulu, lalu install menimpa yang lama.'
}
