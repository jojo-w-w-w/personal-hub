@echo off
chcp 65001 >nul
set "PATH=D:\My_Coding\Node.js;%PATH%"
cd /d "%~dp0"
echo Node version:
node -v
npm -v
echo.
echo Installing dependencies, please wait...
call npm install --no-audit --no-fund
if errorlevel 1 goto :fail
echo.
echo DONE. Now double-click start-dev.cmd
pause
exit /b 0
:fail
echo.
echo INSTALL FAILED - please send the error above back.
pause
exit /b 1
