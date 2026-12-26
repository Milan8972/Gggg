import React, { useMemo } from 'react';
import { BUTTON_BY_ID, getEffectiveAlias, RIBBON_TABS } from '../data/catalog';
import { RibbonTabId, SurveyButtonDef, SurveyProConfig } from '../types/surveypro';
import { renderIconSet } from '../generators/iconEngine';

interface RibbonBarProps {
  activeTab: RibbonTabId;
  onSelectTab: (tab: RibbonTabId) => void;
  selectedButton: SurveyButtonDef;
  onSelectButton: (btn: SurveyButtonDef) => void;
  config: SurveyProConfig;
}

export const RibbonBar: React.FC<RibbonBarProps> = ({
  activeTab,
  onSelectTab,
  selectedButton,
  onSelectButton,
  config,
}) => {
  const currentTab = useMemo(
    () => RIBBON_TABS.find((t) => t.id === activeTab) ?? RIBBON_TABS[0],
    [activeTab],
  );

  return (
    <section
      aria-label="SurveyPro AutoCAD 2025 Ribbon Preview"
      className="rounded-lg border border-[#2E3540] bg-[#1F242B] overflow-hidden"
    >
      {/* Ribbon Tab Strip */}
      <div className="flex items-center justify-between border-b border-[#2E3540] bg-[#191D23] px-2 overflow-x-auto">
        <div className="flex items-center gap-0.5 min-w-max">
          {RIBBON_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative px-3.5 py-2.5 text-xs font-medium tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#262C35] text-white'
                    : 'text-[#9AA5B4] hover:text-[#E6E9EE] hover:bg-[#22272F]'
                }`}
              >
                {tab.title}
                {isActive && (
                  <span className="absolute inset-x-0 top-0 h-[2px] bg-[#2F7CF6]" />
                )}
              </button>
            );
          })}
        </div>
        <div className="hidden lg:flex items-center gap-2 pr-2 text-xs text-[#7D8898] whitespace-nowrap shrink-0">
          <span>MenuGroup: SURVEYPRO</span>
          <span aria-hidden="true">·</span>
          <span>UTM {config.utmZone}{config.hemisphere}</span>
        </div>
      </div>

      {/* Ribbon Panels Row */}
      <div className="flex items-stretch gap-0 overflow-x-auto bg-[#262C35] px-2 py-2 min-h-[112px]">
        {currentTab.panels.map((panel, pIdx) => {
          const panelButtons = panel.buttonIds
            .map((id) => BUTTON_BY_ID[id])
            .filter(Boolean);

          const largeButtons = panelButtons.filter((b) => b.size === 'large');
          const smallButtons = panelButtons.filter((b) => b.size === 'small');

          return (
            <div
              key={panel.id}
              className={`flex flex-col justify-between px-2.5 shrink-0 ${
                pIdx < currentTab.panels.length - 1 ? 'border-r border-[#353D4A]' : ''
              }`}
            >
              <div className="flex items-start gap-1">
                {largeButtons.map((btn) => {
                  const icon = renderIconSet(btn);
                  const isSelected = selectedButton.id === btn.id;
                  const alias = getEffectiveAlias(btn, config);
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      title={`${btn.label} (${btn.command} / ${alias}) — ${btn.tooltip}`}
                      onClick={() => onSelectButton(btn)}
                      className={`group flex flex-col items-center justify-start w-[70px] min-h-[78px] px-1.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#2F7CF6]/18 border-[#2F7CF6] text-white'
                          : 'bg-transparent border-transparent text-[#DCE2EB] hover:bg-[#313946] hover:border-[#424C5C]'
                      }`}
                    >
                      <img
                        src={icon.dataUrl32}
                        alt={btn.label}
                        width={32}
                        height={32}
                        className="w-8 h-8 mb-1.5 shrink-0 select-none"
                        draggable={false}
                      />
                      <span className="text-[11px] leading-[1.18] text-center font-medium line-clamp-2">
                        {btn.shortLabel.replace(/\n/g, ' ')}
                      </span>
                    </button>
                  );
                })}

                {smallButtons.length > 0 && (
                  <div className="flex flex-col justify-center gap-1 py-0.5 pl-0.5">
                    {smallButtons.map((btn) => {
                      const icon = renderIconSet(btn);
                      const isSelected = selectedButton.id === btn.id;
                      const alias = getEffectiveAlias(btn, config);
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          title={`${btn.label} (${btn.command} / ${alias}) — ${btn.tooltip}`}
                          onClick={() => onSelectButton(btn)}
                          className={`flex items-center gap-2 px-2 py-1 rounded border text-left whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#2F7CF6]/18 border-[#2F7CF6] text-white'
                              : 'bg-transparent border-transparent text-[#DCE2EB] hover:bg-[#313946] hover:border-[#424C5C]'
                          }`}
                        >
                          <img
                            src={icon.dataUrl16}
                            alt={btn.label}
                            width={16}
                            height={16}
                            className="w-4 h-4 shrink-0 select-none"
                            draggable={false}
                          />
                          <span className="text-[11px] font-medium">
                            {btn.shortLabel.replace(/\n/g, ' ')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Panel Footer Caption */}
              <div className="text-center pt-1.5 text-[11px] text-[#8E99A8] font-medium select-none">
                {panel.title}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
