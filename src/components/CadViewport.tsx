import React, { useMemo, useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import {
  checkAliasConflict,
  getEffectiveAlias,
  SAMPLE_SURVEY_POINTS,
} from '../data/catalog';
import { SurveyButtonDef, SurveyProConfig } from '../types/surveypro';
import { renderIconSet } from '../generators/iconEngine';
import {
  adjustTraverse,
  calcLineGeometry,
  calcSuperelevation,
  reduceLevelsHI,
  utmToLatLon,
} from '../generators/surveyMath';
import { downloadBlobFile } from '../generators/packageBuilder';

interface CadViewportProps {
  selectedButton: SurveyButtonDef;
  config: SurveyProConfig;
  onJumpToCode: (moduleFile: SurveyButtonDef['moduleFile']) => void;
}

const DEFAULT_TRAVERSE = [
  { from: 'BM-01', to: 'STN-02', length: 121.55, azimuthDeg: 71.62 },
  { from: 'STN-02', to: 'STN-03', length: 123.16, azimuthDeg: 147.24 },
  { from: 'STN-03', to: 'STN-04', length: 119.55, azimuthDeg: 243.82 },
  { from: 'STN-04', to: 'BM-01', length: 139.62, azimuthDeg: 327.78 },
];

const DEFAULT_LEVELS = [
  { station: 'BM-01', bs: 1.425, is: null, fs: null, remark: 'Known Benchmark' },
  { station: 'CH 0+020', bs: null, is: 1.310, fs: null, remark: 'CL Ground' },
  { station: 'CH 0+040', bs: null, is: 1.185, fs: null, remark: 'CL Ground' },
  { station: 'CP-01', bs: 1.650, is: null, fs: 1.090, remark: 'Change Point' },
  { station: 'CH 0+060', bs: null, is: 1.540, fs: null, remark: 'CL Ground' },
  { station: 'CH 0+080', bs: null, is: null, fs: 1.395, remark: 'Check Station' },
];

type ModelSpaceTheme = 'black' | 'grey';

const MODEL_SPACE_KEY = 'surveypro_cad_model_space_theme';

export const CadViewport: React.FC<CadViewportProps> = ({
  selectedButton,
  config,
  onJumpToCode,
}) => {
  const [copiedMacro, setCopiedMacro] = useState(false);
  const [modelSpaceTheme, setModelSpaceTheme] = useState<ModelSpaceTheme>(() => {
    try {
      const saved = localStorage.getItem(MODEL_SPACE_KEY);
      return saved === 'black' ? 'black' : 'grey';
    } catch {
      return 'grey';
    }
  });

  const handleSetModelSpaceTheme = (next: ModelSpaceTheme) => {
    setModelSpaceTheme(next);
    try {
      localStorage.setItem(MODEL_SPACE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const isTrueBlack = modelSpaceTheme === 'black';
  const viewportSurfaceClass = isTrueBlack
    ? 'cad-grid-black border-[#262626]'
    : 'cad-grid-grey border-[#364150]';
  const headerDividerClass = isTrueBlack ? 'border-[#262626]' : 'border-[#364150]/80';
  const panelSurfaceClass = isTrueBlack
    ? 'border-[#262626] bg-[#050505]/95'
    : 'border-[#333F4E] bg-[#191F26]/92';
  const inputSurfaceClass = isTrueBlack
    ? 'border-[#2F2F2F] bg-[#0A0A0A]'
    : 'border-[#394555] bg-[#161C23]';
  const axisStroke = isTrueBlack ? '#475569' : '#536275';
  const projStroke = isTrueBlack ? '#52525B' : '#64748B';
  const pointRingStroke = isTrueBlack ? '#000000' : '#191F26';
  const rowDividerClass = isTrueBlack ? 'divide-[#1F1F1F]' : 'divide-[#2C3643]';
  const rowHoverClass = isTrueBlack ? 'hover:bg-[#111111]' : 'hover:bg-[#2A333E]/70';
  const tableHeaderBorder = isTrueBlack ? 'border-[#262626]' : 'border-[#364150]';

  // Interactive calculator state
  const [p1E, setP1E] = useState(542180.25);
  const [p1N, setP1N] = useState(2498310.40);
  const [p1Z, setP1Z] = useState(14.825);
  const [p2E, setP2E] = useState(542295.60);
  const [p2N, setP2N] = useState(2498348.75);
  const [p2Z, setP2Z] = useState(15.140);

  const [trvMethod, setTrvMethod] = useState<'bowditch' | 'transit'>('bowditch');
  const [bmRL, setBmRL] = useState(100.0);
  const [speedKmh, setSpeedKmh] = useState(80);
  const [curveRadius, setCurveRadius] = useState(250);
  const [area1, setArea1] = useState(18.4);
  const [areaMid, setAreaMid] = useState(21.8);
  const [area2, setArea2] = useState(24.6);
  const [spacing, setSpacing] = useState(20);

  const iconSet = renderIconSet(selectedButton);
  const alias = getEffectiveAlias(selectedButton, config);
  const conflict = checkAliasConflict(alias);

  const lineGeom = useMemo(
    () => calcLineGeometry(p1E, p1N, p1Z, p2E, p2N, p2Z),
    [p1E, p1N, p1Z, p2E, p2N, p2Z],
  );
  const p1LL = useMemo(
    () => utmToLatLon(p1E, p1N, config.utmZone, config.hemisphere),
    [p1E, p1N, config.utmZone, config.hemisphere],
  );
  const travRes = useMemo(() => adjustTraverse(DEFAULT_TRAVERSE, trvMethod), [trvMethod]);
  const levelRes = useMemo(() => reduceLevelsHI(bmRL, DEFAULT_LEVELS), [bmRL]);
  const superRes = useMemo(() => calcSuperelevation(speedKmh, curveRadius), [speedKmh, curveRadius]);

  const volEndArea = 0.5 * (area1 + area2) * spacing;
  const volPrism = (spacing / 6) * (area1 + 4 * areaMid + area2);

  const sampleCsv = useMemo(() => {
    const header = config.coordFormat;
    const rows = SAMPLE_SURVEY_POINTS.map((pt) =>
      config.coordFormat === 'P,N,E,Z,D'
        ? `${pt.p},${pt.n.toFixed(config.decimalPlaces)},${pt.e.toFixed(config.decimalPlaces)},${pt.z.toFixed(config.decimalPlaces)},${pt.d}`
        : `${pt.p},${pt.e.toFixed(config.decimalPlaces)},${pt.n.toFixed(config.decimalPlaces)},${pt.z.toFixed(config.decimalPlaces)},${pt.d}`,
    );
    return [header, ...rows].join('\n');
  }, [config.coordFormat, config.decimalPlaces]);

  const sampleKml = useMemo(() => {
    const pms = SAMPLE_SURVEY_POINTS.slice(0, 4)
      .map((pt) => {
        const ll = utmToLatLon(pt.e, pt.n, config.utmZone, config.hemisphere);
        return `    <Placemark><name>${pt.p}</name><Point><coordinates>${ll.lon.toFixed(7)},${ll.lat.toFixed(7)},${pt.z.toFixed(3)}</coordinates></Point></Placemark>`;
      })
      .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>SurveyPro UTM ${config.utmZone}${config.hemisphere}</name>\n${pms}\n  </Document>\n</kml>`;
  }, [config.utmZone, config.hemisphere]);

  const mode = selectedButton.simulatorMode ?? 'coord';

  const handleCopyMacro = async () => {
    await navigator.clipboard.writeText(selectedButton.macro.trim());
    setCopiedMacro(true);
    setTimeout(() => setCopiedMacro(false), 1600);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Left: Selected Command Inspector */}
      <div className="xl:col-span-5 rounded-lg border border-[#2E3540] bg-[#1F242B] p-5 flex flex-col justify-between gap-5">
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={iconSet.dataUrl32}
                alt={selectedButton.label}
                width={32}
                height={32}
                className="w-10 h-10 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs text-[#8E99A8] truncate">
                  {selectedButton.tab.replace(/_/g, ' ')} · {selectedButton.panel}
                </p>
                <h2 className="text-lg font-semibold text-white truncate">
                  {selectedButton.label}
                </h2>
              </div>
            </div>
            <img
              src={iconSet.dataUrl16}
              alt=""
              width={16}
              height={16}
              title="16×16 small ribbon/toolbar PNG"
              className="w-4 h-4 mt-1 shrink-0 opacity-90"
            />
          </div>

          <p className="text-sm text-[#B8C2D0] leading-relaxed">
            {selectedButton.description}
          </p>

          <dl className="divide-y divide-[#2E3540] border-t border-b border-[#2E3540] text-sm">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-[#8E99A8]">AutoLISP Command</dt>
              <dd className="font-mono text-[#E6E9EE]">{selectedButton.command}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-[#8E99A8]">Active Shortcut</dt>
              <dd className="font-mono flex items-center gap-2">
                <span className="text-white">{alias}</span>
                <span className="text-xs text-[#8E99A8]">·</span>
                <span
                  className={
                    conflict.severity === 'safe' ? 'text-xs text-[#22C55E]' : 'text-xs text-[#F59E0B]'
                  }
                >
                  {conflict.severity === 'safe'
                    ? 'Safe'
                    : `Conflicts w/ ${conflict.nativeCommand}`}
                </span>
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-[#8E99A8]">Macro String</dt>
              <dd className="flex items-center gap-2 min-w-0">
                <code className="font-mono text-xs text-[#7AB3FF] truncate">
                  {selectedButton.macro.trim()}
                </code>
                <button
                  type="button"
                  onClick={handleCopyMacro}
                  aria-label="Copy macro"
                  className="p-1 text-[#9AA5B4] hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  {copiedMacro ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-[#8E99A8]">Icon Assets</dt>
              <dd className="font-mono text-xs text-[#C6D0DE]">
                Icons/{selectedButton.iconCategory}/{selectedButton.iconKey}_{'{16,32}'}.png
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-[#8E99A8]">Source Module</dt>
              <dd>
                <button
                  type="button"
                  onClick={() => onJumpToCode(selectedButton.moduleFile)}
                  className="font-mono text-xs text-[#5DA0FF] hover:underline cursor-pointer"
                >
                  {selectedButton.moduleFile}
                </button>
              </dd>
            </div>
          </dl>
        </div>

        {/* AutoCAD Command Line Echo Preview */}
        <div className="rounded-md bg-[#121519] border border-[#2B323C] px-3.5 py-2.5 font-mono text-xs text-[#A5B1C2] space-y-1">
          <div className="text-[#7D8898]">Command line preview</div>
          <div>
            <span className="text-[#5DA0FF]">Command:</span> {alias}
          </div>
          <div className="text-[#22C55E]">
            [SurveyPro] Executing {selectedButton.command} · {config.coordFormat} · {config.units}
          </div>
        </div>
      </div>

      {/* Right: Interactive CAD Drafting Viewport / Calculator */}
      <div className={`xl:col-span-7 rounded-lg border ${viewportSurfaceClass} p-5 flex flex-col justify-between gap-4 transition-colors duration-200`}>
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b ${headerDividerClass} pb-3`}>
          <div>
            <h3 className="text-sm font-semibold text-white">
              {mode === 'traverse'
                ? 'Traverse Closure & Adjustment Lab'
                : mode === 'level'
                ? 'Height of Instrument (HI) Level Book'
                : mode === 'road'
                ? 'Horizontal Curve Superelevation & Alignment'
                : mode === 'earthwork'
                ? 'Earthwork Cut / Fill & Volume Estimator'
                : mode === 'export'
                ? 'Live CSV & Google Earth KML Output Preview'
                : 'Coordinate, Bearing & WGS84 UTM Workbench'}
            </h3>
            <p className="text-xs text-[#9AA5B4] mt-0.5">
              Mirrors exact AutoLISP formulas packaged in {selectedButton.moduleFile}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {mode === 'traverse' && (
              <div className={`flex items-center gap-1 p-1 rounded-md border ${isTrueBlack ? 'bg-[#0A0A0A] border-[#262626]' : 'bg-[#191F26] border-[#364150]'}`}>
                {(['bowditch', 'transit'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTrvMethod(m)}
                    className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                      trvMethod === m
                        ? 'bg-[#2F7CF6] text-white'
                        : 'text-[#9AA5B4] hover:text-white'
                    }`}
                  >
                    {m === 'bowditch' ? 'Bowditch' : 'Transit'}
                  </button>
                ))}
              </div>
            )}
            <div
              role="group"
              aria-label="Model space background theme"
              className={`flex items-center gap-1 p-1 rounded-md border ${isTrueBlack ? 'bg-[#0A0A0A] border-[#262626]' : 'bg-[#191F26] border-[#364150]'}`}
            >
              <button
                type="button"
                aria-pressed={isTrueBlack}
                onClick={() => handleSetModelSpaceTheme('black')}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                  isTrueBlack
                    ? 'bg-[#262626] text-white'
                    : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                True Black
              </button>
              <button
                type="button"
                aria-pressed={!isTrueBlack}
                onClick={() => handleSetModelSpaceTheme('grey')}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                  !isTrueBlack
                    ? 'bg-[#313C4A] text-white'
                    : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                Engineering Grey
              </button>
            </div>
          </div>
        </div>

        {/* Mode: Coordinate / Distance / UTM */}
        {mode === 'coord' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#9AA5B4]">Point 1 (UTM {config.utmZone}{config.hemisphere})</div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs text-[#8E99A8]">
                    E (m)
                    <input
                      type="number"
                      step="0.01"
                      value={p1E}
                      onChange={(e) => setP1E(Number(e.target.value))}
                      className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                    />
                  </label>
                  <label className="text-xs text-[#8E99A8]">
                    N (m)
                    <input
                      type="number"
                      step="0.01"
                      value={p1N}
                      onChange={(e) => setP1N(Number(e.target.value))}
                      className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                    />
                  </label>
                  <label className="text-xs text-[#8E99A8]">
                    Z (m)
                    <input
                      type="number"
                      step="0.01"
                      value={p1Z}
                      onChange={(e) => setP1Z(Number(e.target.value))}
                      className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                    />
                  </label>
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#9AA5B4]">Point 2 (UTM {config.utmZone}{config.hemisphere})</div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs text-[#8E99A8]">
                    E (m)
                    <input
                      type="number"
                      step="0.01"
                      value={p2E}
                      onChange={(e) => setP2E(Number(e.target.value))}
                      className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                    />
                  </label>
                  <label className="text-xs text-[#8E99A8]">
                    N (m)
                    <input
                      type="number"
                      step="0.01"
                      value={p2N}
                      onChange={(e) => setP2N(Number(e.target.value))}
                      className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                    />
                  </label>
                  <label className="text-xs text-[#8E99A8]">
                    Z (m)
                    <input
                      type="number"
                      step="0.01"
                      value={p2Z}
                      onChange={(e) => setP2Z(Number(e.target.value))}
                      className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Live SVG Vector Plot */}
            <div className={`rounded-md border ${panelSurfaceClass} p-3 flex flex-col sm:flex-row items-center gap-4 transition-colors duration-200`}>
              <svg viewBox="0 0 220 120" className="w-full sm:w-56 h-28 shrink-0">
                <line x1="28" y1="102" x2="28" y2="18" stroke={axisStroke} strokeWidth="1" />
                <line x1="28" y1="102" x2="196" y2="102" stroke={axisStroke} strokeWidth="1" />
                <text x="24" y="13" fill="#8E99A8" fontSize="9" fontFamily="IBM Plex Mono">N</text>
                <text x="201" y="105" fill="#8E99A8" fontSize="9" fontFamily="IBM Plex Mono">E</text>
                <line x1="56" y1="84" x2="168" y2="34" stroke="#2F7CF6" strokeWidth="2.2" />
                <line x1="56" y1="84" x2="168" y2="84" stroke={projStroke} strokeDasharray="3 3" strokeWidth="1" />
                <line x1="168" y1="84" x2="168" y2="34" stroke={projStroke} strokeDasharray="3 3" strokeWidth="1" />
                <circle cx="56" cy="84" r="4" fill="#22C55E" stroke={pointRingStroke} strokeWidth="1.5" />
                <circle cx="168" cy="34" r="4" fill="#F59E0B" stroke={pointRingStroke} strokeWidth="1.5" />
                <text x="44" y="96" fill="#DCE2EB" fontSize="9" fontFamily="IBM Plex Mono">P1</text>
                <text x="174" y="34" fill="#DCE2EB" fontSize="9" fontFamily="IBM Plex Mono">P2</text>
                <text x="98" y="52" fill="#7AB3FF" fontSize="9" fontFamily="IBM Plex Mono">
                  {lineGeom.horiz.toFixed(2)} m
                </text>
              </svg>

              <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs w-full">
                <div>
                  <div className="text-[#8E99A8]">Horizontal Distance</div>
                  <div className="font-mono text-base font-medium text-white tabular-nums">
                    {lineGeom.horiz.toFixed(config.decimalPlaces)} m
                  </div>
                </div>
                <div>
                  <div className="text-[#8E99A8]">3D Slope / Grade</div>
                  <div className="font-mono text-base font-medium text-white tabular-nums">
                    {lineGeom.slope.toFixed(config.decimalPlaces)} m · {lineGeom.gradePct.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[#8E99A8]">Whole-Circle Azimuth</div>
                  <div className="font-mono text-sm text-[#7AB3FF] tabular-nums">{lineGeom.dms}</div>
                </div>
                <div>
                  <div className="text-[#8E99A8]">Quadrant Bearing</div>
                  <div className="font-mono text-sm text-[#E6E9EE] tabular-nums">{lineGeom.quadrant}</div>
                </div>
                <div className="col-span-2 pt-1.5 border-t border-[#262C35] flex flex-wrap gap-x-4 gap-y-1 text-[#A5B1C2]">
                  <span>P1 WGS84:</span>
                  <span className="font-mono text-white tabular-nums">
                    {p1LL.lat.toFixed(6)}°, {p1LL.lon.toFixed(6)}°
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mode: Traverse Adjustment */}
        {mode === 'traverse' && (
          <div className="space-y-3 overflow-x-auto">
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#A5B1C2] font-mono tabular-nums">
              <span>Perimeter: <strong className="text-white">{travRes.perimeter.toFixed(3)} m</strong></span>
              <span>Err Lat: <strong className="text-[#F59E0B]">{travRes.errLat.toFixed(3)} m</strong></span>
              <span>Err Dep: <strong className="text-[#F59E0B]">{travRes.errDep.toFixed(3)} m</strong></span>
              <span>Misclosure: <strong className="text-white">{travRes.misclosure.toFixed(3)} m</strong></span>
              <span>Precision: <strong className="text-[#22C55E]">1:{travRes.precision.toLocaleString()}</strong></span>
            </div>
            <table className="w-full text-xs font-mono tabular-nums border-collapse">
              <thead>
                <tr className={`border-b ${tableHeaderBorder} text-[#8E99A8] text-left`}>
                  <th className="py-2 pr-3 font-medium">Leg</th>
                  <th className="py-2 px-2 text-right font-medium">Len (m)</th>
                  <th className="py-2 px-2 text-right font-medium">Azimuth</th>
                  <th className="py-2 px-2 text-right font-medium">Corr Lat</th>
                  <th className="py-2 px-2 text-right font-medium">Corr Dep</th>
                  <th className="py-2 pl-2 text-right font-medium">Adj Lat</th>
                  <th className="py-2 pl-2 text-right font-medium">Adj Dep</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${rowDividerClass}`}>
                {travRes.adjusted.map((leg) => (
                  <tr key={leg.from} className={rowHoverClass}>
                    <td className="py-2 pr-3 text-white">{leg.from} → {leg.to}</td>
                    <td className="py-2 px-2 text-right text-[#D0D7E2]">{leg.length.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right text-[#D0D7E2]">{leg.azimuthDeg.toFixed(2)}°</td>
                    <td className="py-2 px-2 text-right text-[#F59E0B]">{leg.corrLat.toFixed(3)}</td>
                    <td className="py-2 px-2 text-right text-[#F59E0B]">{leg.corrDep.toFixed(3)}</td>
                    <td className="py-2 pl-2 text-right text-[#22C55E]">{leg.adjLat.toFixed(3)}</td>
                    <td className="py-2 pl-2 text-right text-[#22C55E]">{leg.adjDep.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Mode: HI / RL Level Book */}
        {mode === 'level' && (
          <div className="space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <label className="flex items-center gap-2 text-xs text-[#9AA5B4]">
                Starting BM RL (m):
                <input
                  type="number"
                  step="0.05"
                  value={bmRL}
                  onChange={(e) => setBmRL(Number(e.target.value))}
                  className={`w-28 rounded border ${inputSurfaceClass} px-2 py-1 font-mono text-xs text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                />
              </label>
              <div className="text-xs font-mono tabular-nums text-[#22C55E]">
                Check: ΣBS−ΣFS ({levelRes.checkBsFs.toFixed(3)}) = RL_last−BM ({levelRes.checkRl.toFixed(3)}) · {levelRes.balanced ? 'Balanced' : 'Check'}
              </div>
            </div>
            <table className="w-full text-xs font-mono tabular-nums border-collapse">
              <thead>
                <tr className={`border-b ${tableHeaderBorder} text-[#8E99A8] text-left`}>
                  <th className="py-2 pr-3 font-medium">Station</th>
                  <th className="py-2 px-2 text-right font-medium">BS</th>
                  <th className="py-2 px-2 text-right font-medium">IS</th>
                  <th className="py-2 px-2 text-right font-medium">FS</th>
                  <th className="py-2 px-2 text-right font-medium">HI</th>
                  <th className="py-2 px-2 text-right font-medium">RL (m)</th>
                  <th className="py-2 pl-3 font-medium">Remark</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${rowDividerClass}`}>
                {levelRes.rows.map((r) => (
                  <tr key={r.station} className={rowHoverClass}>
                    <td className="py-2 pr-3 text-white">{r.station}</td>
                    <td className="py-2 px-2 text-right text-[#D0D7E2]">{r.bs !== null ? r.bs.toFixed(3) : '—'}</td>
                    <td className="py-2 px-2 text-right text-[#D0D7E2]">{r.is !== null ? r.is.toFixed(3) : '—'}</td>
                    <td className="py-2 px-2 text-right text-[#D0D7E2]">{r.fs !== null ? r.fs.toFixed(3) : '—'}</td>
                    <td className="py-2 px-2 text-right text-[#7AB3FF]">{r.hi !== null ? r.hi.toFixed(3) : '—'}</td>
                    <td className="py-2 px-2 text-right text-[#22C55E] font-medium">{r.rl.toFixed(3)}</td>
                    <td className="py-2 pl-3 font-sans text-[#9AA5B4]">{r.remark}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Mode: Road Superelevation / Alignment */}
        {mode === 'road' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <label className="text-xs text-[#9AA5B4]">
                Design Speed V (km/h)
                <input
                  type="number"
                  value={speedKmh}
                  onChange={(e) => setSpeedKmh(Math.max(20, Number(e.target.value)))}
                  className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2.5 py-1.5 font-mono text-sm text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                />
              </label>
              <label className="text-xs text-[#9AA5B4]">
                Curve Radius R (m)
                <input
                  type="number"
                  value={curveRadius}
                  onChange={(e) => setCurveRadius(Math.max(15, Number(e.target.value)))}
                  className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2.5 py-1.5 font-mono text-sm text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                />
              </label>
            </div>
            <div className={`rounded-md border ${panelSurfaceClass} p-4 flex flex-col sm:flex-row items-center gap-6 transition-colors duration-200`}>
              <svg viewBox="0 0 220 90" className="w-full sm:w-56 h-24 shrink-0">
                <line x1="16" y1="74" x2="204" y2="74" stroke={axisStroke} strokeWidth="1" strokeDasharray="3 3" />
                <line
                  x1="28"
                  y1="62"
                  x2="192"
                  y2={Math.max(18, 62 - superRes.eDesignPct * 5.2)}
                  stroke="#2F7CF6"
                  strokeWidth="4"
                />
                <text x="28" y="84" fill="#8E99A8" fontSize="8.5" fontFamily="IBM Plex Mono">Inner Edge</text>
                <text x="148" y="84" fill="#8E99A8" fontSize="8.5" fontFamily="IBM Plex Mono">Outer Edge</text>
                <text x="86" y="34" fill="#7AB3FF" fontSize="10" fontFamily="IBM Plex Mono">
                  e = {superRes.eDesignPct.toFixed(2)}%
                </text>
              </svg>
              <div className="grid grid-cols-2 gap-4 text-xs w-full font-mono tabular-nums">
                <div>
                  <div className="font-sans text-[#8E99A8]">Equilibrium e</div>
                  <div className="text-base text-white">{superRes.eEquilPct.toFixed(2)}%</div>
                </div>
                <div>
                  <div className="font-sans text-[#8E99A8]">Design e (capped 7%)</div>
                  <div className="text-base text-[#7AB3FF]">{superRes.eDesignPct.toFixed(2)}%</div>
                </div>
                <div>
                  <div className="font-sans text-[#8E99A8]">Side Friction Check</div>
                  <div className={superRes.safe ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                    f = {superRes.fRequired.toFixed(3)} · {superRes.safe ? 'Within limit' : 'Increase R'}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[#8E99A8]">Transition Length</div>
                  <div className="text-white">{superRes.transitionM.toFixed(1)} m</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mode: Earthwork Cut & Fill / Volume */}
        {mode === 'earthwork' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Area A1 (m²)', value: area1, set: setArea1 },
                { label: 'Mid Area Am (m²)', value: areaMid, set: setAreaMid },
                { label: 'Area A2 (m²)', value: area2, set: setArea2 },
                { label: 'Spacing L (m)', value: spacing, set: setSpacing },
              ].map((item) => (
                <label key={item.label} className="text-xs text-[#9AA5B4]">
                  {item.label}
                  <input
                    type="number"
                    step="0.5"
                    value={item.value}
                    onChange={(e) => item.set(Math.max(0, Number(e.target.value)))}
                    className={`mt-1 w-full rounded border ${inputSurfaceClass} px-2.5 py-1.5 font-mono text-sm text-white tabular-nums focus:border-[#2F7CF6] focus:outline-none`}
                  />
                </label>
              ))}
            </div>
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md border ${panelSurfaceClass} p-4 transition-colors duration-200`}>
              <div>
                <div className="text-xs text-[#8E99A8]">Average End Area · V = (A1+A2)/2 · L</div>
                <div className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">
                  {volEndArea.toFixed(2)} m³
                </div>
              </div>
              <div>
                <div className="text-xs text-[#8E99A8]">Prismoidal · V = L/6 · (A1+4Am+A2)</div>
                <div className="font-mono text-2xl font-semibold text-[#22C55E] tabular-nums mt-1">
                  {volPrism.toFixed(2)} m³
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mode: Import / Export CSV & KML */}
        {mode === 'export' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className={`rounded-md border ${panelSurfaceClass} p-3 flex flex-col justify-between gap-2 transition-colors duration-200`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#C6D0DE]">Sample CSV ({config.coordFormat})</span>
                  <button
                    type="button"
                    onClick={() => downloadBlobFile('SurveyPro_Sample.csv', sampleCsv, 'text/csv;charset=utf-8')}
                    className="flex items-center gap-1.5 text-xs text-[#5DA0FF] hover:text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                </div>
                <pre className="font-mono text-[11px] leading-relaxed text-[#9FB0C8] overflow-x-auto max-h-40">
                  {sampleCsv}
                </pre>
              </div>
              <div className={`rounded-md border ${panelSurfaceClass} p-3 flex flex-col justify-between gap-2 transition-colors duration-200`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#C6D0DE]">WGS84 Google Earth KML</span>
                  <button
                    type="button"
                    onClick={() => downloadBlobFile('SurveyPro_Sample.kml', sampleKml, 'application/vnd.google-earth.kml+xml')}
                    className="flex items-center gap-1.5 text-xs text-[#5DA0FF] hover:text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> KML
                  </button>
                </div>
                <pre className="font-mono text-[11px] leading-relaxed text-[#9FB0C8] overflow-x-auto max-h-40">
                  {sampleKml}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
