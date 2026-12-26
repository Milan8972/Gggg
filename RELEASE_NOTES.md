# SurveyPro CAD 2025 — v1.0.0

First public release of **SurveyPro CAD 2025** with the full AutoCAD 2025 CUIX customization package, decompiled OPC XML source parts, AutoLISP engineering suite, PDF manuals, and interactive web workbench.

## Release Assets

- `SurveyPro_CAD_2025_Setup.exe` — Standalone 64-bit Windows installer (embeds the full `SurveyPro_CAD_2025.zip` package, includes GUI + **Extract Only** + silent `/S /D=...` mode, and auto-registers `acaddoc.lsp`)
- `SurveyPro_EXE_Source_Decompiled.zip` — Complete unobfuscated C# 5.0 source (`SurveyProInstaller.cs`, `Build_SurveyPro_EXE.bat`, `README_EXE.txt`)
- `SurveyPro_CAD_2025.zip` — Complete ready-to-install AutoCAD 2025 package (`SurveyPro.cuix`, 7 `.lsp` files, 120 PNG icons, `CUIX_Source/`, `Menus/`, `Documentation/`, `README.txt`)
- `SurveyPro_Decompiled.zip` — Unpacked/decompiled source archive (`CUIX_Source/` XML parts, `.lsp` modules, `Menus/`, `Icons/`)
- `SurveyPro.cuix` — Standalone OPC ZIP customization archive (9 XML parts + 120 embedded icons)
- `Installation_Guide.pdf` — Step-by-step manual & automated installation guide
- `Command_Reference.pdf` — Complete 60-command and keyboard shortcut reference
- `SurveyPro_Web_App.zip` — Built static web studio (`dist/`)

## Highlights

- **7 Ribbon Tabs / 60 Working Commands** across Home, Coordinate, Survey, Road Engineering, CAD Tools, Import/Export, and Settings.
- **Classic AutoCAD Dark Model Space Toggle** — Switch the live CAD Viewport between **True Black** (`#000000`) and **Engineering Grey** (`#212830`), persisted in `localStorage`.
- **Real Engineering Math in Pure AutoLISP** — WGS84 Transverse Mercator UTM ↔ Lat/Lon conversion, Bowditch & Transit traverse adjustments, HI/RL leveling checks, chainage/offsets via `vlax-curve`, superelevation, prismoidal & average-end-area earthwork, and KML/KMZ export.
- **Native AutoCAD 2025 Alias Conflict Validator** — Safe Prefix Mode (`0 conflicts` with default `acad.pgp`) alongside optional requested short aliases (`SP`, `PE`, `PD`, `PA`, `BE`, `AZ`, `CH`, `OF`, `RL`, `HI`, `BW`, `EXC`).
- **Live `.cuix` Decompiler** — Inspect and extract any `.cuix` OPC archive (XML parts + PNG icons) right inside the **Shortcuts → CUIX Inspector & Decompiler** view.
- **Decompiled Source Included** — Full unpacked `SurveyPro_CAD_2025/CUIX_Source/` XML and `.lsp` modules are browsable directly in the repository.

## Note on AutoCAD 2025 CUIX Loading

Load `SurveyPro.cuix` with `CUILOAD`, then open `CUI` once and click **Apply / OK** so AutoCAD 2025 generates its native binary cache cleanly.
