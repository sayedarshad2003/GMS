import React, { useEffect, useState } from 'react';
import { useGit } from '../context/GitContext';
import { gitApi } from '../api/gitApi';
import { CommitSummary } from '../types/git';
import {
  GitBranch,
  FileCode2,
  ArrowUpCircle,
  ArrowDownCircle,
  RefreshCw,
  GitCommit,
  GitPullRequest,
  CheckCircle2,
  AlertCircle,
  FolderGit2,
  ExternalLink,
  ChevronRight,
  Clock,
  User,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const {
    repo,
    status,
    setActivePage,
    setSelectedCommitHash,
    setIsPullModalOpen,
    setIsPushModalOpen,
    setIsCommitModalOpen,
    executeWithLock,
    isOperating,
  } = useGit();

  const [recentCommits, setRecentCommits] = useState<CommitSummary[]>([]);
  const [loadingCommits, setLoadingCommits] = useState(false);

  const branch = status?.currentBranch || repo?.currentBranch || 'main';
  const ahead = status?.ahead ?? repo?.ahead ?? 0;
  const behind = status?.behind ?? repo?.behind ?? 0;
  const changedCount = (status?.unstagedCount ?? 0) + (status?.stagedCount ?? 0);
  const stagedCount = status?.stagedCount ?? repo?.stagedFilesCount ?? 0;
  const isClean = status?.isClean ?? repo?.isClean ?? true;
  const remotes = status?.remotes || repo?.remotes || [];
  const originRemote = remotes.find((r) => r.name === 'origin') || remotes[0];

  useEffect(() => {
    if (repo?.isGitRepo) {
      setLoadingCommits(true);
      gitApi
        .getCommits(5, 0)
        .then((res) => setRecentCommits(res))
        .catch(() => {})
        .finally(() => setLoadingCommits(false));
    }
  }, [repo?.path, repo?.isGitRepo, status?.lastCommit?.hash]);

  const handleFetch = async () => {
    await executeWithLock('Fetch', async () => {
      return await gitApi.fetch();
    }, 'Fetched latest commits and refs.');
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-neutral-850">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <span>Repository Dashboard</span>
            <span className="text-xs font-normal text-neutral-400 font-mono">
              / {repo?.name || 'Workspace'}
            </span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Visual inspection and management for working tree, branches, and remote synchronization.
          </p>
        </div>

        {/* Quick Action Buttons Deck */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleFetch}
            disabled={isOperating}
            className="px-3 py-1.5 text-xs font-medium text-neutral-300 bg-neutral-900 hover:bg-neutral-800 hover:text-white border border-neutral-800 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Fetch</span>
          </button>

          <button
            onClick={() => setIsPullModalOpen(true)}
            disabled={isOperating}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700/80 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <ArrowDownCircle className="w-3.5 h-3.5 text-amber-400" />
            <span>Pull Changes</span>
            {behind > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono tabular-nums">
                {behind}
              </span>
            )}
          </button>

          {stagedCount > 0 ? (
            <button
              onClick={() => setIsCommitModalOpen(true)}
              disabled={isOperating}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <GitPullRequest className="w-3.5 h-3.5" />
              <span>Commit ({stagedCount})</span>
            </button>
          ) : (
            <button
              onClick={() => setActivePage('changes')}
              className="px-3.5 py-1.5 text-xs font-medium text-neutral-300 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <FileCode2 className="w-3.5 h-3.5 text-amber-400" />
              <span>View Changes ({changedCount})</span>
            </button>
          )}

          <button
            onClick={() => setIsPushModalOpen(true)}
            disabled={isOperating || ahead === 0}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            <span>Push Changes</span>
            {ahead > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-sky-800 text-[10px] font-mono tabular-nums">
                {ahead}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 4 Primary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Current Branch */}
        <div
          onClick={() => setActivePage('branches')}
          className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 transition-colors cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span className="font-medium">Current Branch</span>
            <GitBranch className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
          </div>
          <div>
            <div className="text-base font-bold font-mono text-neutral-100 truncate">
              {branch}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1 flex items-center gap-1">
              <span>Switch or manage branches</span>
              <ChevronRight className="w-3 h-3 text-neutral-400 group-hover:translate-x-0.5 transition-transform" />
            </p>
          </div>
        </div>

        {/* Card 2: Local Changes */}
        <div
          onClick={() => setActivePage('changes')}
          className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 transition-colors cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span className="font-medium">Local Changes</span>
            <FileCode2 className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-100">
                {changedCount}
              </span>
              <span className="text-xs text-neutral-400">
                ({stagedCount} staged)
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              {isClean ? 'Working tree clean' : 'Uncommitted file modifications'}
            </p>
          </div>
        </div>

        {/* Card 3: Commits Ahead */}
        <div
          onClick={() => {
            if (ahead > 0) setIsPushModalOpen(true);
          }}
          className={`p-4 rounded-xl bg-neutral-900 border border-neutral-800 transition-colors flex flex-col justify-between ${
            ahead > 0 ? 'hover:border-sky-500/50 cursor-pointer group' : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span className="font-medium">Commits Ahead</span>
            <ArrowUpCircle className="w-4 h-4 text-sky-400" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums text-sky-400">
              {ahead}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              {ahead > 0 ? 'Ready to push to remote' : 'Up to date with origin'}
            </p>
          </div>
        </div>

        {/* Card 4: Commits Behind */}
        <div
          onClick={() => {
            if (behind > 0) setIsPullModalOpen(true);
          }}
          className={`p-4 rounded-xl bg-neutral-900 border border-neutral-800 transition-colors flex flex-col justify-between ${
            behind > 0 ? 'hover:border-amber-500/50 cursor-pointer group' : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span className="font-medium">Commits Behind</span>
            <ArrowDownCircle className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-400">
              {behind}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">
              {behind > 0 ? 'Remote commits ready to pull' : 'No new remote commits'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Repository Details & Latest Commit */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Repository Info */}
        <div className="lg:col-span-1 p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
            <h2 className="text-sm font-semibold text-neutral-100 flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-sky-400" />
              <span>Repository Details</span>
            </h2>
            <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full">
              Git Worktree
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-neutral-400 block mb-0.5">Name</span>
              <span className="font-semibold text-neutral-200">{repo?.name}</span>
            </div>

            <div>
              <span className="text-neutral-400 block mb-0.5">Absolute Path</span>
              <span className="font-mono text-neutral-300 break-all text-[11px] bg-neutral-950 p-1.5 rounded block border border-neutral-850">
                {repo?.path}
              </span>
            </div>

            <div>
              <span className="text-neutral-400 block mb-0.5">Remote URL</span>
              {originRemote ? (
                <span className="font-mono text-sky-300 text-[11px] break-all">
                  {originRemote.name} → {originRemote.url}
                </span>
              ) : (
                <span className="text-neutral-400 italic">No remote configured</span>
              )}
            </div>

            <div>
              <span className="text-neutral-400 block mb-0.5">Working Tree Status</span>
              <div className="flex items-center gap-1.5">
                {isClean ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Working tree clean</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{changedCount} uncommitted files</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Latest Commit & Recent Feed */}
        <div className="lg:col-span-2 space-y-6">
          {/* Latest Commit Hero Box */}
          {status?.lastCommit || repo?.lastCommit ? (
            (() => {
              const last = status?.lastCommit || repo?.lastCommit!;
              return (
                <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3">
                  <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                    <div className="flex items-center gap-2">
                      <GitCommit className="w-4 h-4 text-sky-400" />
                      <span className="text-sm font-semibold text-neutral-100">
                        Latest Commit
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedCommitHash(last.hash);
                        setActivePage('commits');
                      }}
                      className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium"
                    >
                      <span>View Commit Diff</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-sm font-medium text-neutral-100 leading-relaxed font-sans">
                    {last.message}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-400 pt-1">
                    <span className="font-mono bg-neutral-800 px-2 py-0.5 rounded text-neutral-300">
                      {last.shortHash}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-neutral-400" />
                      <span className="text-neutral-300">{last.author}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{last.relativeDate}</span>
                    </span>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 text-center text-xs text-neutral-400">
              No commit history found in this repository.
            </div>
          )}

          {/* Recent Commits List */}
          <div className="rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">
                Recent Commits
              </span>
              <button
                onClick={() => setActivePage('commits')}
                className="text-xs text-sky-400 hover:text-sky-300 font-medium"
              >
                View all commits →
              </button>
            </div>

            <div className="divide-y divide-neutral-800/60">
              {loadingCommits ? (
                <div className="p-6 text-center text-xs text-neutral-500">
                  Loading recent commits...
                </div>
              ) : recentCommits.length === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-500">
                  No commits to display.
                </div>
              ) : (
                recentCommits.map((c) => (
                  <div
                    key={c.hash}
                    onClick={() => {
                      setSelectedCommitHash(c.hash);
                      setActivePage('commits');
                    }}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-neutral-850/50 cursor-pointer transition-colors group"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-neutral-200 truncate group-hover:text-sky-300 transition-colors">
                        {c.message}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-neutral-400 font-mono">
                        <span className="text-sky-400/90">{c.shortHash}</span>
                        <span>·</span>
                        <span className="text-neutral-400">{c.author}</span>
                        <span>·</span>
                        <span>{c.relativeDate}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-600 group-hover:text-neutral-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
