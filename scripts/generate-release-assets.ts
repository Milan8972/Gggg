import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import JSZip from 'jszip';
import { DEFAULT_CONFIG, SURVEY_BUTTONS } from '../src/data/catalog';
import { generateAllLispModules, checkLispParenBalance } from '../src/generators/lispModules';
import {
  buildCuixXmlParts,
  generateAcaddocSnippet,
  generateClassicMnu,
  generateConsolidatedRibbonXml,
  generateInstallPs1,
  generateInstallScr,
  generatePgpShortcuts,
  generateReadmeTxt,
} from '../src/generators/cuixEngine';
import {
  generateCommandReferencePdf,
  generateInstallationGuidePdf,
} from '../src/generators/pdfGenerator';

// Minimal CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : '2F7CF6', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Generates a valid RGBA binary PNG icon (16x16 or 32x32) in pure Node.js
 * with dark CAD tile framing, accent corner marker, and crisp drafting crosshair motif.
 */
function generateNodePngIcon(size: number, accentHex: string): Buffer {
  const [ar, ag, ab] = hexToRgb(accentHex);
  const raw = Buffer.alloc(size * (1 + size * 4));
  const mid = size / 2;
  const pad = Math.max(1, Math.round(size / 16));
  const stroke = size <= 16 ? 1 : 1.5;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const i = rowStart + 1 + x * 4;
      const inBox = x >= pad && x < size - pad && y >= pad && y < size - pad;
      if (!inBox) {
        raw[i] = 0;
        raw[i + 1] = 0;
        raw[i + 2] = 0;
        raw[i + 3] = 0;
        continue;
      }

      const isBorder = x === pad || x === size - pad - 1 || y === pad || y === size - pad - 1;
      const isCornerAccent = x >= size - pad - Math.max(2, size / 8) && y <= pad + Math.max(1, size / 10);
      const dx = x + 0.5 - mid;
      const dy = y + 0.5 - mid;
      const dist = Math.hypot(dx, dy);
      const isRing = Math.abs(dist - size * 0.25) < stroke * 0.7;
      const isCross =
        (Math.abs(dx) < stroke * 0.55 && Math.abs(dy) < size * 0.34) ||
        (Math.abs(dy) < stroke * 0.55 && Math.abs(dx) < size * 0.34);
      const isCenter = dist < Math.max(1.2, size * 0.09);

      if (isCornerAccent || isCenter) {
        raw[i] = ar;
        raw[i + 1] = ag;
        raw[i + 2] = ab;
        raw[i + 3] = 255;
      } else if (isRing) {
        raw[i] = 230;
        raw[i + 1] = 237;
        raw[i + 2] = 247;
        raw[i + 3] = 255;
      } else if (isCross) {
        raw[i] = ar;
        raw[i + 1] = ag;
        raw[i + 2] = ab;
        raw[i + 3] = 255;
      } else if (isBorder) {
        raw[i] = 59;
        raw[i + 1] = 70;
        raw[i + 2] = 87;
        raw[i + 3] = 255;
      } else {
        raw[i] = 30;
        raw[i + 1] = 36;
        raw[i + 2] = 45;
        raw[i + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function writeFileEnsure(filePath: string, data: string | Uint8Array) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, data);
}

async function main() {
  const rootDir = path.resolve(import.meta.dirname, '..');
  const outDir = path.join(rootDir, 'SurveyPro_CAD_2025');
  const releaseDir = path.join(rootDir, 'release');

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(releaseDir, { recursive: true });

  const config = DEFAULT_CONFIG;
  const lispModules = generateAllLispModules(config);
  const cuixParts = buildCuixXmlParts(config);
  const installPdf = generateInstallationGuidePdf(config);
  const commandPdf = generateCommandReferencePdf(config);

  // Verify LISP parenthesis balance before emitting release
  for (const [name, src] of Object.entries(lispModules)) {
    const res = checkLispParenBalance(src);
    if (!res.balanced) {
      throw new Error(`Unbalanced AutoLISP parentheses in ${name} (depth=${res.depth})`);
    }
  }

  // Write AutoLISP modules
  for (const [relPath, src] of Object.entries(lispModules)) {
    writeFileEnsure(path.join(outDir, relPath), src);
  }

  // Write decompiled CUIX OPC XML source parts for direct inspection on GitHub
  for (const [partName, xml] of Object.entries(cuixParts)) {
    writeFileEnsure(path.join(outDir, 'CUIX_Source', partName), xml);
  }

  // Write Menus / installers / README
  const menuFiles: Array<[string, string]> = [
    ['Menus/SurveyPro.mnu', generateClassicMnu(config)],
    ['Menus/SurveyPro_Ribbon_Source.xml', generateConsolidatedRibbonXml(config)],
    ['Menus/SurveyPro_Shortcuts.pgp', generatePgpShortcuts(config)],
    ['Menus/Install_SurveyPro.scr', generateInstallScr(config)],
    ['Menus/Install_SurveyPro.ps1', generateInstallPs1(config)],
    ['Menus/acaddoc_loader_snippet.lsp', generateAcaddocSnippet(config)],
    ['README.txt', generateReadmeTxt(config)],
  ];
  for (const [rel, content] of menuFiles) {
    writeFileEnsure(path.join(outDir, rel), content);
  }

  // Write PDF manuals
  writeFileEnsure(path.join(outDir, 'Documentation', 'Installation_Guide.pdf'), installPdf);
  writeFileEnsure(path.join(outDir, 'Documentation', 'Command_Reference.pdf'), commandPdf);

  // Generate 16x16 & 32x32 PNG icons and embed into SurveyPro.cuix
  const cuixZip = new JSZip();
  for (const [partName, xml] of Object.entries(cuixParts)) {
    cuixZip.file(partName, xml);
  }

  const pkgZip = new JSZip();
  const pkgRoot = pkgZip.folder('SurveyPro_CAD_2025')!;

  for (const btn of SURVEY_BUTTONS) {
    const png16 = generateNodePngIcon(16, btn.accentHex);
    const png32 = generateNodePngIcon(32, btn.accentHex);
    const catDir = path.join(outDir, 'Icons', btn.iconCategory);
    writeFileEnsure(path.join(catDir, `${btn.iconKey}_16.png`), png16);
    writeFileEnsure(path.join(catDir, `${btn.iconKey}_32.png`), png32);

    cuixZip.file(`${btn.iconKey}_16.png`, png16);
    cuixZip.file(`${btn.iconKey}_32.png`, png32);

    pkgRoot.file(`Icons/${btn.iconCategory}/${btn.iconKey}_16.png`, png16);
    pkgRoot.file(`Icons/${btn.iconCategory}/${btn.iconKey}_32.png`, png32);
  }

  const cuixBytes = await cuixZip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  writeFileEnsure(path.join(outDir, 'SurveyPro.cuix'), cuixBytes);
  writeFileEnsure(path.join(releaseDir, 'SurveyPro.cuix'), cuixBytes);
  writeFileEnsure(path.join(releaseDir, 'Installation_Guide.pdf'), installPdf);
  writeFileEnsure(path.join(releaseDir, 'Command_Reference.pdf'), commandPdf);

  // Assemble master release zip
  pkgRoot.file('SurveyPro.cuix', cuixBytes);
  for (const [relPath, src] of Object.entries(lispModules)) {
    pkgRoot.file(relPath, src);
  }
  for (const [partName, xml] of Object.entries(cuixParts)) {
    pkgRoot.file(`CUIX_Source/${partName}`, xml);
  }
  for (const [rel, content] of menuFiles) {
    pkgRoot.file(rel, content);
  }
  pkgRoot.file('Documentation/Installation_Guide.pdf', installPdf);
  pkgRoot.file('Documentation/Command_Reference.pdf', commandPdf);

  const zipBytes = await pkgZip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  writeFileEnsure(path.join(releaseDir, 'SurveyPro_CAD_2025.zip'), zipBytes);

  // Assemble standalone decompiled source archive (no compiled binaries)
  const decompZip = new JSZip();
  const decompRoot = decompZip.folder('SurveyPro_Decompiled')!;
  for (const [partName, xml] of Object.entries(cuixParts)) {
    decompRoot.file(`CUIX_Source/${partName}`, xml);
  }
  for (const [relPath, src] of Object.entries(lispModules)) {
    decompRoot.file(relPath, src);
  }
  for (const [rel, content] of menuFiles) {
    decompRoot.file(rel, content);
  }
  for (const btn of SURVEY_BUTTONS) {
    decompRoot.file(`Icons/${btn.iconCategory}/${btn.iconKey}_16.png`, generateNodePngIcon(16, btn.accentHex));
    decompRoot.file(`Icons/${btn.iconCategory}/${btn.iconKey}_32.png`, generateNodePngIcon(32, btn.accentHex));
  }
  const decompBytes = await decompZip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  writeFileEnsure(path.join(releaseDir, 'SurveyPro_Decompiled.zip'), decompBytes);

  // Assemble decompiled Windows EXE source archive
  const installerDir = path.join(rootDir, 'installer');
  if (fs.existsSync(installerDir)) {
    const exeSrcZip = new JSZip();
    for (const file of fs.readdirSync(installerDir)) {
      const fp = path.join(installerDir, file);
      if (fs.statSync(fp).isFile()) {
        exeSrcZip.file(file, fs.readFileSync(fp));
      }
    }
    const exeSrcBytes = await exeSrcZip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
    writeFileEnsure(path.join(releaseDir, 'SurveyPro_EXE_Source_Decompiled.zip'), exeSrcBytes);
    console.log(`  release/SurveyPro_EXE_Source_Decompiled.zip: ${(exeSrcBytes.byteLength / 1024).toFixed(1)} KB`);
  }

  console.log(
    `Generated SurveyPro_CAD_2025/ (${SURVEY_BUTTONS.length} commands, ${SURVEY_BUTTONS.length * 2} PNG icons, ${Object.keys(cuixParts).length} decompiled CUIX XML parts)`,
  );
  console.log(`  release/SurveyPro.cuix          : ${(cuixBytes.byteLength / 1024).toFixed(1)} KB`);
  console.log(`  release/SurveyPro_CAD_2025.zip  : ${(zipBytes.byteLength / 1024).toFixed(1)} KB`);
  console.log(`  release/SurveyPro_Decompiled.zip: ${(decompBytes.byteLength / 1024).toFixed(1)} KB`);
  console.log(`  release/Installation_Guide.pdf  : ${(installPdf.byteLength / 1024).toFixed(1)} KB`);
  console.log(`  release/Command_Reference.pdf   : ${(commandPdf.byteLength / 1024).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
