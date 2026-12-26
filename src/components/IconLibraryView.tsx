import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { SURVEY_BUTTONS } from '../data/catalog';
import { IconCategory } from '../types/surveypro';
import { renderIconSet } from '../generators/iconEngine';
import { downloadBlobFile } from '../generators/packageBuilder';

const CATEGORIES: Array<'All' | IconCategory> = ['All', 'Coordinate', 'Survey', 'Road', 'Export'];

export const IconLibraryView: React.FC = () => {
  const [category, setCategory] = useState<'All' | IconCategory>('All');
  const [backdrop, setBackdrop] = useState<'dark' | 'light'>('dark');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SURVEY_BUTTONS.filter((b) => {
      if (category !== 'All' && b.iconCategory !== category) return false;
      if (!q) return true;
      return (
        b.label.toLowerCase().includes(q) ||
        b.iconKey.toLowerCase().includes(q) ||
        b.command.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2E3540] pb-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#1F242B] border border-[#2E3540]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                category === cat ? 'bg-[#2F7CF6] text-white' : 'text-[#9AA5B4] hover:text-white'
              }`}
            >
              {cat === 'All' ? `All (${SURVEY_BUTTONS.length})` : `${cat}/`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7D8898] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter icons..."
              className="pl-8 pr-3 py-1.5 w-48 rounded-md border border-[#2E3540] bg-[#1F242B] text-xs text-white placeholder-[#7D8898] focus:border-[#2F7CF6] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#1F242B] border border-[#2E3540]">
            {(['dark', 'light'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBackdrop(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                  backdrop === mode ? 'bg-[#313946] text-white' : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                {mode === 'dark' ? 'Dark CAD' : 'Light CAD'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Icon Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-[#2E3540] bg-[#1F242B] p-10 text-center text-sm text-[#8E99A8]">
          No icons matched your filter. Try clearing the search box.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filtered.map((btn) => {
            const set = renderIconSet(btn);
            return (
              <div
                key={btn.id}
                className="rounded-lg border border-[#2E3540] bg-[#1F242B] p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#7D8898] truncate">
                      Icons/{btn.iconCategory}
                    </div>
                    <h3 className="text-sm font-medium text-white truncate mt-0.5">
                      {btn.label}
                    </h3>
                    <div className="font-mono text-[11px] text-[#8E99A8] truncate mt-0.5">
                      {btn.iconKey}
                    </div>
                  </div>
                </div>

                {/* Actual 32x32 and 16x16 PNG previews */}
                <div
                  className={`rounded-md px-3 py-3 flex items-center justify-around border ${
                    backdrop === 'dark'
                      ? 'bg-[#262C35] border-[#333B48] text-[#9AA5B4]'
                      : 'bg-[#ECEFF3] border-[#D0D7E2] text-[#475569]'
                  }`}
                >
                  <div className="flex flex-col items-center gap-1">
                    <img src={set.dataUrl32} alt={`${btn.label} 32px`} width={32} height={32} className="w-8 h-8" />
                    <span className="font-mono text-[10px] tabular-nums">32×32</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <img src={set.dataUrl16} alt={`${btn.label} 16px`} width={16} height={16} className="w-4 h-4" />
                    <span className="font-mono text-[10px] tabular-nums">16×16</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-[#2A313C]">
                  <span className="font-mono text-[11px] text-[#7D8898] tabular-nums">
                    {(set.bytes16.byteLength + set.bytes32.byteLength)} B
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => downloadBlobFile(`${btn.iconKey}_16.png`, set.bytes16, 'image/png')}
                      className="flex items-center gap-1 text-[#9AA5B4] hover:text-white cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> 16
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadBlobFile(`${btn.iconKey}_32.png`, set.bytes32, 'image/png')}
                      className="flex items-center gap-1 text-[#5DA0FF] hover:text-white cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> 32
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
