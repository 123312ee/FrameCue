@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0" || goto :unpack
if not exist "runtime\node.exe" goto :unpack
if not exist "components.mjs" goto :unpack
if not exist "launch.mjs" goto :unpack
if not exist "setup.mjs" goto :unpack
if not exist "binaries.json" goto :unpack
set "NODE_OPTIONS="
set "NODE_PATH="
"runtime\node.exe" "setup.mjs"
set "FC_EXIT=%ERRORLEVEL%"
if not "%FC_EXIT%"=="0" pause
exit /b %FC_EXIT%

:unpack
echo FrameCue: Extract the complete Windows ZIP to a local folder, then open FrameCue.cmd.
pause
exit /b 1
