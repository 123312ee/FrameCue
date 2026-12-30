@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
if not exist "runtime\node.exe" (
 echo Please extract the entire ZIP before starting FrameCue.
 pause
 exit /b 1
)
"runtime\node.exe" "service\tools\comfy-check.mjs" --port 17382 --count 20 > "Test-GPU-20-result.json" && type "Test-GPU-20-result.json"
set "EXIT_STATUS=%ERRORLEVEL%"
if not "%EXIT_STATUS%"=="0" (
 echo FrameCue returned an error. Check messages above.
 pause
)
if "%EXIT_STATUS%"=="0" pause
exit /b %EXIT_STATUS%
