@echo off
setlocal
chcp 65001 >nul
title 上传代码到 GitHub
set "PATH=D:\My_Coding\git\cmd;D:\My_Coding\git\mingw64\bin;D:\My_Coding\Node.js;%PATH%"
set "HTTP_PROXY=http://127.0.0.1:12450"
set "HTTPS_PROXY=http://127.0.0.1:12450"

cd /d "%~dp0"

echo ================================================
echo   把最新修改提交并推送到 GitHub
echo ================================================
echo.
git status --short
echo.

if not "%~1"=="" goto HAVEMSG
set "MSG="
set /p "MSG=请输入这次修改的说明（直接回车用默认值）："
if not defined MSG set "MSG=更新个人中台"
goto GOTMSG

:HAVEMSG
set "MSG=%~1"

:GOTMSG
echo.
echo [1/3] 暂存全部修改...
git add -A

echo [2/3] 提交...
git commit -m "%MSG%"
if errorlevel 1 echo   （没有新的修改，跳过提交）

echo [3/3] 推送到 GitHub...
git push
if errorlevel 1 goto FAILED

echo.
echo   完成！看看 https://github.com/jojo-w-w-w/personal-hub
echo.
pause
exit /b 0

:FAILED
echo.
echo   推送失败：请确认网络正常、代理（127.0.0.1:12450）已开启。
echo   GitHub 授权窗口如果弹出，点同意即可。
echo.
pause
exit /b 1
