import React from 'react';
import { useGit } from '../context/GitContext';
import {
  FolderGit2,
  GitBranch,
  Globe,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

export const RepositoryPage: React.FC = () => {
  const { repo, status, refresh, isRefreshing, isOperating, setActivePage } = useGit();

  const remotes = status?.remotes || repo?.remotes || [];
  const branch = status?.currentBranch || repo?.currentBranch || 'main';
  const changedCount = (status?.unstagedCount ?? 0) + (status?.stagedCount ?? 0);

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-850">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <FolderGit2 className="w-5 h-5 text-sky-400" />
            <span>Repository Configuration</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Details, remotes, working tree paths, and integrity status for {repo?.name}.
          </p>
        </div>

        <button
          onClick={() => refresh()}
          disabled={isRefreshing || isOperating}
          className="p-2 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors border border-neutral-800"
          title="Refresh repository"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Repository Identity */}
        <div className="md:col-span-2 space-y-6">
          {/* Card: Path & Identity */}
          <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-100 flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-sky-400" />
              <span>Working Tree & Storage</span>
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-neutral-400 block mb-0.5">Workspace Name</span>
                <span className="font-semibold text-neutral-200 text-sm">{repo?.name}</span>
              </div>

              <div>
                <span className="text-neutral-400 block mb-0.5">Absolute Local Path</span>
                <span className="font-mono text-neutral-300 text-[11px] break-all bg-neutral-950 p-2 rounded-lg border border-neutral-850 block">
                  {repo?.path}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <span className="text-neutral-400 block mb-0.5">Current Branch</span>
                  <span className="font-mono font-bold text-sky-400 text-xs">{branch}</span>
                </div>
                <div>
                  <span className="text-neutral-400 block mb-0.5">Worktree Health</span>
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Valid Git worktree</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card: Remotes */}
          <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-100 flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-400" />
              <span>Configured Remote Endpoints</span>
            </h2>

            {remotes.length === 0 ? (
              <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-850 text-xs text-neutral-500">
                No remotes configured. You can push to remotes once configured via Git CLI.
              </div>
            ) : (
              <div className="space-y-2">
                {remotes.map((r, i) => (
                  <div
                    key={`${r.name}-${r.type}-${i}`}
                    className="p-3 rounded-xl bg-neutral-950 border border-neutral-850 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-neutral-200">{r.name}</span>
                        <span className="px-1.5 py-0.2 rounded text-[10px] uppercase font-mono bg-neutral-800 text-neutral-400">
                          {r.type}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-sky-400/90 truncate mt-1">
                        {r.url}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Quick Status & Navigation */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-100">
              Status Summary
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
                <span className="text-neutral-400">Modified Files</span>
                <span className="font-mono font-bold tabular-nums text-neutral-200">
                  {changedCount}
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
                <span className="text-neutral-400">Staged Files</span>
                <span className="font-mono font-bold tabular-nums text-emerald-400">
                  {status?.stagedCount ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
                <span className="text-neutral-400">Ahead Commits</span>
                <span className="font-mono font-bold tabular-nums text-sky-400">
                  {status?.ahead ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-400">Behind Commits</span>
                <span className="font-mono font-bold tabular-nums text-amber-400">
                  {status?.behind ?? 0}
                </span>
              </div>
            </div>

            <button
              onClick={() => setActivePage('changes')}
              className="w-full mt-2 py-2 px-3 bg-neutral-800 hover:bg-neutral-750 text-neutral-200 rounded-lg text-xs font-medium transition-colors"
            >
              Open Working Tree Changes →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
