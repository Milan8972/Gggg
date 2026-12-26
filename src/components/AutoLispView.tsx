import React, { useMemo, useState } from 'react';
import { Copy, Check, Download, FileCode } from 'lucide-react';
import { GeneratedFile, SurveyProConfig } from '../types/surveypro';
import { checkLispParenBalance } from '../generators/lispModules';
import { downloadBlobFile } from '../generators/packageBuilder';

interface AutoLispViewProps {
  files: GeneratedFile[];
  config: SurveyProConfig;
  initialFilePath?: string;
}

function formatBytes(b: number): string {
  return b < 1024 ? `${b} B` : `${(b / 1024).toFixed(1)} KB`;
}

export const AutoLispView: React.FC<AutoLispViewProps> = ({ files, initialFilePath }) => {
  const textFiles = useMemo(
    () =>
      files.filter(
        (f) => typeof f.content === 'string' && f.kind !== 'png' && f.kind !== 'pdf' && f.kind !== 'cuix',
      ),
    [files],
  );

  const [selectedPath, setSelectedPath] = useState<string>(
    initialFilePath && textFiles.some((f) => f.path === initialFilePath)
      ? initialFilePath
      : 'SurveyPro_Main.lsp',
  );
  const [copied, setCopied] = useState(false);

  const activeFile = useMemo(
    () => textFiles.find((f) => f.path === selectedPath) ?? textFiles[0],
    [textFiles, selectedPath],
  );

  const codeText = typeof activeFile?.content === 'string' ? activeFile.content : '';
  const lineCount = codeText.split('\n').length;
  const lispBalance = activeFile?.kind === 'lsp' ? checkLispParenBalance(codeText) : null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(codeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = async () => {
    if (!activeFile) return;
    const baseName = activeFile.path.split('/').pop() || 'file.txt';
    await downloadBlobFile(baseName, codeText, 'text/plain;charset=utf-8');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* File List Sidebar */}
      <aside className="lg:col-span-4 xl:col-span-3 rounded-lg border border-[#2E3540] bg-[#1F242B] p-3 flex flex-col gap-1">
        <div className="px-2 py-1.5 text-xs font-medium text-[#8E99A8] border-b border-[#2E3540] mb-1">
          Source & Installer Files ({textFiles.length})
        </div>
        <div className="space-y-0.5 max-h-[640px] overflow-y-auto pr-1">
          {textFiles.map((f) => {
            const active = activeFile?.path === f.path;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => setSelectedPath(f.path)}
                className={`w-full text-left px-2.5 py-2 rounded-md flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2F7CF6]/18 text-white'
                    : 'text-[#C6D0DE] hover:bg-[#272E38]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileCode className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#5DA0FF]' : 'text-[#7D8898]'}`} />
                  <span className="font-mono text-xs truncate">{f.path}</span>
                </span>
                <span className="font-mono text-[11px] text-[#7D8898] tabular-nums shrink-0">
                  {formatBytes(f.sizeBytes)}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Code Viewer */}
      <div className="lg:col-span-8 xl:col-span-9 rounded-lg border border-[#2E3540] bg-[#14171B] overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#2E3540] bg-[#1F242B]">
          <div className="min-w-0">
            <h2 className="font-mono text-sm font-medium text-white truncate">
              {activeFile?.path}
            </h2>
            <p className="text-xs text-[#8E99A8] mt-0.5 flex flex-wrap items-center gap-2">
              <span className="tabular-nums">{lineCount} lines</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatBytes(activeFile?.sizeBytes ?? 0)}</span>
              {lispBalance && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={lispBalance.balanced ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                    {lispBalance.balanced ? 'Parentheses balanced' : `Unbalanced depth ${lispBalance.depth}`}
                  </span>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#353E4B] bg-[#262C35] text-xs font-medium text-[#E6E9EE] hover:bg-[#313946] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2F7CF6] text-xs font-medium text-white hover:bg-[#2569D9] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download File
            </button>
          </div>
        </div>

        <div className="overflow-auto max-h-[620px] p-4">
          <pre className="font-mono text-[12px] leading-[1.6] text-[#D7DFEA] tabular-nums">
            {codeText.split('\n').map((line, i) => {
              const trimmed = line.trimStart();
              const isComment = trimmed.startsWith(';') || trimmed.startsWith('#') || trimmed.startsWith('//');
              const isDefun = trimmed.startsWith('(defun ');
              return (
                <div key={i} className="flex">
                  <span className="select-none w-10 pr-3 text-right text-[#515C6C] shrink-0">
                    {i + 1}
                  </span>
                  <span
                    className={
                      isComment
                        ? 'text-[#6E8098]'
                        : isDefun
                        ? 'text-[#7AB3FF] font-medium'
                        : 'text-[#D7DFEA]'
                    }
                  >
                    {line || ' '}
                  </span>
                </div>
              );
            })}
          </pre>
        </div>
      </div>
    </div>
  );
};
