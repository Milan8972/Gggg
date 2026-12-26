SurveyPro CAD 2025 — Standalone Windows EXE Installer (Decompiled Source)
===========================================================================

This folder contains the full, readable C# source code used to compile
SurveyPro_CAD_2025_Setup.exe (no external NuGet packages or obfuscation).

Files:
  SurveyProInstaller.cs     Full C# 5.0 WinForms + CLI installer source
  Build_SurveyPro_EXE.bat   1-click Windows compiler using built-in csc.exe

What the EXE does:
  1. Embeds release\SurveyPro_CAD_2025.zip directly as a .NET resource.
  2. Provides a dark GUI installer (default path: C:\SurveyPro_CAD_2025).
  3. Includes "Extract Only" to unpack SurveyPro.cuix, CUIX_Source XMLs,
     AutoLISP modules, icons, menus, and PDFs without editing acaddoc.lsp.
  4. Optionally registers AutoCAD 2025 Support\acaddoc.lsp auto-load.
  5. Guards archive extraction against path traversal (zip-slip).

Silent CLI installation:
  SurveyPro_CAD_2025_Setup.exe /S
  SurveyPro_CAD_2025_Setup.exe /S /D=D:\Tools\SurveyPro_CAD_2025
  SurveyPro_CAD_2025_Setup.exe /S /NOACAD

Rebuild locally on Windows 10/11:
  1. npm run release:assets
  2. installer\Build_SurveyPro_EXE.bat
  Output: release\SurveyPro_CAD_2025_Setup.exe

Inspecting / Decompiling:
  Because the executable is a clean, unobfuscated .NET Framework 4.x x64
  assembly, you can inspect both its IL/C# code and the embedded
  SurveyPro_CAD_2025.zip resource in ILSpy, dnSpy, or directly in this folder.
