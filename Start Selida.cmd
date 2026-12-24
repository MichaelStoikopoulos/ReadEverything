@echo off
setlocal
pushd "%~dp0" || exit /b 1
echo Starting Selida from "%CD%"

for %%F in (package.json package-lock.json native\main.ts ui\app.tsx) do (
  if not exist "%%F" (
    echo Missing %%F beside this launcher.
    goto incomplete
  )
)
where node.exe >nul 2>nul || goto neednode
where npm.cmd >nul 2>nul || goto neednode

node -e "const pkg=require('./package.json'),lock=require('./package-lock.json');if(pkg.name!=='folio'||lock.name!==pkg.name||lock.version!==pkg.version||!(lock.lockfileVersion>=1))process.exit(1)" 2>nul
if errorlevel 1 (
  echo Cannot read matching package.json and package-lock.json files.
  goto incomplete
)
if not exist "node_modules\.bin\electron.cmd" (
  echo Installing dependencies for the first run. Internet access is required.
  call npm.cmd --prefix . ci --include=dev
  if errorlevel 1 goto failed
)
if /i "%~1"=="--install-only" goto success
call npm.cmd --prefix . start
if errorlevel 1 goto failed

:success
popd
exit /b 0

:neednode
echo Please install Node.js 24 LTS from https://nodejs.org/ and reopen this launcher.
goto failed

:incomplete
echo Right-click the downloaded ZIP and choose Extract All into a new folder.
echo Open the extracted ReadEverything folder and run Start Selida.cmd there.
echo Keep the launcher, package.json, package-lock.json, native and ui together.
for /d %%D in ("ReadEverything*") do (
  if exist "%%D\Start Selida.cmd" if exist "%%D\package-lock.json" echo Try "%%~fD\Start Selida.cmd"
)

:failed
echo Selida could not start. Check the message above.
if /i not "%~1"=="--install-only" pause
popd
exit /b 1
