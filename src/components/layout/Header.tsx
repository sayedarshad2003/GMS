import React from 'react';
import { useGit } from '../../context/GitContext';
import {
  GitBranch,
  ArrowDownCircle,
  ArrowUpCircle,
  RefreshCw,
  Terminal,
  CheckCircle2,
  AlertCircle,
  FolderGit2,
  GitPullRequest,
  Loader2,
} from 'lucide-react';
import { gitApi } from '../../api/gitApi';

export const Header: React.FC = () => {
  const {
    repo,
    status,
    isRefreshing,
    isOperating,
    operatingMessage,
    refresh,
    executeWithLock,
    setIsPullModalOpen,
    setIsPushModalOpen,
    setIsCommitModalOpen,
    toggleConsole,
    isConsoleOpen,
    setActivePage,
  } = useGit();

  const handleFetch = async () => {
    await executeWithLock('Fetch', async () => {
      return await gitApi.fetch();
    }, 'Fetched latest references from remotes.');
  };

  const branch = status?.currentBranch || repo?.currentBranch || 'main';
  const ahead = status?.ahead ?? repo?.ahead ?? 0;
  const behind = status?.behind ?? repo?.behind ?? 0;
  const isClean = status?.isClean ?? repo?.isClean ?? true;
  const changedCount = (status?.unstagedCount ?? 0) + (status?.stagedCount ?? 0);
  const stagedCount = status?.stagedCount ?? repo?.stagedFilesCount ?? 0;

  return (
    <header className="h-14 border-b border-neutral-800 bg-neutral-900/90 backdrop-blur-md px-4 flex items-center justify-between gap-4 sticky top-0 z-30 select-none">
      {/* Left Zone: Repository & Current Branch */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-neutral-800 border border-neutral-700/60 flex items-center justify-center text-neutral-300">
            <FolderGit2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-neutral-100 truncate max-w-[180px] md:max-w-xs">
                {repo?.name || 'No Repository'}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-neutral-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Connected</span>
              </span>
            </div>
            {repo?.path && (
              <span className="text-[11px] font-mono text-neutral-500 truncate max-w-[200px] md:max-w-md hidden md:inline">
                {repo.path}
              </span>
            )}
          </div>
        </div>

        {/* Branch pill button */}
        <button
          onClick={() => setActivePage('branches')}
          title="Switch branch"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-800/80 hover:bg-neutral-800 border border-neutral-700/60 text-xs font-mono text-neutral-200 transition-colors shrink-0"
        >
          <GitBranch className="w-3.5 h-3.5 text-sky-400" />
          <span className="font-medium truncate max-w-[120px]">{branch}</span>
        </button>
      </div>

      {/* Middle Zone: Status Badges */}
      <div className="hidden lg:flex items-center gap-4 text-xs font-mono">
        {/* Working tree state */}
        <div className="flex items-center gap-1.5">
          {isClean ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Clean</span>
            </span>
          ) : (
            <button
              onClick={() => setActivePage('changes')}
              className="inline-flex items-center gap-1 text-amber-400 hover:underline cursor-pointer"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span className="tabular-nums font-semibold">{changedCount}</span>
              <span>Changes</span>
            </button>
          )}
        </div>

        {/* Ahead / Behind */}
        <div className="flex items-center gap-2 text-neutral-400">
          <span
            className={`inline-flex items-center gap-1 tabular-nums ${ahead > 0 ? 'text-sky-400 font-semibold' : 'text-neutral-500'}`}
            title={`${ahead} commit(s) ahead of remote`}
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            <span>{ahead}</span>
            <span className="text-[10px] uppercase">ahead</span>
          </span>
          <span className="text-neutral-700">·</span>
          <span
            className={`inline-flex items-center gap-1 tabular-nums ${behind > 0 ? 'text-amber-400 font-semibold' : 'text-neutral-500'}`}
            title={`${behind} commit(s) behind remote`}
          >
            <ArrowDownCircle className="w-3.5 h-3.5" />
            <span>{behind}</span>
            <span className="text-[10px] uppercase">behind</span>
          </span>
        </div>
      </div>

      {/* Right Zone: Global Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Operation banner if active */}
        {isOperating && (
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded bg-sky-950/70 border border-sky-800/80 text-xs text-sky-200 animate-pulse">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
            <span>{operatingMessage || 'Running Git...'}</span>
          </div>
        )}

        {/* Fetch Button */}
        <button
          onClick={handleFetch}
          disabled={isOperating}
          title="Fetch latest from remote"
          className="px-2.5 py-1.5 text-xs font-medium text-neutral-300 bg-neutral-800 hover:bg-neutral-750 hover:text-white border border-neutral-700/60 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isOperating && operatingMessage?.includes('Fetch') ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Fetch</span>
        </button>

        {/* Pull Button */}
        <button
          onClick={() => setIsPullModalOpen(true)}
          disabled={isOperating}
          title="Pull changes from remote"
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 border ${
            behind > 0
              ? 'bg-amber-500/10 text-amber-300 border-amber-500/40 hover:bg-amber-500/20'
              : 'bg-neutral-800 text-neutral-200 border-neutral-700/60 hover:bg-neutral-700 hover:text-white'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <ArrowDownCircle className="w-3.5 h-3.5 text-amber-400" />
          <span>Pull</span>
          {behind > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-amber-500/30 text-[10px] font-mono tabular-nums font-bold">
              {behind}
            </span>
          )}
        </button>

        {/* Push Button */}
        <button
          onClick={() => setIsPushModalOpen(true)}
          disabled={isOperating || ahead === 0}
          title={ahead > 0 ? `Push ${ahead} commit(s) to remote` : 'No local commits to push'}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 border ${
            ahead > 0
              ? 'bg-sky-600 text-white border-sky-500 hover:bg-sky-500 shadow-sm shadow-sky-950'
              : 'bg-neutral-800/60 text-neutral-400 border-neutral-800 cursor-not-allowed'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <ArrowUpCircle className="w-3.5 h-3.5" />
          <span>Push</span>
          {ahead > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-sky-800/80 text-[10px] font-mono tabular-nums font-bold">
              {ahead}
            </span>
          )}
        </button>

        {/* Staged Changes Quick Commit Button */}
        {stagedCount > 0 && (
          <button
            onClick={() => setIsCommitModalOpen(true)}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-700/60 rounded-md transition-colors"
          >
            <GitPullRequest className="w-3.5 h-3.5 text-emerald-400" />
            <span>Commit ({stagedCount})</span>
          </button>
        )}

        {/* Refresh State */}
        <button
          onClick={() => refresh()}
          disabled={isRefreshing || isOperating}
          aria-label="Refresh repository state"
          title="Refresh Git status"
          className="p-1.5 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-md transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>

        {/* Operation Console Toggle */}
        <button
          onClick={toggleConsole}
          aria-label="Toggle Git Operation Console"
          title="Toggle Git Operation Log Console"
          className={`p-1.5 rounded-md border transition-colors flex items-center gap-1.5 text-xs font-mono ${
            isConsoleOpen
              ? 'bg-neutral-800 border-sky-500/50 text-sky-400'
              : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span className="hidden xl:inline text-[11px]">Console</span>
        </button>
      </div>
    </header>
  );
};
