@echo off
chcp 65001 >nul
set "ELECTRON_RUN_AS_NODE="
if exist "%~dp0release\OhmStow-1.3.0-Windows.exe" (
  start "" "%~dp0release\OhmStow-1.3.0-Windows.exe"
  exit /b 0
)
if exist "%~dp0release\win-unpacked\元芯仓.exe" (
  start "" "%~dp0release\win-unpacked\元芯仓.exe"
  exit /b 0
)
echo 未找到打包程序。请查看 使用说明.txt，使用 npm ci 和 npm run dev 启动开发版。
pause
