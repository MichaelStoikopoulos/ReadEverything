@echo off
setlocal
pushd "%~dp0" || exit /b 1
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 24 LTS from https://nodejs.org/ and reopen this launcher.
  goto failed
)
echo Starting Folio from "%CD%"
if not exist "node_modules\.bin\electron.cmd" (
  echo Installing dependencies for the first run. Internet access is required.
  call npm.cmd ci
  if errorlevel 1 goto failed
)
call npm.cmd start
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo Folio could not start. Check the message above.
pause
popd
exit /b 1
