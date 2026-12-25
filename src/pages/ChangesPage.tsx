import React, { useEffect, useState } from 'react';
import { useGit } from '../context/GitContext';
import { gitApi } from '../api/gitApi';
import { ChangeFile } from '../types/git';
import { DiffViewer } from '../components/diff/DiffViewer';
import {
  FileCode2,
  CheckSquare,
  Square,
  Plus,
  Minus,
  Trash2,
  RefreshCw,
  GitCommit,
  ArrowUpCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  FilePlus,
  FileMinus,
  FileQuestion,
} from 'lucide-react';
import { TableRowSkeleton } from '../components/common/Skeleton';

export const ChangesPage: React.FC = () => {
  const {
    repo,
    status,
    refresh,
    executeWithLock,
    isOperating,
    setIsCommitModalOpen,
    setIsPushModalOpen,
    addToast,
  } = useGit();

  const [changes, setChanges] = useState<{ unstaged: ChangeFile[]; staged: ChangeFile[]; conflicts: string[] }>({
    unstaged: [],
    staged: [],
    conflicts: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  // Selection states
  const [selectedUnstaged, setSelectedUnstaged] = useState<Set<string>>(new Set());
  const [selectedStaged, setSelectedStaged] = useState<Set<string>>(new Set());

  // Active diff file
  const [activeDiffFile, setActiveDiffFile] = useState<{ path: string; staged: boolean } | null>(null);
  const [diffText, setDiffText] = useState('');
  const [isLoadingDiff, setIsLoadingDiff] = useState(false);

  // Discard confirm dialog
  const [discardConfirmFiles, setDiscardConfirmFiles] = useState<string[] | null>(null);

  // Commit form inline
  const [commitMessage, setCommitMessage] = useState('');
  const [pushAfterCommit, setPushAfterCommit] = useState(false);

  const fetchChanges = async () => {
    setIsLoading(true);
    try {
      const data = await gitApi.getChanges();
      setChanges(data);

      // If active diff file is no longer present, clear it or select first available
      if (activeDiffFile) {
        const stillExists =
          (activeDiffFile.staged && data.staged.some((f) => f.path === activeDiffFile.path)) ||
          (!activeDiffFile.staged && data.unstaged.some((f) => f.path === activeDiffFile.path));
        if (!stillExists) {
          if (data.unstaged.length > 0) {
            selectFileForDiff(data.unstaged[0].path, false);
          } else if (data.staged.length > 0) {
            selectFileForDiff(data.staged[0].path, true);
          } else {
            setActiveDiffFile(null);
            setDiffText('');
          }
        } else {
          // Re-fetch diff
          loadDiff(activeDiffFile.path, activeDiffFile.staged);
        }
      } else {
        if (data.unstaged.length > 0) {
          selectFileForDiff(data.unstaged[0].path, false);
        } else if (data.staged.length > 0) {
          selectFileForDiff(data.staged[0].path, true);
        }
      }
    } catch {
      // Ignored
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchChanges();
  }, [repo?.path, status?.stagedCount, status?.unstagedCount]);

  const loadDiff = async (filePath: string, staged: boolean) => {
    setIsLoadingDiff(true);
    try {
      const res = await gitApi.getFileDiff(filePath, staged);
      setDiffText(res.diff);
    } catch {
      setDiffText('');
    } finally {
      setIsLoadingDiff(false);
    }
  };

  const selectFileForDiff = (path: string, staged: boolean) => {
    setActiveDiffFile({ path, staged });
    loadDiff(path, staged);
  };

  // Selection helpers
  const toggleSelectUnstaged = (path: string) => {
    setSelectedUnstaged((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const toggleSelectAllUnstaged = () => {
    if (selectedUnstaged.size === changes.unstaged.length) {
      setSelectedUnstaged(new Set());
    } else {
      setSelectedUnstaged(new Set(changes.unstaged.map((f) => f.path)));
    }
  };

  const toggleSelectStaged = (path: string) => {
    setSelectedStaged((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const toggleSelectAllStaged = () => {
    if (selectedStaged.size === changes.staged.length) {
      setSelectedStaged(new Set());
    } else {
      setSelectedStaged(new Set(changes.staged.map((f) => f.path)));
    }
  };

  // Staging operations
  const handleStageSelected = async () => {
    const files = Array.from(selectedUnstaged);
    if (files.length === 0) return;

    await executeWithLock(
      `Stage ${files.length} file(s)`,
      async () => {
        return await gitApi.stageFiles(files);
      },
      `Staged ${files.length} file(s)`
    );
    setSelectedUnstaged(new Set());
    fetchChanges();
  };

  const handleStageAll = async () => {
    await executeWithLock(
      'Stage All',
      async () => {
        return await gitApi.stageAll();
      },
      'Staged all modified and untracked files.'
    );
    setSelectedUnstaged(new Set());
    fetchChanges();
  };

  const handleUnstageSelected = async () => {
    const files = Array.from(selectedStaged);
    if (files.length === 0) return;

    await executeWithLock(
      `Unstage ${files.length} file(s)`,
      async () => {
        return await gitApi.unstageFiles(files);
      },
      `Unstaged ${files.length} file(s)`
    );
    setSelectedStaged(new Set());
    fetchChanges();
  };

  const handleUnstageAll = async () => {
    await executeWithLock(
      'Unstage All',
      async () => {
        return await gitApi.unstageAll();
      },
      'Unstaged all files.'
    );
    setSelectedStaged(new Set());
    fetchChanges();
  };

  const handleDiscardClick = () => {
    const files = Array.from(selectedUnstaged);
    if (files.length === 0) return;
    setDiscardConfirmFiles(files);
  };

  const handleConfirmDiscard = async () => {
    if (!discardConfirmFiles || discardConfirmFiles.length === 0) return;
    await executeWithLock(
      `Discard ${discardConfirmFiles.length} file(s)`,
      async () => {
        return await gitApi.discardFiles(discardConfirmFiles);
      },
      `Reverted modifications in ${discardConfirmFiles.length} file(s)`
    );
    setDiscardConfirmFiles(null);
    setSelectedUnstaged(new Set());
    fetchChanges();
  };

  // Commit creation
  const handleCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = commitMessage.trim();
    if (!msg || changes.staged.length === 0) return;

    const result = await executeWithLock(
      'Commit',
      async () => {
        return await gitApi.commit(msg, pushAfterCommit);
      },
      `Committed ${changes.staged.length} file(s) successfully`
    );

    if (result) {
      setCommitMessage('');
      fetchChanges();
    }
  };

  const totalChanges = changes.unstaged.length + changes.staged.length;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-850">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-amber-400" />
            <span>Working Tree Changes</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Stage changes, view unified side-by-side diffs, discard modifications, and create commits.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchChanges}
            disabled={isLoading || isOperating}
            className="p-2 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors border border-neutral-800"
            title="Refresh working tree status"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Merge Conflicts Banner */}
      {changes.conflicts.length > 0 && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/80 text-rose-200 space-y-2">
          <div className="flex items-center gap-2 font-bold text-xs">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <span>Merge Conflicts Detected ({changes.conflicts.length} files)</span>
          </div>
          <p className="text-xs text-neutral-300">
            Conflicted files require resolution before committing or switching branches.
          </p>
          <div className="p-2 rounded bg-neutral-950 border border-neutral-850 text-[11px] font-mono">
            {changes.conflicts.map((c) => (
              <div key={c}>{c}</div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split Layout: Left is Staging Panels, Right is Diff Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Unstaged & Staged File Lists + Commit Box */}
        <div className="lg:col-span-5 space-y-5">
          {/* SECTION 1: UNSTAGED CHANGES */}
          <div className="rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden">
            <div className="px-4 py-3 bg-neutral-900/90 border-b border-neutral-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-200">
                  Unstaged Changes
                </span>
                <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20 tabular-nums font-bold">
                  {changes.unstaged.length}
                </span>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleStageSelected}
                  disabled={selectedUnstaged.size === 0 || isOperating}
                  className="px-2 py-1 text-[11px] font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors"
                >
                  Stage Selected ({selectedUnstaged.size})
                </button>
                <button
                  onClick={handleStageAll}
                  disabled={changes.unstaged.length === 0 || isOperating}
                  className="px-2 py-1 text-[11px] font-medium text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 disabled:opacity-40 disabled:cursor-not-allowed rounded border border-neutral-700/60 transition-colors"
                >
                  Stage All
                </button>
                <button
                  onClick={handleDiscardClick}
                  disabled={selectedUnstaged.size === 0 || isOperating}
                  title="Discard modifications in selected files"
                  className="p-1 text-neutral-400 hover:text-rose-400 hover:bg-rose-950/40 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isLoading ? (
              <TableRowSkeleton count={3} />
            ) : changes.unstaged.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                Working directory clean (no unstaged files)
              </div>
            ) : (
              <div className="divide-y divide-neutral-800/60 max-h-60 overflow-y-auto">
                {/* Select All Row */}
                <div className="px-4 py-2 bg-neutral-950/60 flex items-center justify-between text-[11px] text-neutral-400">
                  <button
                    onClick={toggleSelectAllUnstaged}
                    className="flex items-center gap-2 hover:text-neutral-200 transition-colors"
                  >
                    {selectedUnstaged.size === changes.unstaged.length ? (
                      <CheckSquare className="w-3.5 h-3.5 text-sky-400" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-neutral-500" />
                    )}
                    <span>Select All Unstaged</span>
                  </button>
                  <span className="tabular-nums">
                    {selectedUnstaged.size} of {changes.unstaged.length} selected
                  </span>
                </div>

                {changes.unstaged.map((file) => {
                  const isChecked = selectedUnstaged.has(file.path);
                  const isActive = activeDiffFile?.path === file.path && !activeDiffFile.staged;

                  return (
                    <div
                      key={file.path}
                      onClick={() => selectFileForDiff(file.path, false)}
                      className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-mono cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-sky-950/40 border-l-2 border-sky-400'
                          : 'hover:bg-neutral-850/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectUnstaged(file.path);
                          }}
                          className="text-neutral-400 hover:text-neutral-200"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-sky-400" />
                          ) : (
                            <Square className="w-4 h-4 text-neutral-600" />
                          )}
                        </button>
                        <span className="truncate text-neutral-200">{file.path}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`w-4 h-4 rounded text-[10px] font-bold flex items-center justify-center ${
                            file.status === '?'
                              ? 'bg-sky-500/20 text-sky-300'
                              : file.status === 'A'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : file.status === 'D'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {file.status}
                        </span>

                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            await executeWithLock(
                              `Stage ${file.path}`,
                              () => gitApi.stageFiles([file.path]),
                              `Staged ${file.path}`
                            );
                            fetchChanges();
                          }}
                          disabled={isOperating}
                          className="px-2 py-0.5 text-[10px] text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700/60 rounded transition-colors"
                        >
                          Stage
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECTION 2: STAGED CHANGES */}
          <div className="rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden">
            <div className="px-4 py-3 bg-neutral-900/90 border-b border-neutral-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-200">
                  Staged Changes
                </span>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20 tabular-nums font-bold">
                  {changes.staged.length}
                </span>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleUnstageSelected}
                  disabled={selectedStaged.size === 0 || isOperating}
                  className="px-2 py-1 text-[11px] font-medium text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 disabled:opacity-40 disabled:cursor-not-allowed rounded border border-neutral-700/60 transition-colors"
                >
                  Unstage Selected ({selectedStaged.size})
                </button>
                <button
                  onClick={handleUnstageAll}
                  disabled={changes.staged.length === 0 || isOperating}
                  className="px-2 py-1 text-[11px] font-medium text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 disabled:opacity-40 disabled:cursor-not-allowed rounded border border-neutral-700/60 transition-colors"
                >
                  Unstage All
                </button>
              </div>
            </div>

            {isLoading ? (
              <TableRowSkeleton count={3} />
            ) : changes.staged.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                No staged changes (stage files above to prepare commit)
              </div>
            ) : (
              <div className="divide-y divide-neutral-800/60 max-h-60 overflow-y-auto">
                {/* Select All Row */}
                <div className="px-4 py-2 bg-neutral-950/60 flex items-center justify-between text-[11px] text-neutral-400">
                  <button
                    onClick={toggleSelectAllStaged}
                    className="flex items-center gap-2 hover:text-neutral-200 transition-colors"
                  >
                    {selectedStaged.size === changes.staged.length ? (
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-neutral-500" />
                    )}
                    <span>Select All Staged</span>
                  </button>
                  <span className="tabular-nums">
                    {selectedStaged.size} of {changes.staged.length} selected
                  </span>
                </div>

                {changes.staged.map((file) => {
                  const isChecked = selectedStaged.has(file.path);
                  const isActive = activeDiffFile?.path === file.path && activeDiffFile.staged;

                  return (
                    <div
                      key={file.path}
                      onClick={() => selectFileForDiff(file.path, true)}
                      className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-mono cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-emerald-950/40 border-l-2 border-emerald-400'
                          : 'hover:bg-neutral-850/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectStaged(file.path);
                          }}
                          className="text-neutral-400 hover:text-neutral-200"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Square className="w-4 h-4 text-neutral-600" />
                          )}
                        </button>
                        <span className="truncate text-neutral-200">{file.path}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="w-4 h-4 rounded text-[10px] font-bold flex items-center justify-center bg-emerald-500/20 text-emerald-300">
                          {file.status}
                        </span>

                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            await executeWithLock(
                              `Unstage ${file.path}`,
                              () => gitApi.unstageFiles([file.path]),
                              `Unstaged ${file.path}`
                            );
                            fetchChanges();
                          }}
                          disabled={isOperating}
                          className="px-2 py-0.5 text-[10px] text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700/60 rounded transition-colors"
                        >
                          Unstage
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECTION 3: COMMIT CREATION FORM */}
          <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3.5">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
              <span className="text-xs font-semibold text-neutral-200 flex items-center gap-2">
                <GitCommit className="w-4 h-4 text-emerald-400" />
                <span>Commit Staged Changes</span>
              </span>
              <span className="text-[11px] font-mono text-neutral-400">
                Staged: <span className="font-bold text-emerald-400">{changes.staged.length}</span> files
              </span>
            </div>

            <form onSubmit={handleCommit} className="space-y-3">
              <textarea
                required
                rows={3}
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Commit message (e.g. Fix checkout stock validation)..."
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-hidden focus:border-emerald-500/60 font-mono resize-none"
              />

              <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pushAfterCommit}
                  onChange={(e) => setPushAfterCommit(e.target.checked)}
                  className="rounded border-neutral-700 bg-neutral-800 text-sky-500 focus:ring-0 w-4 h-4"
                />
                <span className="flex items-center gap-1.5">
                  <ArrowUpCircle className="w-3.5 h-3.5 text-sky-400" />
                  <span>Push to remote after commit</span>
                </span>
              </label>

              <button
                type="submit"
                disabled={!commitMessage.trim() || changes.staged.length === 0 || isOperating}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium rounded-lg shadow-sm transition-colors"
              >
                <GitCommit className="w-4 h-4" />
                <span>
                  Commit {changes.staged.length} Staged File{changes.staged.length === 1 ? '' : 's'}
                </span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Integrated Unified Diff Viewer */}
        <div className="lg:col-span-7">
          <div className="h-[680px]">
            {activeDiffFile ? (
              <DiffViewer
                diffText={diffText}
                filePath={activeDiffFile.path}
                staged={activeDiffFile.staged}
                isLoading={isLoadingDiff}
                onToggleStage={async () => {
                  if (activeDiffFile.staged) {
                    await executeWithLock(
                      `Unstage ${activeDiffFile.path}`,
                      () => gitApi.unstageFiles([activeDiffFile.path]),
                      `Unstaged ${activeDiffFile.path}`
                    );
                    selectFileForDiff(activeDiffFile.path, false);
                  } else {
                    await executeWithLock(
                      `Stage ${activeDiffFile.path}`,
                      () => gitApi.stageFiles([activeDiffFile.path]),
                      `Staged ${activeDiffFile.path}`
                    );
                    selectFileForDiff(activeDiffFile.path, true);
                  }
                  fetchChanges();
                }}
              />
            ) : (
              <div className="h-full rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col items-center justify-center p-8 text-center text-neutral-500 space-y-3">
                <FileCode2 className="w-12 h-12 text-neutral-700" />
                <p className="text-sm font-medium text-neutral-400">
                  Select a changed file to view unified diff
                </p>
                <p className="text-xs text-neutral-600 max-w-sm">
                  Click on any unstaged or staged file in the list to inspect additions, deletions, and line-by-line diff.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Discard Confirmation Dialog */}
      {discardConfirmFiles && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-400 font-semibold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Discard Changes in {discardConfirmFiles.length} file(s)?</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              This will irreversibly revert uncommitted modifications in the working tree. Untracked files will be permanently deleted.
            </p>
            <div className="max-h-36 overflow-y-auto p-2 bg-neutral-950 rounded border border-neutral-850 font-mono text-[11px] text-neutral-400">
              {discardConfirmFiles.map((f) => (
                <div key={f} className="truncate">
                  {f}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
              <button
                type="button"
                onClick={() => setDiscardConfirmFiles(null)}
                className="px-3.5 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-lg shadow-sm transition-colors"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
