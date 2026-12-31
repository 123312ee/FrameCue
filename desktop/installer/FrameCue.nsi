# Compile with NSIS 3.11+, makensis -D... options set by the build script.
Target amd64-unicode
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
Name "FrameCue 镜语 2.1"
Caption "FrameCue 镜语    |    工作台安装"
OutFile "${OUTPUT}"
RequestExecutionLevel user
ManifestSupportedOS all
SetCompressor /FINAL zlib
SetDatablockOptimize on
CRCCheck force
ShowInstDetails show
InstallDir "$LOCALAPPDATA\FrameCue"
BrandingText "FrameCue   /   Windows x64"
VIProductVersion "2.1.0.0"
VIAddVersionKey "FileVersion" "2.1.0"
VIAddVersionKey "ProductVersion" "2.1.0"
VIAddVersionKey "ProductName" "FrameCue"
VIAddVersionKey "FileDescription" "FrameCue 桌面工作台"
VIAddVersionKey "LegalCopyright" "FrameCue contributors. Third-party licenses included."
!define MUI_ABORTWARNING
!define MUI_DIRECTORYPAGE_TEXT_TOP "将工作台安装到一个新文件夹。保留之前的项目、个人文件和快捷方式。建议使用默认位置或较短的本地路径。整个安装过程不需要联网或管理员权限。"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckDirectory
!define MUI_PAGE_HEADER_TEXT "安装 FrameCue 镜语"
!define MUI_PAGE_HEADER_SUBTEXT "Windows 10 / 11 x64    ·    内置离线运行环境"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "工作台已就绪"
!define MUI_FINISHPAGE_TEXT "已安装到 $INSTDIR。$\r$\n$\r$\n以后双击桌面上的 FrameCue，或打开安装目录里的 Start.cmd。启动窗口需要保持打开，按 Ctrl+C 可退出。$\r$\n$\r$\n浏览器地址是 http://127.0.0.1:17382/ 。需要配置写词或绘图时，打开 FrameCue.cmd。"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "启动工作台并打开浏览器"
!define MUI_FINISHPAGE_RUN_FUNCTION StartStudio
!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "SimpChinese"

Function .onInit
  SetShellVarContext current
  ; Preserve a supplied /D= during unattended installation.
  StrCmp $INSTDIR "$LOCALAPPDATA\FrameCue" 0 done
  StrCpy $1 1
  tryfolder:
  IfFileExists "$INSTDIR" taken done
  taken:
  IntOp $1 $1 + 1
  StrCpy $INSTDIR "$LOCALAPPDATA\FrameCue-$1"
  Goto tryfolder
  done:
FunctionEnd

Function CheckDirectory
  ; Never inherit stale runtime files, overwrite an old installation or touch a user's data.
  IfFileExists "$INSTDIR" 0 done
    MessageBox MB_ICONEXCLAMATION|MB_OK "这个路径已经存在。请在路径末尾加上一个新文件夹名，例如 FrameCue-2，原文件将保持不变。" /SD IDOK
    SetErrorLevel 3
    Abort
  done:
  SetErrorLevel 0
FunctionEnd

Section "FrameCue" SEC_MAIN
  Call CheckDirectory
  SetOverwrite off
  ClearErrors
  SetOutPath "$INSTDIR"
  IfErrors bad
  File /r "${PAYLOAD}\*"
  IfErrors bad
  IfFileExists "$INSTDIR\runtime\node.exe" 0 bad
  IfFileExists "$INSTDIR\Start.cmd" 0 bad
  IfFileExists "$INSTDIR\service\dist\index.html" 0 bad
  DetailPrint "正在逐项校验文件…"
  InitPluginsDir
  File "/oname=$PLUGINSDIR\check.cjs" "${CHECKER}"
  File "/oname=$PLUGINSDIR\hashes.json" "${HASHES}"
  System::Call 'kernel32::SetEnvironmentVariableW(w "NODE_OPTIONS",p 0)'
  System::Call 'kernel32::SetEnvironmentVariableW(w "NODE_PATH",p 0)'
  nsExec::ExecToStack /TIMEOUT=180000 '"$INSTDIR\runtime\node.exe" "$PLUGINSDIR\check.cjs" "$INSTDIR"'
  Pop $0
  Pop $1
  DetailPrint "$1"
  StrCmp $0 "0" 0 bad
  StrCpy $1 1
  StrCpy $2 "$DESKTOP\FrameCue.lnk"
  trylink:
  IfFileExists "$2" occupied link
  occupied:
  IntOp $1 $1 + 1
  StrCpy $2 "$DESKTOP\FrameCue ($1).lnk"
  Goto trylink
  link:
  ClearErrors
  CreateShortcut "$2" "$INSTDIR\Start.cmd" "" "$SYSDIR\shell32.dll" 14 SW_SHOWNORMAL "" "FrameCue 镜语"
  IfErrors 0 success
  MessageBox MB_ICONEXCLAMATION|MB_OK "已安装。桌面快捷方式创建失败，可以直接打开安装文件夹里的 Start.cmd。" /SD IDOK
  success:
  SetErrorLevel 0
  Goto done
  bad:
  MessageBox MB_ICONSTOP|MB_OK "没有通过安装校验。请检查磁盘空间，重新下载安装文件，并选择新的本地路径。未启动工作台。" /SD IDOK
  SetErrorLevel 2
  Abort
  done:
SectionEnd

Function StartStudio
  SetOutPath "$INSTDIR"
  ExecShell "open" "$INSTDIR\Start.cmd"
  IfErrors 0 done
  MessageBox MB_ICONINFORMATION|MB_OK "请打开 $INSTDIR\Start.cmd 启动工作台。" /SD IDOK
  done:
FunctionEnd
