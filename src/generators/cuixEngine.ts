import JSZip from 'jszip';
import { SurveyProConfig } from '../types/surveypro';
import {
  BUTTON_BY_ID,
  checkAliasConflict,
  getEffectiveAlias,
  RIBBON_TABS,
  SURVEY_BUTTONS,
} from '../data/catalog';
import { RenderedIconSet } from './iconEngine';

function xmlEsc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface CuixPartsMap {
  '[Content_Types].xml': string;
  '_rels/.rels': string;
  'Header.cui': string;
  'MenuGroup.cui': string;
  'RibbonRoot.cui': string;
  'ToolbarRoot.cui': string;
  'PopMenuRoot.cui': string;
  'KeyboardShortcutRoot.cui': string;
  'WorkspaceRoot.cui': string;
}

export function buildCuixXmlParts(config: SurveyProConfig): CuixPartsMap {
  const contentTypes = `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="cui" ContentType="text/xml" />
  <Default Extension="xml" ContentType="text/xml" />
  <Default Extension="png" ContentType="image/png" />
</Types>`;

  const rels = `<?xml version="1.0" encoding="utf-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdHeader" Type="http://schemas.autodesk.com/autocad/cuix/2010/header" Target="/Header.cui" />
  <Relationship Id="rIdMenuGroup" Type="http://schemas.autodesk.com/autocad/cuix/2010/menugroup" Target="/MenuGroup.cui" />
  <Relationship Id="rIdRibbon" Type="http://schemas.autodesk.com/autocad/cuix/2010/ribbon" Target="/RibbonRoot.cui" />
  <Relationship Id="rIdToolbar" Type="http://schemas.autodesk.com/autocad/cuix/2010/toolbar" Target="/ToolbarRoot.cui" />
  <Relationship Id="rIdPopMenu" Type="http://schemas.autodesk.com/autocad/cuix/2010/popmenu" Target="/PopMenuRoot.cui" />
  <Relationship Id="rIdShortcut" Type="http://schemas.autodesk.com/autocad/cuix/2010/keyboardshortcut" Target="/KeyboardShortcutRoot.cui" />
  <Relationship Id="rIdWorkspace" Type="http://schemas.autodesk.com/autocad/cuix/2010/workspace" Target="/WorkspaceRoot.cui" />
</Relationships>`;

  const headerCui = `<?xml version="1.0" encoding="utf-8"?>
<Header>
  <CommonConfiguration>
    <MajorVersion>25</MajorVersion>
    <MinorVersion>0</MinorVersion>
    <UserVersion>1</UserVersion>
    <CustomizationGroupName>SURVEYPRO</CustomizationGroupName>
    <Description>${xmlEsc(config.workspaceName)} — Civil Survey &amp; Road Engineering CUIX</Description>
  </CommonConfiguration>
</Header>`;

  const macroXml = SURVEY_BUTTONS.map(
    (b) => `      <MenuMacro UID="MM_${xmlEsc(b.id)}">
        <Macro type="Any">
          <Revision MajorVersion="25" MinorVersion="0" UserVersion="1" />
          <Name>${xmlEsc(b.label)}</Name>
          <Command>${xmlEsc(b.macro)}</Command>
          <HelpString>${xmlEsc(b.tooltip)}</HelpString>
          <SmallImage Name="${xmlEsc(b.iconKey)}_16.png" />
          <LargeImage Name="${xmlEsc(b.iconKey)}_32.png" />
          <CLICommand>${xmlEsc(b.command)}</CLICommand>
        </Macro>
      </MenuMacro>`,
  ).join('\n');

  const menuGroupCui = `<?xml version="1.0" encoding="utf-8"?>
<MenuGroup Name="SURVEYPRO" DisplayName="SURVEYPRO">
  <MacroGroup Name="SurveyProMacros">
${macroXml}
  </MacroGroup>
</MenuGroup>`;

  const panelSourcesXml = RIBBON_TABS.flatMap((tab) =>
    tab.panels.map((panel) => {
      const btnItems = panel.buttonIds
        .map((id) => BUTTON_BY_ID[id])
        .filter(Boolean)
        .map(
          (b) => `            <RibbonCommandButton UID="RBTN_${xmlEsc(b.id)}" Id="RBTN_${xmlEsc(b.id)}" MenuMacroID="MM_${xmlEsc(b.id)}" Text="${xmlEsc(b.shortLabel.replace(/\n/g, ' '))}" ButtonStyle="${b.size === 'large' ? 'LargeWithText' : 'SmallWithText'}" Orientation="${b.size === 'large' ? 'Vertical' : 'Horizontal'}" />`,
        )
        .join('\n');

      return `        <RibbonPanelSource UID="RPS_${xmlEsc(panel.id)}" Text="${xmlEsc(panel.title)}">
          <RibbonRow UID="RR_${xmlEsc(panel.id)}">
${btnItems}
          </RibbonRow>
        </RibbonPanelSource>`;
    }),
  ).join('\n');

  const tabSourcesXml = RIBBON_TABS.map((tab) => {
    const refs = tab.panels
      .map(
        (p) => `          <RibbonPanelSourceReference PanelId="RPS_${xmlEsc(p.id)}" ResizeStyle="Default" />`,
      )
      .join('\n');
    return `        <RibbonTabSource UID="RTS_${xmlEsc(tab.id)}" Text="${xmlEsc(tab.title)}" KeyTip="${xmlEsc(tab.keyTip)}">
${refs}
        </RibbonTabSource>`;
  }).join('\n');

  const ribbonRootCui = `<?xml version="1.0" encoding="utf-8"?>
<RibbonRoot>
  <RibbonPanelSourceCollection>
${panelSourcesXml}
  </RibbonPanelSourceCollection>
  <RibbonTabSourceCollection>
${tabSourcesXml}
  </RibbonTabSourceCollection>
</RibbonRoot>`;

  const toolbarButtonsXml = RIBBON_TABS[0].panels
    .flatMap((p) => p.buttonIds)
    .map((id) => BUTTON_BY_ID[id])
    .filter(Boolean)
    .map(
      (b, idx) => `        <ToolbarButton IsSeparator="false" UID="TBB_${xmlEsc(b.id)}">
          <ModifiedRev MajorVersion="25" MinorVersion="0" UserVersion="1" />
          <Name>${xmlEsc(b.label)}</Name>
          <MenuItem>
            <MacroRef MenuMacroID="MM_${xmlEsc(b.id)}" />
          </MenuItem>
        </ToolbarButton>${idx === 0 ? '\n        <ToolbarButton IsSeparator="true" />' : ''}`,
    )
    .join('\n');

  const toolbarRootCui = `<?xml version="1.0" encoding="utf-8"?>
<ToolbarRoot>
  <Toolbar ToolbarOrient="floating" ToolbarVisible="show" xval="120" yval="180" rows="1" UID="TB_SURVEYPRO_MAIN">
    <Alias>SP_TOOLBAR_MAIN</Alias>
    <Name>SurveyPro Quick Tools</Name>
${toolbarButtonsXml}
  </Toolbar>
</ToolbarRoot>`;

  const popMenusXml = RIBBON_TABS.map((tab) => {
    const items = tab.panels
      .flatMap((p) => p.buttonIds)
      .map((id) => BUTTON_BY_ID[id])
      .filter(Boolean)
      .map(
        (b) => `        <PopMenuItem IsSeparator="false" UID="PMI_${xmlEsc(b.id)}">
          <NameRef>${xmlEsc(b.label)}</NameRef>
          <MenuItem>
            <MacroRef MenuMacroID="MM_${xmlEsc(b.id)}" />
          </MenuItem>
        </PopMenuItem>`,
      )
      .join('\n');
    return `  <PopMenu UID="PM_${xmlEsc(tab.id)}">
    <Alias>POP_SP_${xmlEsc(tab.id)}</Alias>
    <Name>SurveyPro — ${xmlEsc(tab.title)}</Name>
${items}
  </PopMenu>`;
  }).join('\n');

  const popMenuRootCui = `<?xml version="1.0" encoding="utf-8"?>
<PopMenuRoot>
${popMenusXml}
</PopMenuRoot>`;

  const shortcutsXml = SURVEY_BUTTONS.filter((b) => Boolean(b.shortcut || b.safeShortcut))
    .slice(0, 12)
    .map(
      (b, i) => `  <Accelerator UID="ACC_${xmlEsc(b.id)}">
    <MenuItem>
      <MacroRef MenuMacroID="MM_${xmlEsc(b.id)}" />
    </MenuItem>
    <AcceleratorKey Key="CTRL+ALT+${String.fromCharCode(65 + (i % 12))}" />
    <Name>${xmlEsc(b.label)}</Name>
  </Accelerator>`,
    )
    .join('\n');

  const keyboardShortcutRootCui = `<?xml version="1.0" encoding="utf-8"?>
<KeyboardShortcutRoot>
${shortcutsXml}
</KeyboardShortcutRoot>`;

  const wsTabRefs = RIBBON_TABS.map(
    (tab) => `        <WSRibbonTabSourceReference MenuGroup="SURVEYPRO" TabId="RTS_${xmlEsc(tab.id)}" Show="true" />`,
  ).join('\n');

  const workspaceRootCui = `<?xml version="1.0" encoding="utf-8"?>
<WorkspaceRoot>
  <WorkspaceConfigRoot>
    <Workspace UID="WS_SURVEYPRO_2025" Name="${xmlEsc(config.workspaceName)}" DefaultWorkspace="false">
      <WSRibbonRoot Display="Show">
${wsTabRefs}
      </WSRibbonRoot>
      <WSToolbars>
        <WSToolbar MenuGroup="SURVEYPRO" UID="TB_SURVEYPRO_MAIN" Show="true" />
      </WSToolbars>
    </Workspace>
  </WorkspaceConfigRoot>
</WorkspaceRoot>`;

  return {
    '[Content_Types].xml': contentTypes,
    '_rels/.rels': rels,
    'Header.cui': headerCui,
    'MenuGroup.cui': menuGroupCui,
    'RibbonRoot.cui': ribbonRootCui,
    'ToolbarRoot.cui': toolbarRootCui,
    'PopMenuRoot.cui': popMenuRootCui,
    'KeyboardShortcutRoot.cui': keyboardShortcutRootCui,
    'WorkspaceRoot.cui': workspaceRootCui,
  };
}

/**
 * Generates a real Open Packaging Conventions (OPC) ZIP archive named SurveyPro.cuix
 * containing XML customization parts and embedded 16x16 + 32x32 PNG icons.
 */
export async function buildCuixBinary(
  config: SurveyProConfig,
  icons: RenderedIconSet[],
): Promise<Uint8Array> {
  const zip = new JSZip();
  const parts = buildCuixXmlParts(config);

  for (const [name, xml] of Object.entries(parts)) {
    zip.file(name, xml);
  }

  for (const icon of icons) {
    zip.file(`${icon.iconKey}_16.png`, icon.bytes16);
    zip.file(`${icon.iconKey}_32.png`, icon.bytes32);
  }

  return await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export function generateClassicMnu(config: SurveyProConfig): string {
  const lines: string[] = [
    '// SurveyPro CAD 2025 — Classic Menu & Toolbar Source (SurveyPro.mnu)',
    `// Workspace: ${config.workspaceName} | Units: Meters | Format: ${config.coordFormat}`,
    '// Load inside AutoCAD via MENU / CUILOAD if rebuilding or transferring manually.',
    '',
    '***MENUGROUP=SURVEYPRO',
    '',
    '***POP12',
    '  [SurveyPro]',
  ];

  for (const tab of RIBBON_TABS) {
    lines.push(`  [->${tab.title}]`);
    const btns = tab.panels.flatMap((p) => p.buttonIds).map((id) => BUTTON_BY_ID[id]).filter(Boolean);
    btns.forEach((b, idx) => {
      const prefix = idx === btns.length - 1 ? '<-' : '';
      lines.push(`    [${prefix}${b.label}]${b.macro}`);
    });
  }

  lines.push('', '***TOOLBARS', '**TB_SURVEYPRO_MAIN', '  [Toolbar("SurveyPro Quick Tools", _Floating, _Show, 120, 180, 1)]');
  for (const id of RIBBON_TABS[0].panels.flatMap((p) => p.buttonIds)) {
    const b = BUTTON_BY_ID[id];
    if (!b) continue;
    lines.push(`  [Button("${b.label}", "${b.iconKey}_16.png", "${b.iconKey}_32.png")]${b.macro}`);
  }
  return lines.join('\n') + '\n';
}

export function generatePgpShortcuts(config: SurveyProConfig): string {
  const lines: string[] = [
    ';; SurveyPro CAD 2025 — AutoCAD Command Alias Reference (SurveyPro_Shortcuts.pgp)',
    `;; Mode: ${config.shortcutMode === 'safe' ? 'Safe Prefix (Zero Native Conflicts)' : 'Requested Short Aliases'}`,
    ';; Note: Append safe aliases to User Defined Command Aliases section of acad.pgp',
    ';;       or rely on the (defun c:ALIAS ...) bindings inside SurveyPro_Main.lsp.',
    '',
  ];

  for (const btn of SURVEY_BUTTONS) {
    const alias = getEffectiveAlias(btn, config);
    const conflict = checkAliasConflict(alias);
    const flag =
      conflict.severity === 'safe'
        ? 'OK'
        : `CONFLICT with native ${conflict.nativeCommand}`;
    lines.push(`${alias.padEnd(10)}, *${btn.command.padEnd(18)} ; ${btn.label} [${flag}]`);
  }
  return lines.join('\n') + '\n';
}

export function generateConsolidatedRibbonXml(config: SurveyProConfig): string {
  const parts = buildCuixXmlParts(config);
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Consolidated human-readable SurveyPro CAD 2025 Ribbon & Workspace source XML -->
<!-- Note: This reference XML is NOT the compiled CUIX file; use SurveyPro.cuix in the package root. -->
<SurveyProCustomizationPackage version="25.0" workspace="${xmlEsc(config.workspaceName)}">
${parts['MenuGroup.cui'].replace(/^<\?xml[^>]*\?>\s*/, '')}
${parts['RibbonRoot.cui'].replace(/^<\?xml[^>]*\?>\s*/, '')}
${parts['WorkspaceRoot.cui'].replace(/^<\?xml[^>]*\?>\s*/, '')}
</SurveyProCustomizationPackage>
`;
}

export function generateInstallScr(config: SurveyProConfig): string {
  const p = config.installPath.replace(/\\/g, '/');
  return `; SurveyPro CAD 2025 Automated AutoCAD Script (Install_SurveyPro.scr)
; Run inside AutoCAD 2025 via SCRIPT command after copying files to ${config.installPath}
FILEDIA 0
(if (not (menugroup "SURVEYPRO")) (command "_.CUILOAD" "${p}/SurveyPro.cuix"))
(load "${p}/SurveyPro_Main.lsp")
(c:SP_MAIN)
_.RIBBON
FILEDIA 1
`;
}

export function generateInstallPs1(config: SurveyProConfig): string {
  return `# SurveyPro CAD 2025 — Automated Windows PowerShell Installer
# Target: AutoCAD 2025 (Windows 10/11, 64-bit)
param(
  [string]$InstallDir = "${config.installPath}"
)

$ErrorActionPreference = "Stop"
$SourceDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

Write-Host "Installing SurveyPro CAD 2025 to $InstallDir ..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
Copy-Item -Path "$SourceDir\\*" -Destination $InstallDir -Recurse -Force

# Locate AutoCAD 2025 User Support folder
$AcadRoot = Join-Path $env:APPDATA "Autodesk\\AutoCAD 2025"
if (Test-Path $AcadRoot) {
  $SupportDirs = Get-ChildItem -Path $AcadRoot -Directory -Recurse | Where-Object { $_.Name -eq "Support" }
  foreach ($sdir in $SupportDirs) {
    $acaddoc = Join-Path $sdir.FullName "acaddoc.lsp"
    $loaderLine = "(load \`"$($InstallDir -replace '\\\\', '/')/SurveyPro_Startup.lsp\`")"
    if (-not (Test-Path $acaddoc) -or -not (Select-String -Path $acaddoc -SimpleMatch "SurveyPro_Startup.lsp" -Quiet)) {
      Add-Content -Path $acaddoc -Value "\`n;; SurveyPro CAD 2025 Auto-Loader\`n$loaderLine\`n"
      Write-Host "Registered auto-loader in $acaddoc" -ForegroundColor Green
    }
  }
} else {
  Write-Warning "AutoCAD 2025 AppData folder not detected. Add $InstallDir to Support & Trusted Paths manually inside OPTIONS."
}

Write-Host "Done! Open AutoCAD 2025 and add '$InstallDir' to OPTIONS > Files > Support File Search Path and Trusted Locations." -ForegroundColor Green
`;
}

export function generateAcaddocSnippet(config: SurveyProConfig): string {
  const escaped = config.installPath.replace(/\\/g, '/');
  return `;; SurveyPro CAD 2025 — acaddoc.lsp Auto-Load Snippet
;; Append to your AutoCAD 2025 Support\\acaddoc.lsp file
(if (findfile "${escaped}/SurveyPro_Startup.lsp")
  (load "${escaped}/SurveyPro_Startup.lsp")
)
`;
}

export function generateReadmeTxt(config: SurveyProConfig): string {
  return `==============================================================================
SURVEYPRO CAD 2025 — PROFESSIONAL AUTOCAD 2025 CUIX WORKSPACE PACKAGE
==============================================================================

Compatibility   : AutoCAD 2025 (Windows 10/11, 64-bit)
Workspace Name  : ${config.workspaceName}
Coordinate Fmt  : ${config.coordFormat}
Coord System    : UTM Zone ${config.utmZone}${config.hemisphere} (${config.datum})
Units           : ${config.units} (Precision: ${config.decimalPlaces} decimals)
Layer Prefix    : ${config.layerPrefix}
Total Commands  : ${SURVEY_BUTTONS.length} Ribbon Buttons across 7 Tabs
Shortcut Mode   : ${config.shortcutMode === 'safe' ? 'Safe Prefix (Zero Native Conflicts)' : 'Requested Short Aliases'}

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
│   └── Command_Reference.pdf      (Full ${SURVEY_BUTTONS.length}-command & shortcut reference manual)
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
1. Extract SurveyPro_CAD_2025 to: ${config.installPath}
2. Open AutoCAD 2025 -> OPTIONS -> Files:
   - Add ${config.installPath} AND ${config.installPath}\\SurveyPro_Tools
     to "Support File Search Path".
   - Add ${config.installPath}\\... to "Trusted Locations".
3. Type APPLOAD -> Add SurveyPro_Startup.lsp to Startup Suite (Contents).
4. Type CUILOAD -> Browse to ${config.installPath}\\SurveyPro.cuix -> Load.
5. Type RIBBON -> Confirm the SURVEYPRO tabs appear:
   HOME | COORDINATE | SURVEY | ROAD ENGINEERING | CAD TOOLS | IMPORT / EXPORT | SETTINGS
6. Type SP_MAIN to initialize layers, units (Meters), and settings.

------------------------------------------------------------------------------
AUTOMATED INSTALLATION (POWERSHELL + SCRIPT)
------------------------------------------------------------------------------
1. Right-click Menus/Install_SurveyPro.ps1 -> Run with PowerShell.
2. Start AutoCAD 2025 -> Type SCRIPT -> Select Menus/Install_SurveyPro.scr.
`;
}
