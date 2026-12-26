==============================================================================
SURVEYPRO CAD 2025 — PROFESSIONAL AUTOCAD 2025 CUIX WORKSPACE PACKAGE
==============================================================================

Compatibility   : AutoCAD 2025 (Windows 10/11, 64-bit)
Workspace Name  : SURVEYPRO 2025
Coordinate Fmt  : P,E,N,Z,D
Coord System    : UTM Zone 45N (WGS84)
Units           : Meters (Precision: 3 decimals)
Layer Prefix    : SP_
Total Commands  : 60 Ribbon Buttons across 7 Tabs
Shortcut Mode   : Safe Prefix (Zero Native Conflicts)

------------------------------------------------------------------------------
PACKAGE STRUCTURE
------------------------------------------------------------------------------
SurveyPro_CAD_2025/
├── SurveyPro.cuix                 (OPC ZIP archive with XML parts + PNG icons)
├── SurveyPro_Main.lsp             (Master controller, settings, undo/error handler)
├── SurveyPro_Startup.lsp          (Automatic startup & ribbon loader)
├── SurveyPro_Tools/
│   ├── Coordinate_Tools.lsp       (UTM <-> WGS84, bearing, azimuth, area, labels)
│   ├── Survey_Tools.lsp           (Traverse, Bowditch, Transit, HI/RL, profile, XS)
│   ├── Road_Engineering.lsp       (Chainage, offsets, L-sec, superelev, earthwork)
│   ├── CAD_Automation.lsp         (Join, pline, layers, blocks, auto-num, dup QC)
│   └── Export_Import.lsp          (CSV, Excel-CSV, DXF, Google Earth KML & KMZ)
├── Icons/
│   ├── Coordinate/                (16x16 and 32x32 PNG icons)
│   ├── Survey/                    (16x16 and 32x32 PNG icons)
│   ├── Road/                      (16x16 and 32x32 PNG icons)
│   └── Export/                    (16x16 and 32x32 PNG icons)
├── Menus/
│   ├── SurveyPro.mnu              (Classic pull-down menu & toolbar source)
│   ├── SurveyPro_Ribbon_Source.xml(Readable Ribbon XML reference)
│   ├── SurveyPro_Shortcuts.pgp    (Command alias list & conflict notes)
│   ├── Install_SurveyPro.scr      (AutoCAD script loader)
│   ├── Install_SurveyPro.ps1      (Windows PowerShell installer)
│   └── acaddoc_loader_snippet.lsp (Optional acaddoc.lsp snippet)
├── Documentation/
│   ├── Installation_Guide.pdf     (Step-by-step AutoCAD 2025 install manual)
│   └── Command_Reference.pdf      (Full 60-command & shortcut reference manual)
└── README.txt

------------------------------------------------------------------------------
IMPORTANT NOTE ON CUIX FORMAT & AUTOCAD 2025 VALIDATION
------------------------------------------------------------------------------
AutoCAD .cuix files are Open Packaging Conventions (OPC) ZIP archives storing
XML customization parts ([Content_Types].xml, _rels/.rels, Header.cui,
MenuGroup.cui, RibbonRoot.cui, ToolbarRoot.cui, PopMenuRoot.cui,
KeyboardShortcutRoot.cui, WorkspaceRoot.cui) alongside embedded PNG icons.

SurveyPro.cuix in this package is built as a real OPC archive containing all
parts and embedded 16x16/32x32 PNG icons. On first load in AutoCAD 2025:
1. Run CUILOAD and load SurveyPro.cuix.
2. Open CUI editor, verify the SURVEYPRO tab displays all 7 ribbon tabs,
   and click Apply / OK so AutoCAD 2025 caches and writes its native binary
   resource index cleanly.
3. If your organization requires importing via Transfer, you can also import
   Menus/SurveyPro.mnu inside CUI -> Customize -> Load Partial Customization.

------------------------------------------------------------------------------
QUICK INSTALLATION (MANUAL)
------------------------------------------------------------------------------
1. Extract SurveyPro_CAD_2025 to: C:\SurveyPro_CAD_2025
2. Open AutoCAD 2025 -> OPTIONS -> Files:
   - Add C:\SurveyPro_CAD_2025 AND C:\SurveyPro_CAD_2025\SurveyPro_Tools
     to "Support File Search Path".
   - Add C:\SurveyPro_CAD_2025\... to "Trusted Locations".
3. Type APPLOAD -> Add SurveyPro_Startup.lsp to Startup Suite (Contents).
4. Type CUILOAD -> Browse to C:\SurveyPro_CAD_2025\SurveyPro.cuix -> Load.
5. Type RIBBON -> Confirm the SURVEYPRO tabs appear:
   HOME | COORDINATE | SURVEY | ROAD ENGINEERING | CAD TOOLS | IMPORT / EXPORT | SETTINGS
6. Type SP_MAIN to initialize layers, units (Meters), and settings.

------------------------------------------------------------------------------
AUTOMATED INSTALLATION (POWERSHELL + SCRIPT)
------------------------------------------------------------------------------
1. Right-click Menus/Install_SurveyPro.ps1 -> Run with PowerShell.
2. Start AutoCAD 2025 -> Type SCRIPT -> Select Menus/Install_SurveyPro.scr.
