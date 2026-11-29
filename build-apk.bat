@echo off
rem Double-click to build the APK. See tools\build-apk.ps1.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\build-apk.ps1" %*
echo.
pause
