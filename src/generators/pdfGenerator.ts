import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SurveyProConfig } from '../types/surveypro';
import { checkAliasConflict, getEffectiveAlias, RIBBON_TABS, SURVEY_BUTTONS } from '../data/catalog';

function drawPdfHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(24, 27, 32);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');
  doc.setFillColor(47, 124, 246);
  doc.rect(0, 30, doc.internal.pageSize.getWidth(), 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title, 14, 15);

  doc.setTextColor(180, 192, 208);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(subtitle, 14, 23);
}

export function generateInstallationGuidePdf(config: SurveyProConfig): Uint8Array {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    'SurveyPro CAD 2025 — Installation Guide',
    `Workspace: ${config.workspaceName}  |  AutoCAD 2025 (Windows 10/11 64-bit)  |  UTM ${config.utmZone}${config.hemisphere} (${config.datum})`,
  );

  doc.setTextColor(28, 33, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. System Requirements & Package Overview', 14, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    [
      'Software Target : Autodesk AutoCAD 2025 (Full version; AutoCAD LT 2025 supports AutoLISP with limits).',
      'Operating System: Windows 10 or Windows 11, 64-bit.',
      `Coordinate Format: ${config.coordFormat}   |   Units: ${config.units}   |   Precision: ${config.decimalPlaces} decimals`,
      `Install Directory: ${config.installPath}`,
    ],
    14,
    50,
    { lineHeightFactor: 1.55 },
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Step-by-Step Manual Installation', 14, 80);

  autoTable(doc, {
    startY: 85,
    head: [['Step', 'Action in AutoCAD 2025', 'Details / Command']],
    body: [
      ['1', 'Extract Package', `Extract SurveyPro_CAD_2025.zip to ${config.installPath}.`],
      ['2', 'Support File Path', 'OPTIONS > Files > Support File Search Path > Add install folder & SurveyPro_Tools subfolder.'],
      ['3', 'Trusted Locations', `OPTIONS > Files > Trusted Locations > Add ${config.installPath}\\... to suppress security prompts.`],
      ['4', 'Load CUIX Ribbon', `Run CUILOAD > Browse to ${config.installPath}\\SurveyPro.cuix > click Load.`],
      ['5', 'Validate in CUI Editor', 'Run CUI > inspect SURVEYPRO tabs > click Apply/OK so AutoCAD writes its native cache.'],
      ['6', 'Load AutoLISP Core', 'Run APPLOAD > add SurveyPro_Startup.lsp to Startup Suite (Contents).'],
      ['7', 'Display Ribbon & Init', 'Run RIBBON then SP_MAIN to verify layers, metric units, and all 5 tool modules.'],
    ],
    headStyles: { fillColor: [31, 36, 43], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [35, 40, 48] },
    columnStyles: { 0: { cellWidth: 14, halign: 'center' }, 1: { cellWidth: 46, fontStyle: 'bold' } },
  });

  const yAfterManual = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 155;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('3. Automated Installation (PowerShell + AutoCAD Script)', 14, yAfterManual + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    [
      '1. Open Windows PowerShell and execute Menus/Install_SurveyPro.ps1.',
      '   The script copies all files to your install directory and registers acaddoc.lsp auto-load.',
      '2. Launch AutoCAD 2025, type SCRIPT, and select Menus/Install_SurveyPro.scr.',
      '3. Run SP_ABOUT to verify loaded modules, coordinate format, and active UTM zone.',
    ],
    14,
    yAfterManual + 20,
    { lineHeightFactor: 1.55 },
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('4. Post-Install Verification Checklist', 14, yAfterManual + 52);

  autoTable(doc, {
    startY: yAfterManual + 57,
    head: [['Check', 'Expected Result']],
    body: [
      ['Ribbon Tabs', `All ${RIBBON_TABS.length} tabs visible: ${RIBBON_TABS.map((t) => t.title).join(', ')}.`],
      ['Icons (16x16 / 32x32)', 'Embedded PNG icons render cleanly on both large and small ribbon buttons.'],
      ['AutoLISP Loader', 'Command line prints: [SurveyPro CAD 2025] Loaded 5/5 modules.'],
      ['Sample Command Test', 'Run SP_DIST (pick 2 points) and confirm 2D, 3D, Grade %, and Bearing DMS print.'],
      ['Native Commands', 'Verify standard AutoCAD aliases (PEDIT, BEDIT, CHANGE, SPELL, HIDE) remain intact.'],
      ['Workspace Save', 'Run WSSAVE to lock the SurveyPro ribbon layout into your profile.'],
    ],
    headStyles: { fillColor: [47, 124, 246], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [35, 40, 48] },
  });

  doc.setFontSize(8);
  doc.setTextColor(120, 128, 140);
  doc.text('SurveyPro CAD 2025 Documentation  •  Generated from active workspace configuration', 14, 287);

  return new Uint8Array(doc.output('arraybuffer'));
}

export function generateCommandReferencePdf(config: SurveyProConfig): Uint8Array {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawPdfHeader(
    doc,
    'SurveyPro CAD 2025 — Command Reference Manual',
    `${SURVEY_BUTTONS.length} Ribbon Commands  |  Shortcut Mode: ${config.shortcutMode === 'safe' ? 'Safe Prefix (Zero Conflicts)' : 'Requested Short Aliases'}  |  UTM ${config.utmZone}${config.hemisphere}`,
  );

  const rows = SURVEY_BUTTONS.map((btn) => {
    const alias = getEffectiveAlias(btn, config);
    const conflict = checkAliasConflict(alias);
    return [
      btn.tab.replace(/_/g, ' '),
      btn.panel,
      btn.label,
      btn.command,
      conflict.severity === 'safe' ? alias : `${alias} (! ${conflict.nativeCommand})`,
      btn.moduleFile.replace('SurveyPro_Tools/', ''),
      btn.tooltip,
    ];
  });

  autoTable(doc, {
    startY: 38,
    head: [['Ribbon Tab', 'Panel', 'Button Label', 'LISP Command', 'Shortcut', 'Module', 'Description']],
    body: rows,
    headStyles: { fillColor: [31, 36, 43], textColor: [255, 255, 255], fontSize: 8 },
    bodyStyles: { fontSize: 7.4, textColor: [30, 35, 42], cellPadding: 2.2 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: {
      0: { cellWidth: 26 },
      1: { cellWidth: 24 },
      2: { cellWidth: 32, fontStyle: 'bold' },
      3: { cellWidth: 30, font: 'courier' },
      4: { cellWidth: 22, font: 'courier' },
      5: { cellWidth: 34 },
      6: { cellWidth: 'auto' },
    },
    didDrawPage: () => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(120, 128, 140);
      doc.text(
        `SurveyPro CAD 2025 Command Reference  •  Page ${pageCount}`,
        14,
        doc.internal.pageSize.getHeight() - 8,
      );
    },
  });

  return new Uint8Array(doc.output('arraybuffer'));
}
