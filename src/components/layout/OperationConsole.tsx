import React, { useState } from 'react';
import { useGit } from '../../context/GitContext';
import {
  Terminal,
  Trash2,
  X,
  ChevronDown,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
} from 'lucide-react';

export const OperationConsole: React.FC = () => {
  const { isConsoleOpen, setIsConsoleOpen, operationLogs, clearLogs } = useGit();
  const [filterQuery, setFilterQuery] = useState('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  if (!isConsoleOpen) return null;

  const filteredLogs = operationLogs.filter((log) => {
    if (!filterQuery) return true;
    const q = filterQuery.toLowerCase();
    return (
      log.command.toLowerCase().includes(q) ||
      log.output.toLowerCase().includes(q) ||
      (log.error && log.error.toLowerCase().includes(q))
    );
  });

  return (
    <div className="h-64 border-t border-neutral-800 bg-neutral-950 flex flex-col shrink-0 select-text z-40">
      {/* Console Header */}
      <div className="h-9 px-4 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-sky-400" />
          <span className="text-xs font-semibold text-neutral-200">Git Operation Log</span>
          <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
            ({filteredLogs.length} events)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Search filter */}
          <div className="relative">
            <Search className="w-3 h-3 text-neutral-500 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter logs..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="pl-6 pr-2 py-0.5 text-[11px] bg-neutral-950 border border-neutral-800 rounded text-neutral-200 placeholder:text-neutral-600 focus:outline-hidden focus:border-sky-500/50 w-36 lg:w-48"
            />
          </div>

          <button
            onClick={clearLogs}
            title="Clear logs"
            className="p-1 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setIsConsoleOpen(false)}
            title="Close console"
            className="p-1 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Console Content */}
      <div className="flex-1 overflow-y-auto p-2 font-mono text-xs space-y-1.5 bg-neutral-950">
        {filteredLogs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-neutral-500 text-xs">
            No Git operations recorded yet.
          </div>
        ) : (
          filteredLogs.map((log) => {
            const isExpanded = expandedLogId === log.id;
            return (
              <div
                key={log.id}
                className="rounded border border-neutral-850 bg-neutral-900/60 overflow-hidden"
              >
                <div
                  onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                  className="px-2.5 py-1.5 flex items-center justify-between gap-3 hover:bg-neutral-850/60 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {log.success ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="text-sky-300 font-semibold truncate">{log.command}</span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-neutral-400 shrink-0 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-neutral-400" />
                      <span>{log.durationMs}ms</span>
                    </span>
                    <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-neutral-400 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </div>

                {/* Expanded Output */}
                {isExpanded && (
                  <div className="p-3 bg-neutral-950 border-t border-neutral-850 text-neutral-300 overflow-x-auto select-text">
                    <div className="text-[11px] text-neutral-400 mb-1 flex items-center gap-3">
                      <span>Working Dir: {log.repoPath}</span>
                      <span>Exit Code: {log.exitCode ?? 0}</span>
                    </div>
                    {log.output ? (
                      <pre className="whitespace-pre-wrap leading-relaxed text-[11px] text-neutral-200">
                        {log.output}
                      </pre>
                    ) : (
                      <span className="text-neutral-600 italic">No output produced.</span>
                    )}
                    {log.error && (
                      <div className="mt-2 text-rose-400 text-[11px] whitespace-pre-wrap">
                        Error: {log.error}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
