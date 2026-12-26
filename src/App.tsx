import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { DEFAULT_CONFIG, RIBBON_TABS, SURVEY_BUTTONS } from './data/catalog';
import { RibbonTabId, SurveyButtonDef, SurveyProConfig } from './types/surveypro';
import {
  buildSurveyProPackage,
  BuiltPackage,
  downloadFullPackageZip,
} from './generators/packageBuilder';
import { RibbonBar } from './components/RibbonBar';
import { CadViewport } from './components/CadViewport';
import { AutoLispView } from './components/AutoLispView';
import { IconLibraryView } from './components/IconLibraryView';
import { ShortcutsCuixView } from './components/ShortcutsCuixView';
import { InstallPackageView } from './components/InstallPackageView';

type AppSection = 'ribbon' | 'autolisp' | 'icons' | 'shortcuts' | 'install';

const STORAGE_KEY = 'surveypro_cad_2025_config_v1';

function loadInitialConfig(): SurveyProConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export default function App() {
  const [section, setSection] = useState<AppSection>('ribbon');
  const [activeRibbonTab, setActiveRibbonTab] = useState<RibbonTabId>('HOME');
  const [selectedButton, setSelectedButton] = useState<SurveyButtonDef>(SURVEY_BUTTONS[0]);
  const [codeFocusPath, setCodeFocusPath] = useState<string>('SurveyPro_Main.lsp');
  const [config, setConfig] = useState<SurveyProConfig>(loadInitialConfig);
  const [pkg, setPkg] = useState<BuiltPackage | null>(null);
  const [building, setBuilding] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    let cancelled = false;
    setBuilding(true);
    const timer = setTimeout(() => {
      buildSurveyProPackage(config)
        .then((built) => {
          if (!cancelled) {
            setPkg(built);
            setBuilding(false);
          }
        })
        .catch(() => {
          if (!cancelled) setBuilding(false);
        });
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [config]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleExportZip = async () => {
    if (!pkg) return;
    await downloadFullPackageZip(pkg);
    showToast('Exported SurveyPro_CAD_2025.zip');
  };

  const handleSelectRibbonTab = (tabId: RibbonTabId) => {
    setActiveRibbonTab(tabId);
    const firstBtn = SURVEY_BUTTONS.find((b) => b.tab === tabId);
    if (firstBtn) setSelectedButton(firstBtn);
  };

  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'ribbon', label: 'Ribbon' },
    { id: 'autolisp', label: 'AutoLISP' },
    { id: 'icons', label: 'Icons' },
    { id: 'shortcuts', label: 'Shortcuts' },
    { id: 'install', label: 'Install' },
  ];

  const allChecksPassed = pkg ? pkg.validations.every((v) => v.passed) : false;
  const passedChecks = pkg ? pkg.validations.filter((v) => v.passed).length : 0;

  return (
    <div className="min-h-screen bg-[#181B20] text-[#E6E9EE] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-[#2E3540] bg-[#181B20]/95 backdrop-blur-sm">
        <div className="max-w-[1440px] mx-auto px-5 h-14 flex items-center justify-between gap-8">
          <a
            href="#ribbon"
            onClick={(e) => {
              e.preventDefault();
              setSection('ribbon');
            }}
            className="text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SurveyPro CAD 2025
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#2F7CF6] text-white'
                      : 'border-transparent text-[#9AA5B4] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={!pkg || building}
              onClick={handleExportZip}
              className="flex items-center gap-2 px-4 py-2 rounded-md bg-[#2F7CF6] text-xs font-medium text-white hover:bg-[#2569D9] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {building ? 'Building...' : 'Export ZIP'}
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden flex items-center gap-4 px-5 pb-2.5 overflow-x-auto text-xs font-medium">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 cursor-pointer ${
                section === item.id
                  ? 'border-[#2F7CF6] text-white'
                  : 'border-transparent text-[#9AA5B4]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-6 space-y-6">
        {/* Quiet Overview Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              {section === 'ribbon'
                ? 'SURVEYPRO Ribbon Workspace'
                : section === 'autolisp'
                ? 'AutoLISP & Installer Source'
                : section === 'icons'
                ? 'Engineering Icon Library'
                : section === 'shortcuts'
                ? 'Shortcuts & CUIX Archive'
                : 'Install & Package Builder'}
            </h1>
            <p className="text-xs text-[#8E99A8] flex flex-wrap items-center gap-2 tabular-nums">
              <span>{RIBBON_TABS.length} ribbon tabs</span>
              <span aria-hidden="true">·</span>
              <span>{SURVEY_BUTTONS.length} AutoLISP commands</span>
              <span aria-hidden="true">·</span>
              <span>{SURVEY_BUTTONS.length * 2} PNG icons</span>
              <span aria-hidden="true">·</span>
              <span>{config.coordFormat}</span>
              <span aria-hidden="true">·</span>
              <span>UTM {config.utmZone}{config.hemisphere}</span>
              {pkg && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={allChecksPassed ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                    {passedChecks}/{pkg.validations.length} checks passed
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {section === 'ribbon' && (
          <div className="space-y-5">
            <RibbonBar
              activeTab={activeRibbonTab}
              onSelectTab={handleSelectRibbonTab}
              selectedButton={selectedButton}
              onSelectButton={setSelectedButton}
              config={config}
            />
            <CadViewport
              selectedButton={selectedButton}
              config={config}
              onJumpToCode={(mod) => {
                setCodeFocusPath(mod);
                setSection('autolisp');
              }}
            />
          </div>
        )}

        {section === 'autolisp' && (
          <AutoLispView
            files={pkg?.files ?? []}
            config={config}
            initialFilePath={codeFocusPath}
          />
        )}

        {section === 'icons' && <IconLibraryView />}

        {section === 'shortcuts' && (
          <ShortcutsCuixView
            config={config}
            onChangeConfig={setConfig}
            cuixBytes={pkg?.cuixBytes ?? null}
          />
        )}

        {section === 'install' && (
          <InstallPackageView
            config={config}
            onChangeConfig={setConfig}
            pkg={pkg}
            building={building}
            onExportToast={showToast}
          />
        )}
      </main>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-md border border-[#2F7CF6] bg-[#1F242B] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
