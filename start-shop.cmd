@echo off
rem ==========================================================================
rem  START SHOP  -  double-click this file to open the shop on this computer.
rem
rem  It starts a small web server that only this computer can reach and opens
rem  the shop in your browser. It uses Python if it is installed, otherwise
rem  Node.js. If neither is installed it simply opens index.html.
rem
rem  To stop the shop: close this window (or press Ctrl+C in it).
rem ==========================================================================
setlocal
title Shop - close this window to stop
cd /d "%~dp0"

rem ---- find a free port between 8080 and 8090 -------------------------------
set PORT=8080
:findport
netstat -ano 2>nul | findstr /r /c:":%PORT% .*LISTENING" >nul 2>&1
if errorlevel 1 goto portfound
set /a PORT+=1
if %PORT% GTR 8090 (
  echo Ports 8080 to 8090 are all in use. Close other programs and try again.
  pause
  exit /b 1
)
goto findport
:portfound

set URL=http://127.0.0.1:%PORT%/

rem ---- which program can serve the files? -----------------------------------
set RUNNER=
python -c "import sys" >nul 2>&1
if not errorlevel 1 set RUNNER=python
if not defined RUNNER (
  py -3 -c "import sys" >nul 2>&1
  if not errorlevel 1 set RUNNER=py -3
)
if not defined RUNNER (
  node --version >nul 2>&1
  if not errorlevel 1 set RUNNER=node
)

if not defined RUNNER (
  echo.
  echo  Python and Node.js were not found, so the shop opens straight from the folder.
  echo  That works for everything in the sample shop.
  echo.
  start "" "%~dp0index.html"
  timeout /t 5 >nul
  exit /b 0
)

echo.
echo  ------------------------------------------------------------
echo   The shop is running at   %URL%
echo   Admin panel:             %URL%admin/
echo.
echo   Your browser opens in a moment.
echo   TO STOP THE SHOP: close this window (or press Ctrl+C).
echo  ------------------------------------------------------------
echo.

rem ---- open the browser two seconds after the server starts -----------------
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start "" %URL%"

if "%RUNNER%"=="node" (
  node tools\serve.mjs %PORT% --quiet
) else (
  %RUNNER% -m http.server %PORT% --bind 127.0.0.1
)

echo.
echo  The shop has stopped.
pause
endlocal
