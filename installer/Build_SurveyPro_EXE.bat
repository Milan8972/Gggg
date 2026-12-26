@echo off
setlocal
REM Builds standalone 64-bit SurveyPro_CAD_2025_Setup.exe using built-in Windows .NET Framework 4.x csc.exe
set "SCRIPT_DIR=%~dp0"
set "ROOT_DIR=%SCRIPT_DIR%.."
set "ZIP_PATH=%ROOT_DIR%\release\SurveyPro_CAD_2025.zip"
set "OUT_EXE=%ROOT_DIR%\release\SurveyPro_CAD_2025_Setup.exe"

if not exist "%ZIP_PATH%" (
  echo [ERROR] Missing "%ZIP_PATH%". Run "npm run release:assets" first.
  exit /b 1
)

set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo [ERROR] Could not locate 64-bit .NET Framework csc.exe at %CSC%
  exit /b 1
)

"%CSC%" /nologo /target:winexe /platform:x64 /optimize+ ^
  /out:"%OUT_EXE%" ^
  /r:System.dll ^
  /r:System.Drawing.dll ^
  /r:System.Windows.Forms.dll ^
  /r:System.IO.Compression.dll ^
  /r:System.IO.Compression.FileSystem.dll ^
  /resource:"%ZIP_PATH%",SurveyPro_CAD_2025.zip ^
  "%SCRIPT_DIR%SurveyProInstaller.cs"

if errorlevel 1 (
  echo [ERROR] Build failed.
  exit /b 1
)

echo [OK] Built "%OUT_EXE%"
endlocal
