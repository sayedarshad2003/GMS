import React, { useEffect, useState } from 'react';
import { useGit } from '../context/GitContext';
import { gitApi } from '../api/gitApi';
import { CommitSummary, CommitDetail } from '../types/git';
import { DiffViewer } from '../components/diff/DiffViewer';
import {
  GitCommit,
  Search,
  User,
  Calendar,
  Copy,
  Check,
  ChevronRight,
  FileCode,
  ArrowLeft,
  RefreshCw,
  GitFork,
  ExternalLink,
} from 'lucide-react';
import { TableRowSkeleton } from '../components/common/Skeleton';

export const CommitsPage: React.FC = () => {
  const { repo, selectedCommitHash, setSelectedCommitHash, addToast } = useGit();
  const [commits, setCommits] = useState<CommitSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [commitDetail, setCommitDetail] = useState<CommitDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [selectedFileForDiff, setSelectedFileForDiff] = useState<string | null>(null);
  const [fileDiff, setFileDiff] = useState<string>('');
  const [loadingDiff, setLoadingDiff] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  const fetchCommits = async () => {
    setIsLoading(true);
    try {
      const data = await gitApi.getCommits(75, 0);
      setCommits(data);
    } catch {
      // Ignored
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCommits();
  }, [repo?.path]);

  // Load commit detail whenever selectedCommitHash changes
  useEffect(() => {
    if (selectedCommitHash) {
      setLoadingDetail(true);
      setSelectedFileForDiff(null);
      setFileDiff('');

      gitApi
        .getCommit(selectedCommitHash)
        .then((detail) => {
          setCommitDetail(detail);
          // If files exist, pre-select the first file to show diff
          if (detail.files && detail.files.length > 0) {
            handleSelectFile(selectedCommitHash, detail.files[0].path);
          } else {
            // Load full commit diff
            loadCommitDiff(selectedCommitHash);
          }
        })
        .catch((err) => {
          addToast({
            type: 'error',
            title: 'Failed to load commit',
            message: err.message,
          });
        })
        .finally(() => setLoadingDetail(false));
    } else {
      setCommitDetail(null);
      setSelectedFileForDiff(null);
      setFileDiff('');
    }
  }, [selectedCommitHash]);

  const loadCommitDiff = async (hash: string, file?: string) => {
    setLoadingDiff(true);
    try {
      const res = await gitApi.getCommitDiff(hash, file);
      setFileDiff(res.diff);
    } catch {
      setFileDiff('');
    } finally {
      setLoadingDiff(false);
    }
  };

  const handleSelectFile = (hash: string, filePath: string) => {
    setSelectedFileForDiff(filePath);
    loadCommitDiff(hash, filePath);
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  const filteredCommits = commits.filter(
    (c) =>
      c.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.hash.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-850">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <GitCommit className="w-5 h-5 text-sky-400" />
            <span>Commit History</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Browse repository commit logs, inspect changed files, and view unified diffs.
          </p>
        </div>

        <button
          onClick={fetchCommits}
          disabled={isLoading}
          className="p-2 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors border border-neutral-800"
          title="Refresh commit history"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Main Layout: Split view if commit selected, full table if not */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Commit List */}
        <div
          className={`${
            selectedCommitHash ? 'lg:col-span-5' : 'lg:col-span-12'
          } space-y-4`}
        >
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search commits by message, author, or hash..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-500 focus:outline-hidden focus:border-sky-500/60 font-mono"
            />
          </div>

          {/* List */}
          <div className="rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden">
            <div className="px-4 py-3 bg-neutral-900/90 border-b border-neutral-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">
                Log ({filteredCommits.length})
              </span>
              <span className="text-[11px] font-mono text-neutral-400">
                Branch: {repo?.currentBranch || 'main'}
              </span>
            </div>

            {isLoading ? (
              <TableRowSkeleton count={6} />
            ) : filteredCommits.length === 0 ? (
              <div className="p-8 text-center text-xs text-neutral-500">
                No commits found.
              </div>
            ) : (
              <div className="divide-y divide-neutral-800/60 max-h-[700px] overflow-y-auto">
                {filteredCommits.map((c) => {
                  const isSelected = selectedCommitHash === c.hash;
                  return (
                    <div
                      key={c.hash}
                      onClick={() => setSelectedCommitHash(c.hash)}
                      className={`p-3.5 transition-colors cursor-pointer group ${
                        isSelected
                          ? 'bg-sky-950/30 border-l-2 border-sky-400'
                          : 'hover:bg-neutral-850/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-semibold leading-snug truncate ${
                              isSelected
                                ? 'text-sky-300'
                                : 'text-neutral-200 group-hover:text-white'
                            }`}
                          >
                            {c.message}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-neutral-400 font-mono">
                            <span className="text-sky-400/90 font-medium">
                              {c.shortHash}
                            </span>
                            <span>·</span>
                            <span>{c.author}</span>
                            <span>·</span>
                            <span>{c.relativeDate}</span>
                          </div>
                        </div>

                        <ChevronRight
                          className={`w-4 h-4 shrink-0 transition-transform ${
                            isSelected
                              ? 'text-sky-400 translate-x-0.5'
                              : 'text-neutral-600 group-hover:text-neutral-400'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Commit Details Drawer / Diff */}
        {selectedCommitHash && (
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
              {/* Detail Header */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-800">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedCommitHash(null)}
                      className="p-1 -ml-1 text-neutral-400 hover:text-neutral-200 rounded hover:bg-neutral-800 lg:hidden"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-semibold text-sky-400 uppercase tracking-wider font-mono">
                      Commit Details
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-neutral-100 font-sans leading-relaxed">
                    {commitDetail?.message || 'Loading commit message...'}
                  </h2>
                </div>

                <button
                  onClick={() => handleCopyHash(selectedCommitHash)}
                  className="px-2.5 py-1 text-xs font-mono bg-neutral-800 hover:bg-neutral-750 text-neutral-300 rounded border border-neutral-700/60 flex items-center gap-1.5 shrink-0 transition-colors"
                  title="Copy full hash"
                >
                  {copiedHash ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{selectedCommitHash.substring(0, 7)}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Author & Timestamp Metadata */}
              {commitDetail && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-neutral-300">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-neutral-500 shrink-0" />
                    <span className="truncate">
                      {commitDetail.author}{' '}
                      <span className="text-neutral-500">
                        &lt;{commitDetail.authorEmail}&gt;
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-neutral-500 shrink-0" />
                    <span>
                      {new Date(commitDetail.date).toLocaleString()} ({commitDetail.relativeDate})
                    </span>
                  </div>
                </div>
              )}

              {/* Changed Files Tab / Badges */}
              {commitDetail && commitDetail.files.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-neutral-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-neutral-200">
                      Changed Files ({commitDetail.files.length})
                    </span>
                    <span className="text-[11px] font-mono tabular-nums">
                      <span className="text-emerald-400">+{commitDetail.totalAdditions}</span>{' '}
                      <span className="text-rose-400">-{commitDetail.totalDeletions}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 bg-neutral-950 rounded-lg border border-neutral-850">
                    {commitDetail.files.map((f) => {
                      const isSelectedFile = selectedFileForDiff === f.path;
                      const statusColor =
                        f.status === 'M'
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                          : f.status === 'A'
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : f.status === 'D'
                          ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                          : 'bg-purple-500/10 text-purple-300 border-purple-500/30';

                      return (
                        <button
                          key={f.path}
                          onClick={() => handleSelectFile(commitDetail.hash, f.path)}
                          className={`px-2.5 py-1 rounded text-[11px] font-mono flex items-center gap-1.5 border transition-all ${
                            isSelectedFile
                              ? 'bg-sky-950/80 border-sky-500/60 text-sky-200'
                              : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded text-[10px] font-bold flex items-center justify-center ${statusColor}`}
                          >
                            {f.status}
                          </span>
                          <span className="truncate max-w-[200px]">{f.path}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Unified Diff Box */}
              <div className="h-[460px] pt-2">
                <DiffViewer
                  diffText={fileDiff}
                  filePath={selectedFileForDiff || commitDetail?.hash || ''}
                  isLoading={loadingDiff}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
