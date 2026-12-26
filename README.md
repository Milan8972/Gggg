# SurveyPro CAD 2025

AutoCAD 2025 CUIX workspace designer, decompiled source package, and AutoLISP suite for civil survey and road engineering.

## What Is Included

- **Web Studio (`src/`)** — Interactive React + TypeScript workbench that previews all 7 `SURVEYPRO` ribbon tabs (60 commands), validates AutoCAD 2025 native shortcut conflicts, runs live survey math (UTM ↔ WGS84, Bowditch/Transit traverse, HI leveling, superelevation, earthwork), includes a live **`.cuix` Decompiler**, and builds downloadable packages directly in the browser.
- **Windows EXE Installer Source (`installer/`)** — Unobfuscated C# 5.0 WinForms + CLI installer (`SurveyProInstaller.cs`, `Build_SurveyPro_EXE.bat`, `README_EXE.txt`) compiled on GitHub Actions `windows-latest` into the standalone **`SurveyPro_CAD_2025_Setup.exe`** release asset.
- **Unpacked / Decompiled Package (`SurveyPro_CAD_2025/`)** — Ready-to-browse source deliverables checked directly into this repository:
  - `SurveyPro.cuix` — Open Packaging Conventions (OPC) ZIP archive containing all 9 XML customization parts and 120 embedded PNG icons (`16×16` and `32×32`).
  - `CUIX_Source/` — Decompiled XML parts (`[Content_Types].xml`, `_rels/.rels`, `Header.cui`, `MenuGroup.cui`, `RibbonRoot.cui`, `ToolbarRoot.cui`, `PopMenuRoot.cui`, `KeyboardShortcutRoot.cui`, `WorkspaceRoot.cui`).
  - `SurveyPro_Main.lsp` & `SurveyPro_Startup.lsp` — Master controller, error/undo wrappers, settings, and startup loader.
  - `SurveyPro_Tools/` — 5 modular AutoLISP libraries (`Coordinate_Tools.lsp`, `Survey_Tools.lsp`, `Road_Engineering.lsp`, `CAD_Automation.lsp`, `Export_Import.lsp`).
  - `Icons/` — 120 binary PNG icons grouped by `Coordinate/`, `Survey/`, `Road/`, and `Export/`.
  - `Menus/` — Classic `SurveyPro.mnu`, `SurveyPro_Ribbon_Source.xml`, `SurveyPro_Shortcuts.pgp`, `Install_SurveyPro.scr`, `Install_SurveyPro.ps1`, and `acaddoc_loader_snippet.lsp`.
  - `Documentation/` — `Installation_Guide.pdf` and `Command_Reference.pdf`.

## Ribbon Tabs (60 Commands)

1. **HOME** — Load SurveyPro, Coordinate Display, Point Creation, Distance Calc, Area Calc, Settings
2. **COORDINATE** — Point Coordinate, P2P Distance, Bearing & Azimuth, Azimuth, Coordinate Conversion, UTM Zone Conversion, Coordinate Label, Export Coordinates
3. **SURVEY** — Traverse, Bowditch Adjustment, Transit Rule, Level Calculation, RL Calculation, HI Method, Profile, Cross Section, Offset
4. **ROAD ENGINEERING** — Chainage, Alignment Stationing, Left/Right Offsets, Cross Section, L-Section, Road Profile, Superelevation, Earthwork, Cut & Fill, Volume, Quantity Estimation
5. **CAD TOOLS** — Join Lines, Polyline Tools, Layer Manager, Block Manager, Text Alignment, Auto Numbering, Renumbering, Duplicate Point Detection, Boundary Selection, Object Cleanup
6. **IMPORT / EXPORT** — Import/Export Excel & CSV, Import/Export DXF, Export KML, Export KMZ
7. **SETTINGS** — Units, Coordinate Format (`P,E,N,Z,D`), UTM Zone, Layers, Text Height, Load All Tools, About SurveyPro

## Quick Install (AutoCAD 2025)

1. Download `SurveyPro_CAD_2025.zip` from the latest GitHub Release (or generate it in the web app).
2. Extract to `C:\SurveyPro_CAD_2025`.
3. Add `C:\SurveyPro_CAD_2025` and `C:\SurveyPro_CAD_2025\SurveyPro_Tools` to **OPTIONS → Files → Support File Search Path** and **Trusted Locations**.
4. Run `CUILOAD`, load `SurveyPro.cuix`, then open `CUI` once and click **Apply / OK** so AutoCAD 2025 caches its native binary resource index.
5. Run `APPLOAD` and add `SurveyPro_Startup.lsp` to your Startup Suite, then run `SP_MAIN`.

Or run `Menus/Install_SurveyPro.ps1` followed by `SCRIPT → Menus/Install_SurveyPro.scr`.

## Local Development & Building Release Assets

```bash
npm install
npm run dev                  # Start local studio on http://localhost:3000
npm run lint                 # Type-check with tsc --noEmit
npm run build                # Build web studio to dist/
npm run release:assets       # Regenerate SurveyPro_CAD_2025/ and release/*.zip
```

## Publishing a GitHub Release

This repository includes `.github/workflows/release.yml`. Pushing a version tag (or running the workflow manually from the **Actions** tab) automatically builds the web app, regenerates `SurveyPro_CAD_2025.zip`, `SurveyPro.cuix`, `Installation_Guide.pdf`, and `Command_Reference.pdf`, and attaches them to a GitHub Release:

```bash
git tag v1.0.0
git push origin v1.0.0
```
