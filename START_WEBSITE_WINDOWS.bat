@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22 or newer.
  pause
  exit /b 1
)
set "PORT=8155"
echo.
echo GRADMAP BD - V4.6 PROFILE SAVE + CACHE REPAIR
echo The website address is http://localhost:8145
echo This version uses 8155 to avoid older copies and cached website files.
echo.
set "AUTO_OPEN_BROWSER=1"
set "AUTO_OPEN_ACCOUNT_FORM=0"
node server.js
if errorlevel 1 (
 echo The site could not start. If 8155 is already running, close the other GradMap instance.
 pause
)
