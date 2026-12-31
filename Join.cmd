@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
if exist FrameCue-single.zip goto :existing
if exist FrameCue.html goto :existing
if not exist FrameCue-single.zip.001 goto :failed
if not exist FrameCue-single.zip.002 goto :failed
if not exist FrameCue-single.zip.003 goto :failed
copy /b /-y FrameCue-single.zip.001+FrameCue-single.zip.002+FrameCue-single.zip.003 FrameCue-single.zip <nul || goto :failed
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -Algorithm SHA256 -LiteralPath '.\FrameCue-single.zip').Hash -ne '24fa4352abd65b72cbc1273b9f85cc8e909750b769b7caacfb29aed3cc478055') { throw 'Checksum mismatch' }; Expand-Archive -LiteralPath '.\FrameCue-single.zip' -DestinationPath '.'" || goto :failed
echo Ready. Open FrameCue.html in your browser.
pause
exit /b 0
:existing
echo A previous file already exists. Use an empty folder. Your files were not changed.
pause
exit /b 1
:failed
echo Check all three files or open FrameCue-single.zip.001 with 7-Zip.
pause
exit /b 1
