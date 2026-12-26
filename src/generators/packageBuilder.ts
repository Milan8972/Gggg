import JSZip from 'jszip';
import { GeneratedFile, SurveyProConfig, ValidationResult } from '../types/surveypro';
import { checkAliasConflict, getEffectiveAlias, SURVEY_BUTTONS } from '../data/catalog';
import { buildAllIcons } from './iconEngine';
import { checkLispParenBalance, generateAllLispModules } from './lispModules';
import {
  buildCuixBinary,
  buildCuixXmlParts,
  generateAcaddocSnippet,
  generateClassicMnu,
  generateConsolidatedRibbonXml,
  generateInstallPs1,
  generateInstallScr,
  generatePgpShortcuts,
  generateReadmeTxt,
} from './cuixEngine';
import { generateCommandReferencePdf, generateInstallationGuidePdf } from './pdfGenerator';

const textEnc = new TextEncoder();

function byteLen(content: string | Uint8Array): number {
  return typeof content === 'string' ? textEnc.encode(content).byteLength : content.byteLength;
}

export interface BuiltPackage {
  files: GeneratedFile[];
  validations: ValidationResult[];
  totalBytes: number;
  cuixBytes: Uint8Array;
  installPdfBytes: Uint8Array;
  commandPdfBytes: Uint8Array;
}

export async function buildSurveyProPackage(config: SurveyProConfig): Promise<BuiltPackage> {
  const icons = buildAllIcons();
  const lispMap = generateAllLispModules(config);
  const cuixBytes = await buildCuixBinary(config, icons);
  const installPdfBytes = generateInstallationGuidePdf(config);
  const commandPdfBytes = generateCommandReferencePdf(config);

  const files: GeneratedFile[] = [
    {
      path: 'SurveyPro.cuix',
      content: cuixBytes,
      kind: 'cuix',
      sizeBytes: byteLen(cuixBytes),
      description: 'AutoCAD 2025 OPC ZIP customization archive with XML parts & embedded PNG icons.',
    },
    ...Object.entries(lispMap).map(([path, content]) => ({
      path,
      content,
      kind: 'lsp' as const,
      sizeBytes: byteLen(content),
      description:
        path === 'SurveyPro_Main.lsp'
          ? 'Master controller, global settings, error/undo wrapper, and command aliases.'
          : path === 'SurveyPro_Startup.lsp'
          ? 'Startup loader to CUILOAD SurveyPro.cuix and initialize modules.'
          : `AutoLISP engineering module (${path.split('/').pop()}).`,
    })),
    {
      path: 'Menus/SurveyPro.mnu',
      content: generateClassicMnu(config),
      kind: 'mnu',
      sizeBytes: byteLen(generateClassicMnu(config)),
      description: 'Classic AutoCAD pull-down menu & toolbar definition source.',
    },
    {
      path: 'Menus/SurveyPro_Ribbon_Source.xml',
      content: generateConsolidatedRibbonXml(config),
      kind: 'xml',
      sizeBytes: byteLen(generateConsolidatedRibbonXml(config)),
      description: 'Human-readable consolidated Ribbon XML reference.',
    },
    {
      path: 'Menus/SurveyPro_Shortcuts.pgp',
      content: generatePgpShortcuts(config),
      kind: 'pgp',
      sizeBytes: byteLen(generatePgpShortcuts(config)),
      description: 'AutoCAD command alias reference with conflict diagnostics.',
    },
    {
      path: 'Menus/Install_SurveyPro.scr',
      content: generateInstallScr(config),
      kind: 'scr',
      sizeBytes: byteLen(generateInstallScr(config)),
      description: 'AutoCAD SCRIPT automation for CUILOAD and LISP init.',
    },
    {
      path: 'Menus/Install_SurveyPro.ps1',
      content: generateInstallPs1(config),
      kind: 'ps1',
      sizeBytes: byteLen(generateInstallPs1(config)),
      description: 'Windows PowerShell automated installer for AutoCAD 2025.',
    },
    {
      path: 'Menus/acaddoc_loader_snippet.lsp',
      content: generateAcaddocSnippet(config),
      kind: 'lsp',
      sizeBytes: byteLen(generateAcaddocSnippet(config)),
      description: 'Optional acaddoc.lsp auto-loader snippet.',
    },
    {
      path: 'Documentation/Installation_Guide.pdf',
      content: installPdfBytes,
      kind: 'pdf',
      sizeBytes: byteLen(installPdfBytes),
      description: 'Multi-page AutoCAD 2025 manual & automated installation guide.',
    },
    {
      path: 'Documentation/Command_Reference.pdf',
      content: commandPdfBytes,
      kind: 'pdf',
      sizeBytes: byteLen(commandPdfBytes),
      description: `Landscape command reference manual covering all ${SURVEY_BUTTONS.length} ribbon tools.`,
    },
    {
      path: 'README.txt',
      content: generateReadmeTxt(config),
      kind: 'txt',
      sizeBytes: byteLen(generateReadmeTxt(config)),
      description: 'Package structure, CUIX transparency notes, and quick-start steps.',
    },
  ];

  // Add all 16x16 and 32x32 PNG icon files inside Icons/<Category>/
  for (const icon of icons) {
    files.push({
      path: `Icons/${icon.category}/${icon.iconKey}_16.png`,
      content: icon.bytes16,
      kind: 'png',
      sizeBytes: icon.bytes16.byteLength,
      description: `16×16 toolbar/small ribbon icon (${icon.category})`,
    });
    files.push({
      path: `Icons/${icon.category}/${icon.iconKey}_32.png`,
      content: icon.bytes32,
      kind: 'png',
      sizeBytes: icon.bytes32.byteLength,
      description: `32×32 large ribbon icon (${icon.category})`,
    });
  }

  // Run real integrity checks
  const allLispCombined = Object.values(lispMap).join('\n');
  const unbalancedFiles = Object.entries(lispMap).filter(([, src]) => !checkLispParenBalance(src).balanced);
  const missingCommands = SURVEY_BUTTONS.filter(
    (b) => !new RegExp(`\\(defun\\s+c:${b.command}\\b`, 'i').test(allLispCombined),
  );
  const cuixParts = buildCuixXmlParts(config);
  const cuixZipCheck = await JSZip.loadAsync(cuixBytes);
  const cuixHasCore = Object.keys(cuixParts).every((k) => Boolean(cuixZipCheck.file(k)));
  const conflictCount = SURVEY_BUTTONS.filter(
    (b) => checkAliasConflict(getEffectiveAlias(b, config)).severity === 'conflict',
  ).length;
  const pdfMagicOk =
    installPdfBytes[0] === 0x25 &&
    installPdfBytes[1] === 0x50 &&
    commandPdfBytes[0] === 0x25 &&
    commandPdfBytes[1] === 0x50;

  const validations: ValidationResult[] = [
    {
      id: 'cuix_opc',
      label: 'CUIX OPC Archive Integrity',
      passed: cuixHasCore && cuixBytes.byteLength > 4000,
      detail: cuixHasCore
        ? `${Object.keys(cuixParts).length} XML parts + ${icons.length * 2} embedded PNGs (${(cuixBytes.byteLength / 1024).toFixed(1)} KB)`
        : 'Missing required OPC parts inside SurveyPro.cuix.',
    },
    {
      id: 'lisp_parens',
      label: 'AutoLISP Parenthesis Balance',
      passed: unbalancedFiles.length === 0,
      detail:
        unbalancedFiles.length === 0
          ? `All ${Object.keys(lispMap).length} .lsp files balanced outside comments/strings.`
          : `Unbalanced: ${unbalancedFiles.map(([k]) => k).join(', ')}`,
    },
    {
      id: 'macro_coverage',
      label: 'Ribbon Macro → AutoLISP Coverage',
      passed: missingCommands.length === 0,
      detail:
        missingCommands.length === 0
          ? `${SURVEY_BUTTONS.length}/${SURVEY_BUTTONS.length} buttons bound to defined (defun c:...) commands.`
          : `Missing: ${missingCommands.map((m) => m.command).join(', ')}`,
    },
    {
      id: 'icon_pairs',
      label: 'Icon Library Completeness (16×16 & 32×32)',
      passed: icons.every((ic) => ic.bytes16.byteLength > 100 && ic.bytes32.byteLength > 150),
      detail: `${icons.length} button icons × 2 sizes = ${icons.length * 2} real binary PNG files.`,
    },
    {
      id: 'pdf_docs',
      label: 'PDF Manuals Binary Header',
      passed: pdfMagicOk,
      detail: pdfMagicOk
        ? `Installation_Guide.pdf (${(installPdfBytes.byteLength / 1024).toFixed(1)} KB) & Command_Reference.pdf (${(commandPdfBytes.byteLength / 1024).toFixed(1)} KB) valid.`
        : 'PDF generation failed header check.',
    },
    {
      id: 'shortcut_conflicts',
      label: 'AutoCAD 2025 Native Alias Safety',
      passed: conflictCount === 0,
      detail:
        conflictCount === 0
          ? 'Zero conflicts with default acad.pgp command aliases.'
          : `${conflictCount} active shortcut(s) overlap native AutoCAD aliases — switch to Safe Prefix Mode to clear.`,
    },
  ];

  const totalBytes = files.reduce((s, f) => s + f.sizeBytes, 0);

  return { files, validations, totalBytes, cuixBytes, installPdfBytes, commandPdfBytes };
}

export async function downloadBlobFile(name: string, data: string | Uint8Array, mime: string) {
  const blob =
    typeof data === 'string'
      ? new Blob([data], { type: mime })
      : new Blob([new Uint8Array(data)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function downloadFullPackageZip(pkg: BuiltPackage) {
  const zip = new JSZip();
  const root = zip.folder('SurveyPro_CAD_2025');
  if (!root) return;

  for (const file of pkg.files) {
    root.file(file.path, file.content);
  }

  const zipBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  await downloadBlobFile('SurveyPro_CAD_2025.zip', zipBytes, 'application/zip');
}
