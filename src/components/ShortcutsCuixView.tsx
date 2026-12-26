import React, { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Download, RotateCcw, Upload, FolderArchive } from 'lucide-react';
import { checkAliasConflict, getEffectiveAlias, SURVEY_BUTTONS } from '../data/catalog';
import { SurveyProConfig } from '../types/surveypro';
import { buildCuixXmlParts, CuixPartsMap } from '../generators/cuixEngine';
import { downloadBlobFile } from '../generators/packageBuilder';

interface ShortcutsCuixViewProps {
  config: SurveyProConfig;
  onChangeConfig: (next: SurveyProConfig) => void;
  cuixBytes: Uint8Array | null;
}

interface DecompiledEntry {
  name: string;
  kind: 'xml' | 'png' | 'other';
  sizeBytes: number;
  text?: string;
  dataUrl?: string;
  bytes: Uint8Array;
}

export const ShortcutsCuixView: React.FC<ShortcutsCuixViewProps> = ({
  config,
  onChangeConfig,
  cuixBytes,
}) => {
  const [subView, setSubView] = useState<'shortcuts' | 'cuix'>('shortcuts');
  const [onlyPromptKey, setOnlyPromptKey] = useState(false);

  const cuixParts = useMemo(() => buildCuixXmlParts(config), [config]);
  const partNames = Object.keys(cuixParts) as Array<keyof CuixPartsMap>;
  const [selectedPart, setSelectedPart] = useState<string>('RibbonRoot.cui');

  // Live .cuix decompiler state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [decompiledLabel, setDecompiledLabel] = useState<string | null>(null);
  const [decompiledEntries, setDecompiledEntries] = useState<DecompiledEntry[] | null>(null);
  const [decompError, setDecompError] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      SURVEY_BUTTONS.filter((b) => (!onlyPromptKey ? true : Boolean(b.shortcut))).map((btn) => {
        const alias = getEffectiveAlias(btn, config);
        const conflict = checkAliasConflict(alias);
        return { btn, alias, conflict };
      }),
    [config, onlyPromptKey],
  );

  const conflictCount = useMemo(
    () =>
      SURVEY_BUTTONS.filter(
        (b) => checkAliasConflict(getEffectiveAlias(b, config)).severity === 'conflict',
      ).length,
    [config],
  );

  const handleAliasEdit = (btnId: string, val: string) => {
    onChangeConfig({
      ...config,
      customAliases: {
        ...config.customAliases,
        [btnId]: val.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 10),
      },
    });
  };

  const handleDecompileCuix = async (file: File) => {
    setDecompError(null);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const zip = await JSZip.loadAsync(buf);
      const entries: DecompiledEntry[] = [];

      for (const [name, entry] of Object.entries(zip.files)) {
        if (entry.dir) continue;
        const lower = name.toLowerCase();
        const bytes = await entry.async('uint8array');
        if (lower.endsWith('.png') || lower.endsWith('.bmp') || lower.endsWith('.ico')) {
          const b64 = await entry.async('base64');
          const mime = lower.endsWith('.png') ? 'image/png' : lower.endsWith('.ico') ? 'image/x-icon' : 'image/bmp';
          entries.push({ name, kind: 'png', sizeBytes: bytes.byteLength, dataUrl: `data:${mime};base64,${b64}`, bytes });
        } else if (
          lower.endsWith('.xml') ||
          lower.endsWith('.cui') ||
          lower.endsWith('.rels') ||
          lower.endsWith('.txt')
        ) {
          const text = await entry.async('string');
          entries.push({ name, kind: 'xml', sizeBytes: bytes.byteLength, text, bytes });
        } else {
          entries.push({ name, kind: 'other', sizeBytes: bytes.byteLength, bytes });
        }
      }

      entries.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'xml' ? -1 : 1));
      setDecompiledLabel(file.name);
      setDecompiledEntries(entries);
      if (entries.length > 0) setSelectedPart(entries[0].name);
    } catch {
      setDecompError('Could not read archive. Select a valid AutoCAD .cuix (OPC ZIP) file.');
    }
  };

  const handleDownloadDecompiledZip = async () => {
    const zip = new JSZip();
    const baseName = (decompiledLabel || 'SurveyPro.cuix').replace(/\.cuix$/i, '');
    const folder = zip.folder(`${baseName}_decompiled`);
    if (!folder) return;

    if (decompiledEntries) {
      for (const entry of decompiledEntries) {
        folder.file(entry.name, entry.bytes);
      }
    } else if (cuixBytes) {
      const loaded = await JSZip.loadAsync(cuixBytes);
      for (const [name, item] of Object.entries(loaded.files)) {
        if (!item.dir) {
          folder.file(name, await item.async('uint8array'));
        }
      }
    } else {
      for (const [name, xml] of Object.entries(cuixParts)) {
        folder.file(name, xml);
      }
    }

    const out = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    await downloadBlobFile(`${baseName}_decompiled.zip`, out, 'application/zip');
  };

  const activeDecompiled = decompiledEntries?.find((e) => e.name === selectedPart) ?? null;

  return (
    <div className="space-y-5">
      {/* Mode Switch Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2E3540] pb-4">
        <div className="flex items-center gap-1 p-1 rounded-md bg-[#1F242B] border border-[#2E3540]">
          <button
            type="button"
            onClick={() => setSubView('shortcuts')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
              subView === 'shortcuts' ? 'bg-[#2F7CF6] text-white' : 'text-[#9AA5B4] hover:text-white'
            }`}
          >
            Keyboard Shortcuts ({conflictCount === 0 ? '0 conflicts' : `${conflictCount} conflicts`})
          </button>
          <button
            type="button"
            onClick={() => setSubView('cuix')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
              subView === 'cuix' ? 'bg-[#2F7CF6] text-white' : 'text-[#9AA5B4] hover:text-white'
            }`}
          >
            CUIX Inspector & Decompiler
          </button>
        </div>

        {subView === 'shortcuts' ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-md bg-[#1F242B] border border-[#2E3540]">
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, shortcutMode: 'safe' })}
                className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                  config.shortcutMode === 'safe' ? 'bg-[#22C55E]/20 text-[#22C55E]' : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                Safe Prefix Mode
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, shortcutMode: 'requested' })}
                className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                  config.shortcutMode === 'requested' ? 'bg-[#F59E0B]/20 text-[#F59E0B]' : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                Requested Short Aliases
              </button>
            </div>

            {Object.keys(config.customAliases).length > 0 && (
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, customAliases: {} })}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#9AA5B4] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Overrides
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".cuix,.zip"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleDecompileCuix(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#353E4B] bg-[#262C35] text-xs font-medium text-[#E6E9EE] hover:bg-[#313946] cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Decompile .CUIX
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadDecompiledZip()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#353E4B] bg-[#262C35] text-xs font-medium text-[#E6E9EE] hover:bg-[#313946] cursor-pointer whitespace-nowrap"
            >
              <FolderArchive className="w-3.5 h-3.5" />
              Export Decompiled ZIP
            </button>
            <button
              type="button"
              disabled={!cuixBytes}
              onClick={() =>
                cuixBytes && downloadBlobFile('SurveyPro.cuix', cuixBytes, 'application/octet-stream')
              }
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#2F7CF6] text-xs font-medium text-white hover:bg-[#2569D9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              SurveyPro.cuix
            </button>
          </div>
        )}
      </div>

      {subView === 'shortcuts' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#9AA5B4]">
            <p>
              Native AutoCAD 2025 aliases such as <span className="font-mono text-[#E6E9EE]">SP</span> (SPELL),{' '}
              <span className="font-mono text-[#E6E9EE]">PE</span> (PEDIT),{' '}
              <span className="font-mono text-[#E6E9EE]">BE</span> (BEDIT),{' '}
              <span className="font-mono text-[#E6E9EE]">CH</span> (CHANGE), and{' '}
              <span className="font-mono text-[#E6E9EE]">HI</span> (HIDE) are checked live against default <span className="font-mono text-[#E6E9EE]">acad.pgp</span>.
            </p>
            <button
              type="button"
              onClick={() => setOnlyPromptKey((v) => !v)}
              className="text-xs font-medium text-[#5DA0FF] hover:underline whitespace-nowrap cursor-pointer"
            >
              {onlyPromptKey ? `Show all ${SURVEY_BUTTONS.length} commands` : 'Show core 12 shortcuts only'}
            </button>
          </div>

          <div className="rounded-lg border border-[#2E3540] bg-[#1F242B] overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#2E3540] text-[#8E99A8] text-left bg-[#191D23]">
                  <th className="py-2.5 px-4 font-medium">Command</th>
                  <th className="py-2.5 px-3 font-medium">LISP Entry</th>
                  <th className="py-2.5 px-3 font-medium">Tab</th>
                  <th className="py-2.5 px-3 font-medium">Active Alias (Editable)</th>
                  <th className="py-2.5 px-4 font-medium">AutoCAD 2025 Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#28303B]">
                {rows.map(({ btn, alias, conflict }) => (
                  <tr key={btn.id} className="hover:bg-[#252B35]">
                    <td className="py-2 px-4 text-white font-medium whitespace-nowrap">{btn.label}</td>
                    <td className="py-2 px-3 font-mono text-[#9FB0C8] whitespace-nowrap">{btn.command}</td>
                    <td className="py-2 px-3 text-[#8E99A8] whitespace-nowrap">{btn.tab.replace(/_/g, ' ')}</td>
                    <td className="py-1.5 px-3">
                      <input
                        type="text"
                        value={alias}
                        onChange={(e) => handleAliasEdit(btn.id, e.target.value)}
                        aria-label={`Alias for ${btn.label}`}
                        className="w-28 rounded border border-[#323A46] bg-[#15181E] px-2 py-1 font-mono text-xs text-white focus:border-[#2F7CF6] focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-4">
                      {conflict.severity === 'safe' ? (
                        <span className="text-[#22C55E]">Safe · No native overlap</span>
                      ) : (
                        <span className="text-[#F59E0B]">
                          Conflict w/ {conflict.nativeCommand} — Safe alt: {btn.safeShortcut}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {decompError && (
            <div className="rounded-md border border-[#EF4444]/50 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]">
              {decompError}
            </div>
          )}

          {decompiledLabel && (
            <div className="flex items-center justify-between text-xs text-[#9AA5B4] px-1">
              <span>
                Inspecting uploaded archive: <span className="font-mono text-white">{decompiledLabel}</span> ({decompiledEntries?.length ?? 0} extracted entries)
              </span>
              <button
                type="button"
                onClick={() => {
                  setDecompiledLabel(null);
                  setDecompiledEntries(null);
                  setSelectedPart('RibbonRoot.cui');
                }}
                className="text-[#5DA0FF] hover:underline cursor-pointer"
              >
                Return to SurveyPro.cuix
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <aside className="lg:col-span-4 rounded-lg border border-[#2E3540] bg-[#1F242B] p-3 space-y-1 max-h-[580px] overflow-y-auto">
              <div className="px-2 py-1.5 text-xs font-medium text-[#8E99A8] border-b border-[#2E3540] mb-1">
                {decompiledEntries ? `${decompiledLabel} Parts` : 'SurveyPro.cuix Internal OPC Parts'}
              </div>
              {decompiledEntries
                ? decompiledEntries.map((entry) => (
                    <button
                      key={entry.name}
                      type="button"
                      onClick={() => setSelectedPart(entry.name)}
                      className={`w-full text-left px-2.5 py-2 rounded font-mono text-xs flex items-center justify-between cursor-pointer transition-colors ${
                        selectedPart === entry.name
                          ? 'bg-[#2F7CF6]/18 text-white'
                          : 'text-[#C6D0DE] hover:bg-[#272E38]'
                      }`}
                    >
                      <span className="truncate">{entry.name}</span>
                      <span className="text-[11px] text-[#7D8898] tabular-nums shrink-0 ml-2">
                        {(entry.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                    </button>
                  ))
                : partNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setSelectedPart(name)}
                      className={`w-full text-left px-2.5 py-2 rounded font-mono text-xs flex items-center justify-between cursor-pointer transition-colors ${
                        selectedPart === name
                          ? 'bg-[#2F7CF6]/18 text-white'
                          : 'text-[#C6D0DE] hover:bg-[#272E38]'
                      }`}
                    >
                      <span className="truncate">{name}</span>
                      <span className="text-[11px] text-[#7D8898] tabular-nums shrink-0">
                        {(cuixParts[name].length / 1024).toFixed(1)} KB
                      </span>
                    </button>
                  ))}
              {!decompiledEntries && (
                <div className="pt-2 px-2 mt-2 border-t border-[#2E3540] text-[11px] text-[#8E99A8] leading-relaxed">
                  Plus {SURVEY_BUTTONS.length * 2} embedded binary PNG icons ({SURVEY_BUTTONS.length} × 16×16 and 32×32) stored inside <span className="font-mono text-[#E6E9EE]">SurveyPro.cuix</span>. Click <strong className="text-white">Export Decompiled ZIP</strong> to download all unpacked files or <strong className="text-white">Decompile .CUIX</strong> to inspect any AutoCAD CUIX.
                </div>
              )}
            </aside>

            <div className="lg:col-span-8 rounded-lg border border-[#2E3540] bg-[#14171B] overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#2E3540] bg-[#1F242B] flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-white truncate">{selectedPart}</span>
                <span className="text-xs text-[#8E99A8] whitespace-nowrap">
                  {activeDecompiled
                    ? `${activeDecompiled.kind.toUpperCase()} · ${(activeDecompiled.sizeBytes / 1024).toFixed(1)} KB`
                    : 'AutoCAD 2025 Schema · MajorVersion 25'}
                </span>
              </div>
              {activeDecompiled?.kind === 'png' && activeDecompiled.dataUrl ? (
                <div className="p-10 flex flex-col items-center justify-center gap-4">
                  <div className="p-6 rounded-md border border-[#2E3540] bg-[#262C35]">
                    <img
                      src={activeDecompiled.dataUrl}
                      alt={activeDecompiled.name}
                      className="w-16 h-16 [image-rendering:pixelated]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadBlobFile(
                        activeDecompiled.name.split('/').pop() || 'icon.png',
                        activeDecompiled.bytes,
                        'image/png',
                      )
                    }
                    className="flex items-center gap-1.5 text-xs text-[#5DA0FF] hover:underline cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download icon
                  </button>
                </div>
              ) : (
                <pre className="p-4 overflow-auto max-h-[540px] font-mono text-[11.5px] leading-relaxed text-[#C6D0DE]">
                  {activeDecompiled
                    ? activeDecompiled.text ?? `Binary entry (${activeDecompiled.sizeBytes} bytes). Use Export Decompiled ZIP to extract.`
                    : cuixParts[(selectedPart in cuixParts ? selectedPart : 'RibbonRoot.cui') as keyof CuixPartsMap]}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

