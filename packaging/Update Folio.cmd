@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "ELECTRON_RUN_AS_NODE=1"
"Folio.exe" "resources\app\update.mjs"
if errorlevel 1 echo Update failed. Your current copy is unchanged.
popd
pause
