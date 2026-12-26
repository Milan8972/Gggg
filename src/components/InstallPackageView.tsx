import React from 'react';
import { CheckCircle2, AlertTriangle, Download, FileArchive, FileText, FolderOpen } from 'lucide-react';
import { SurveyProConfig } from '../types/surveypro';
import { BuiltPackage, downloadBlobFile, downloadFullPackageZip } from '../generators/packageBuilder';

interface InstallPackageViewProps {
  config: SurveyProConfig;
  onChangeConfig: (next: SurveyProConfig) => void;
  pkg: BuiltPackage | null;
  building: boolean;
  onExportToast: (msg: string) => void;
}

export const InstallPackageView: React.FC<InstallPackageViewProps> = ({
  config,
  onChangeConfig,
  pkg,
  building,
  onExportToast,
}) => {
  const handleDownloadZip = async () => {
    if (!pkg) return;
    await downloadFullPackageZip(pkg);
    onExportToast('Exported SurveyPro_CAD_2025.zip');
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Settings Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Workspace Configuration */}
        <section className="xl:col-span-6 rounded-lg border border-[#2E3540] bg-[#1F242B] p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Workspace & Package Settings</h2>
            <p className="text-xs text-[#8E99A8] mt-0.5">
              Changes dynamically regenerate every AutoLISP module, CUIX XML part, shortcut table, and PDF manual.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <label className="text-[#9AA5B4]">
              Workspace Name
              <input
                type="text"
                value={config.workspaceName}
                onChange={(e) => onChangeConfig({ ...config, workspaceName: e.target.value })}
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 text-xs text-white focus:border-[#2F7CF6] focus:outline-none"
              />
            </label>
            <label className="text-[#9AA5B4]">
              Windows Install Folder
              <input
                type="text"
                value={config.installPath}
                onChange={(e) => onChangeConfig({ ...config, installPath: e.target.value })}
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 font-mono text-xs text-white focus:border-[#2F7CF6] focus:outline-none"
              />
            </label>
            <label className="text-[#9AA5B4]">
              UTM Zone (1–60)
              <input
                type="number"
                min={1}
                max={60}
                value={config.utmZone}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    utmZone: Math.min(60, Math.max(1, Number(e.target.value) || 45)),
                  })
                }
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none"
              />
            </label>
            <label className="text-[#9AA5B4]">
              Hemisphere
              <select
                value={config.hemisphere}
                onChange={(e) => onChangeConfig({ ...config, hemisphere: e.target.value as 'N' | 'S' })}
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 text-xs text-white focus:border-[#2F7CF6] focus:outline-none"
              >
                <option value="N">North (N)</option>
                <option value="S">South (S)</option>
              </select>
            </label>
            <label className="text-[#9AA5B4]">
              Coordinate Column Format
              <select
                value={config.coordFormat}
                onChange={(e) =>
                  onChangeConfig({ ...config, coordFormat: e.target.value as 'P,E,N,Z,D' | 'P,N,E,Z,D' })
                }
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 font-mono text-xs text-white focus:border-[#2F7CF6] focus:outline-none"
              >
                <option value="P,E,N,Z,D">P,E,N,Z,D</option>
                <option value="P,N,E,Z,D">P,N,E,Z,D</option>
              </select>
            </label>
            <label className="text-[#9AA5B4]">
              Layer Prefix
              <input
                type="text"
                value={config.layerPrefix}
                onChange={(e) => onChangeConfig({ ...config, layerPrefix: e.target.value })}
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 font-mono text-xs text-white focus:border-[#2F7CF6] focus:outline-none"
              />
            </label>
            <label className="text-[#9AA5B4]">
              Decimal Precision
              <input
                type="number"
                min={0}
                max={6}
                value={config.decimalPlaces}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    decimalPlaces: Math.min(6, Math.max(0, Number(e.target.value) || 3)),
                  })
                }
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none"
              />
            </label>
            <label className="text-[#9AA5B4]">
              Annotation Text Height (m)
              <input
                type="number"
                step="0.1"
                min={0.1}
                value={config.textHeight}
                onChange={(e) =>
                  onChangeConfig({ ...config, textHeight: Math.max(0.1, Number(e.target.value) || 1.5) })
                }
                className="mt-1 w-full rounded border border-[#323A46] bg-[#16191F] px-2.5 py-2 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* Verification & Deliverable Downloads */}
        <section className="xl:col-span-6 rounded-lg border border-[#2E3540] bg-[#1F242B] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Package Verification</h2>
              <span className="font-mono text-xs text-[#8E99A8] tabular-nums">
                {pkg ? `${pkg.files.length} files · ${(pkg.totalBytes / 1024).toFixed(1)} KB` : 'Building...'}
              </span>
            </div>

            <div className="divide-y divide-[#2A313C] border-t border-b border-[#2A313C]">
              {(pkg?.validations ?? []).map((v) => (
                <div key={v.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                  {v.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-medium text-white">{v.label}</div>
                    <div className="text-[#8E99A8] mt-0.5">{v.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!pkg || building}
              onClick={handleDownloadZip}
              className="sm:col-span-2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#2F7CF6] text-sm font-medium text-white hover:bg-[#2569D9] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FileArchive className="w-4 h-4" />
              {building ? 'Generating Package...' : 'Download SurveyPro_CAD_2025.zip'}
            </button>
            <button
              type="button"
              disabled={!pkg}
              onClick={() => {
                if (!pkg) return;
                downloadBlobFile('SurveyPro.cuix', pkg.cuixBytes, 'application/octet-stream');
                onExportToast('Downloaded SurveyPro.cuix');
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#353E4B] bg-[#262C35] text-xs font-medium text-[#E6E9EE] hover:bg-[#313946] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> SurveyPro.cuix
            </button>
            <button
              type="button"
              disabled={!pkg}
              onClick={() => {
                if (!pkg) return;
                downloadBlobFile('Installation_Guide.pdf', pkg.installPdfBytes, 'application/pdf');
                onExportToast('Downloaded Installation_Guide.pdf');
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#353E4B] bg-[#262C35] text-xs font-medium text-[#E6E9EE] hover:bg-[#313946] disabled:opacity-50 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" /> Installation_Guide.pdf
            </button>
            <button
              type="button"
              disabled={!pkg}
              onClick={() => {
                if (!pkg) return;
                downloadBlobFile('Command_Reference.pdf', pkg.commandPdfBytes, 'application/pdf');
                onExportToast('Downloaded Command_Reference.pdf');
              }}
              className="sm:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#353E4B] bg-[#262C35] text-xs font-medium text-[#E6E9EE] hover:bg-[#313946] disabled:opacity-50 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" /> Command_Reference.pdf
            </button>
          </div>
        </section>
      </div>

      {/* Installation Instructions */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-lg border border-[#2E3540] bg-[#1F242B] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Automated Installation (Recommended)</h3>
          <ol className="space-y-2 text-xs text-[#C6D0DE] list-decimal list-inside leading-relaxed">
            <li>Extract <span className="font-mono text-white">SurveyPro_CAD_2025.zip</span> anywhere locally.</li>
            <li>Right-click <span className="font-mono text-white">Menus/Install_SurveyPro.ps1</span> and choose Run with PowerShell.</li>
            <li>Launch AutoCAD 2025 and add <span className="font-mono text-white">{config.installPath}</span> to Support & Trusted Paths in <span className="font-mono text-white">OPTIONS</span>.</li>
            <li>Type <span className="font-mono text-white">SCRIPT</span> and run <span className="font-mono text-white">Menus/Install_SurveyPro.scr</span> to load the CUIX ribbon and initialize layers.</li>
          </ol>
        </div>

        <div className="rounded-lg border border-[#2E3540] bg-[#1F242B] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Manual Install & CUIX Validation</h3>
          <ol className="space-y-2 text-xs text-[#C6D0DE] list-decimal list-inside leading-relaxed">
            <li>Copy package folder to <span className="font-mono text-white">{config.installPath}</span>.</li>
            <li>Run <span className="font-mono text-white">APPLOAD</span> → Startup Suite → add <span className="font-mono text-white">SurveyPro_Startup.lsp</span>.</li>
            <li>Run <span className="font-mono text-white">CUILOAD</span> → load <span className="font-mono text-white">SurveyPro.cuix</span>. Open <span className="font-mono text-white">CUI</span> once and click Apply/OK so AutoCAD 2025 writes its native binary cache.</li>
            <li>Run <span className="font-mono text-white">RIBBON</span> then <span className="font-mono text-white">SP_MAIN</span>; save your profile with <span className="font-mono text-white">WSSAVE</span>.</li>
          </ol>
        </div>
      </section>

      {/* Complete Manifest Tree */}
      <section className="rounded-lg border border-[#2E3540] bg-[#1F242B] overflow-hidden">
        <div className="px-5 py-3 border-b border-[#2E3540] flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <FolderOpen className="w-4 h-4 text-[#5DA0FF]" />
            Generated Archive Contents ({pkg?.files.length ?? 0} files)
          </div>
          <span className="text-xs text-[#8E99A8]">Showing core files + icon directories</span>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#2E3540] bg-[#191D23] text-[#8E99A8] text-left">
                <th className="py-2 px-5 font-medium">Path</th>
                <th className="py-2 px-3 font-medium">Type</th>
                <th className="py-2 px-3 text-right font-medium">Size</th>
                <th className="py-2 px-5 font-medium">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#28303B]">
              {(pkg?.files ?? [])
                .filter((f) => f.kind !== 'png')
                .map((f) => (
                  <tr key={f.path} className="hover:bg-[#252B35]">
                    <td className="py-2 px-5 font-mono text-white whitespace-nowrap">{f.path}</td>
                    <td className="py-2 px-3 font-mono text-[#8E99A8] uppercase">{f.kind}</td>
                    <td className="py-2 px-3 text-right font-mono text-[#C6D0DE] tabular-nums whitespace-nowrap">
                      {(f.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-2 px-5 text-[#9AA5B4]">{f.description}</td>
                  </tr>
                ))}
              <tr className="bg-[#1A1E24]">
                <td className="py-2 px-5 font-mono text-[#7AB3FF]">{"Icons/{Coordinate,Survey,Road,Export}/*.png"}</td>
                <td className="py-2 px-3 font-mono text-[#8E99A8]">PNG</td>
                <td className="py-2 px-3 text-right font-mono text-[#C6D0DE] tabular-nums">
                  {(((pkg?.files ?? []).filter((f) => f.kind === 'png').reduce((s, f) => s + f.sizeBytes, 0)) / 1024).toFixed(1)} KB
                </td>
                <td className="py-2 px-5 text-[#9AA5B4]">
                  {(pkg?.files ?? []).filter((f) => f.kind === 'png').length} binary icons (16×16 and 32×32 pairs)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
