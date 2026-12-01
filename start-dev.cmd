@echo off
chcp 65001 >nul
set "PATH=D:\My_Coding\Node.js;%PATH%"
cd /d "%~dp0"
if not exist "node_modules\next\package.json" (
  echo Dependencies not found, installing now...
  call npm install --no-audit --no-fund
  if errorlevel 1 goto :fail
)
echo.
echo   Open browser:  http://localhost:3000
echo   Stop server :  Ctrl + C
echo.
call npm run dev
goto :eof
:fail
echo INSTALL FAILED - please send the error above back.
pause
