import React, { useMemo } from 'react';
import { FileCode, Plus, Minus, Check, ArrowRight } from 'lucide-react';

interface DiffViewerProps {
  diffText: string;
  filePath: string;
  staged?: boolean;
  onToggleStage?: () => void;
  isLoading?: boolean;
}

interface DiffLine {
  type: 'add' | 'delete' | 'context' | 'header' | 'meta';
  oldLineNumber?: number;
  newLineNumber?: number;
  content: string;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  diffText,
  filePath,
  staged,
  onToggleStage,
  isLoading,
}) => {
  const parsedLines = useMemo(() => {
    if (!diffText) return [];

    const lines = diffText.split('\n');
    const result: DiffLine[] = [];

    let oldLine = 0;
    let newLine = 0;

    for (const line of lines) {
      if (line.startsWith('diff --git') || line.startsWith('index ') || line.startsWith('--- ') || line.startsWith('+++ ')) {
        result.push({ type: 'meta', content: line });
        continue;
      }

      if (line.startsWith('@@')) {
        const hunkMatch = line.match(/@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/);
        if (hunkMatch) {
          oldLine = parseInt(hunkMatch[1], 10);
          newLine = parseInt(hunkMatch[2], 10);
        }
        result.push({ type: 'header', content: line });
        continue;
      }

      if (line.startsWith('+')) {
        result.push({
          type: 'add',
          newLineNumber: newLine++,
          content: line.substring(1),
        });
      } else if (line.startsWith('-')) {
        result.push({
          type: 'delete',
          oldLineNumber: oldLine++,
          content: line.substring(1),
        });
      } else {
        result.push({
          type: 'context',
          oldLineNumber: oldLine++,
          newLineNumber: newLine++,
          content: line.startsWith(' ') ? line.substring(1) : line,
        });
      }
    }

    return result;
  }, [diffText]);

  const stats = useMemo(() => {
    let additions = 0;
    let deletions = 0;
    parsedLines.forEach((l) => {
      if (l.type === 'add') additions++;
      if (l.type === 'delete') deletions++;
    });
    return { additions, deletions };
  }, [parsedLines]);

  return (
    <div className="flex flex-col h-full bg-neutral-950 border border-neutral-800 rounded-lg overflow-hidden font-mono text-xs">
      {/* Diff Header */}
      <div className="h-10 px-4 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="font-semibold text-neutral-200 truncate">{filePath}</span>
          <span
            className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
              staged
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
            }`}
          >
            {staged ? 'Staged' : 'Working Tree'}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Additions / Deletions count */}
          <div className="flex items-center gap-2 tabular-nums text-xs">
            <span className="text-emerald-400 font-semibold">+{stats.additions}</span>
            <span className="text-rose-400 font-semibold">-{stats.deletions}</span>
          </div>

          {onToggleStage && (
            <button
              onClick={onToggleStage}
              disabled={isLoading}
              className={`px-2.5 py-1 rounded text-xs font-sans font-medium flex items-center gap-1.5 border transition-colors ${
                staged
                  ? 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-750'
                  : 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500 shadow-sm'
              }`}
            >
              {staged ? (
                <>
                  <Minus className="w-3.5 h-3.5" />
                  <span>Unstage File</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Stage File</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Diff Lines Body */}
      <div className="flex-1 overflow-auto bg-neutral-950 p-1 select-text">
        {isLoading ? (
          <div className="p-8 text-center text-neutral-500 font-sans">
            Loading unified diff...
          </div>
        ) : parsedLines.length === 0 ? (
          <div className="p-8 text-center text-neutral-500 font-sans">
            No changes detected for this file or file is binary/empty.
          </div>
        ) : (
          <table className="w-full border-collapse">
            <tbody>
              {parsedLines.map((line, idx) => {
                if (line.type === 'meta') {
                  return (
                    <tr key={idx} className="text-neutral-500 select-none text-[11px]">
                      <td colSpan={3} className="px-3 py-0.5">
                        {line.content}
                      </td>
                    </tr>
                  );
                }

                if (line.type === 'header') {
                  return (
                    <tr
                      key={idx}
                      className="bg-sky-950/40 text-sky-400 border-y border-sky-900/30 font-semibold text-[11px]"
                    >
                      <td colSpan={3} className="px-3 py-1 font-mono">
                        {line.content}
                      </td>
                    </tr>
                  );
                }

                const isAdd = line.type === 'add';
                const isDel = line.type === 'delete';

                return (
                  <tr
                    key={idx}
                    className={`leading-relaxed group ${
                      isAdd
                        ? 'bg-emerald-950/40 text-emerald-200'
                        : isDel
                        ? 'bg-rose-950/40 text-rose-200'
                        : 'text-neutral-300 hover:bg-neutral-900/50'
                    }`}
                  >
                    {/* Old line number */}
                    <td className="w-10 select-none text-right pr-2 text-neutral-600 font-mono text-[11px] tabular-nums">
                      {line.oldLineNumber ?? ''}
                    </td>

                    {/* New line number */}
                    <td className="w-10 select-none text-right pr-2 text-neutral-600 font-mono text-[11px] tabular-nums border-r border-neutral-850">
                      {line.newLineNumber ?? ''}
                    </td>

                    {/* Content */}
                    <td className="pl-3 pr-4 whitespace-pre font-mono text-[12px]">
                      <span className="select-none font-bold inline-block w-4">
                        {isAdd ? '+' : isDel ? '-' : ' '}
                      </span>
                      <span>{line.content}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
