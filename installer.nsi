Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
!define APP "NEXUS"
!define VER "1.0.3"
!define EXE "NEXUS.exe"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\NEXUS"
Name "${APP}"
OutFile "dist/NEXUS-Setup-${VER}.exe"
InstallDir "$LOCALAPPDATA\Programs\NEXUS"
InstallDirRegKey HKCU "Software\NEXUS" "InstallDir"
RequestExecutionLevel user
BrandingText "NEXUS · Elhouseni Group"
VIProductVersion "1.0.3.0"
VIAddVersionKey "ProductName" "NEXUS"
VIAddVersionKey "CompanyName" "Elhouseni Group"
VIAddVersionKey "FileDescription" "NEXUS Setup"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "LegalCopyright" "Elhouseni Group"
!include "MUI2.nsh"
!define MUI_ICON "build/icon.ico"
!define MUI_UNICON "build/icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "افتح NEXUS دلوقتي"
!define MUI_WELCOMEPAGE_TITLE "أهلًا بيك في تثبيت NEXUS"
!define MUI_WELCOMEPAGE_TEXT "البرنامج ده هيثبّت سيستم NEXUS على جهازك كتطبيق: ملفي وNEXUS والموارد البشرية والحسابات والدعم.$\r$\n$\r$\nهيتعمل اختصار على سطح المكتب، والتطبيق بيفضل شغال جنب الساعة عشان إشعارات الطوارئ توصلك.$\r$\n$\r$\nدوس «التالي» عشان تكمّل."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Arabic"

Function .onInstSuccess
  ; تحديث بصمت من جوه التطبيق: افتحه تاني بعد ما يخلص
  IfSilent 0 +2
  Exec '"$INSTDIR\${EXE}"'
FunctionEnd

Function .onInit
  ; لو التطبيق شغال، اقفله قبل التحديث
  nsExec::Exec 'taskkill /F /IM ${EXE}'
FunctionEnd

Section "Install"
  SetOutPath "$INSTDIR"
  File /r "dist/win-unpacked/*"
  WriteUninstaller "$INSTDIR\Uninstall NEXUS.exe"
  CreateShortcut "$DESKTOP\NEXUS.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortcut "$SMPROGRAMS\NEXUS.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  WriteRegStr HKCU "Software\NEXUS" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "NEXUS"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Elhouseni Group"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall NEXUS.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM ${EXE}'
  Delete "$DESKTOP\NEXUS.lnk"
  Delete "$SMPROGRAMS\NEXUS.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.elhouseni.nexus"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "NEXUS"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
  DeleteRegKey HKCU "Software\NEXUS"
SectionEnd
