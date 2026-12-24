@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "ELECTRON_RUN_AS_NODE=1"
set "work=.folio-update-%RANDOM%-%RANDOM%-%RANDOM%"
mkdir "%work%" || goto failed
"Selida.exe" "resources\app\update.mjs" prepare "%work%"
if "%errorlevel%"=="10" goto install
if not "%errorlevel%"=="0" goto failed
goto done

:install
rem Run outside the installed runtime so Windows can replace Selida.exe.
"%work%\runtime\Selida.exe" "resources\app\update.mjs" install "%work%"
set "result=%errorlevel%"
rmdir /s /q "%work%\runtime"
if not "%result%"=="0" goto failed
:done
rmdir "%work%"
popd
if not defined CI pause
exit /b 0

:failed
rmdir "%work%" 2>nul
echo Update stopped. Close Selida before retrying. Keep any recovery folder mentioned above.
popd
if not defined CI pause
exit /b 1
