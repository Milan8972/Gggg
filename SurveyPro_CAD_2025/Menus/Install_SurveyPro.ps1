# SurveyPro CAD 2025 — Automated Windows PowerShell Installer
# Target: AutoCAD 2025 (Windows 10/11, 64-bit)
param(
  [string]$InstallDir = "C:\SurveyPro_CAD_2025"
)

$ErrorActionPreference = "Stop"
$SourceDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

Write-Host "Installing SurveyPro CAD 2025 to $InstallDir ..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
Copy-Item -Path "$SourceDir\*" -Destination $InstallDir -Recurse -Force

# Locate AutoCAD 2025 User Support folder
$AcadRoot = Join-Path $env:APPDATA "Autodesk\AutoCAD 2025"
if (Test-Path $AcadRoot) {
  $SupportDirs = Get-ChildItem -Path $AcadRoot -Directory -Recurse | Where-Object { $_.Name -eq "Support" }
  foreach ($sdir in $SupportDirs) {
    $acaddoc = Join-Path $sdir.FullName "acaddoc.lsp"
    $loaderLine = "(load `"$($InstallDir -replace '\\', '/')/SurveyPro_Startup.lsp`")"
    if (-not (Test-Path $acaddoc) -or -not (Select-String -Path $acaddoc -SimpleMatch "SurveyPro_Startup.lsp" -Quiet)) {
      Add-Content -Path $acaddoc -Value "`n;; SurveyPro CAD 2025 Auto-Loader`n$loaderLine`n"
      Write-Host "Registered auto-loader in $acaddoc" -ForegroundColor Green
    }
  }
} else {
  Write-Warning "AutoCAD 2025 AppData folder not detected. Add $InstallDir to Support & Trusted Paths manually inside OPTIONS."
}

Write-Host "Done! Open AutoCAD 2025 and add '$InstallDir' to OPTIONS > Files > Support File Search Path and Trusted Locations." -ForegroundColor Green
