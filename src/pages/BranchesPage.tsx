import React, { useEffect, useState } from 'react';
import { useGit } from '../context/GitContext';
import { gitApi } from '../api/gitApi';
import { BranchInfo } from '../types/git';
import {
  GitBranch,
  Plus,
  Search,
  Check,
  Trash2,
  ArrowRight,
  RefreshCw,
  GitFork,
  AlertTriangle,
} from 'lucide-react';
import { TableRowSkeleton } from '../components/common/Skeleton';

export const BranchesPage: React.FC = () => {
  const {
    repo,
    status,
    refresh,
    executeWithLock,
    isOperating,
    setIsCreateBranchModalOpen,
    setCheckoutBranchConfirm,
  } = useGit();

  const [branches, setBranches] = useState<{ local: BranchInfo[]; remote: BranchInfo[]; current: string }>({
    local: [],
    remote: [],
    current: 'main',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [branchToDelete, setBranchToDelete] = useState<string | null>(null);

  const fetchBranches = async () => {
    setIsLoading(true);
    try {
      const data = await gitApi.getBranches();
      setBranches(data);
    } catch {
      // Ignored
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, [repo?.path, status?.currentBranch]);

  const handleCheckoutClick = (branchName: string) => {
    if (branchName === branches.current) return;

    const uncommitted = (status?.unstagedCount ?? 0) + (status?.stagedCount ?? 0);
    // Open checkout confirmation modal
    setCheckoutBranchConfirm({
      branch: branchName,
      hasChanges: uncommitted > 0,
    });
  };

  const handleDeleteBranch = async (branchName: string, force = false) => {
    await executeWithLock(
      `Delete Branch ${branchName}`,
      async () => {
        return await gitApi.deleteBranch(branchName, force);
      },
      `Branch '${branchName}' deleted successfully.`
    );
    setBranchToDelete(null);
    fetchBranches();
  };

  const filteredLocal = branches.local.filter((b) =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredRemote = branches.remote.filter((b) =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto select-none">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-850">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-sky-400" />
            <span>Branch Management</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Switch branches safely, inspect upstream tracking, and manage local & remote references.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchBranches}
            disabled={isLoading || isOperating}
            className="p-2 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors border border-neutral-800"
            title="Refresh branches"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setIsCreateBranchModalOpen(true)}
            className="px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-medium shadow-sm transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>New Branch</span>
          </button>
        </div>
      </div>

      {/* Filter input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Filter branches by name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-3 py-2 text-xs bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-500 focus:outline-hidden focus:border-sky-500/60 font-mono"
        />
      </div>

      {/* Local Branches Section */}
      <div className="rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden">
        <div className="px-5 py-3.5 bg-neutral-900/90 border-b border-neutral-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-neutral-200 flex items-center gap-2">
            <span>Local Branches</span>
            <span className="text-[11px] font-mono text-neutral-400 tabular-nums">
              ({filteredLocal.length})
            </span>
          </span>
          <span className="text-[11px] text-neutral-400">
            Active: <span className="font-mono text-sky-400 font-semibold">{branches.current}</span>
          </span>
        </div>

        {isLoading ? (
          <TableRowSkeleton count={4} />
        ) : filteredLocal.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            No local branches matching "{searchQuery}"
          </div>
        ) : (
          <div className="divide-y divide-neutral-800/60">
            {filteredLocal.map((b) => {
              const isCurrent = b.name === branches.current;
              return (
                <div
                  key={b.name}
                  className={`px-5 py-3.5 flex items-center justify-between gap-4 transition-colors ${
                    isCurrent ? 'bg-sky-950/20' : 'hover:bg-neutral-850/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        isCurrent ? 'bg-sky-400 ring-4 ring-sky-500/20' : 'bg-neutral-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-neutral-100 truncate">
                          {b.name}
                        </span>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                            <Check className="w-3 h-3" />
                            <span>Current</span>
                          </span>
                        )}
                        {b.upstream && (
                          <span className="text-[11px] font-mono text-neutral-400 hidden md:inline">
                            [tracks {b.upstream}]
                          </span>
                        )}
                      </div>
                      {b.lastCommitMessage && (
                        <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                          <span className="font-mono text-neutral-500 mr-1.5">
                            {b.lastCommitHash}
                          </span>
                          {b.lastCommitMessage}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {!isCurrent && (
                      <>
                        <button
                          onClick={() => handleCheckoutClick(b.name)}
                          disabled={isOperating}
                          className="px-3 py-1.5 text-xs font-medium text-neutral-200 hover:text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700/60 rounded-md transition-colors flex items-center gap-1.5"
                        >
                          <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
                          <span>Checkout</span>
                        </button>

                        <button
                          onClick={() => setBranchToDelete(b.name)}
                          disabled={isOperating}
                          title={`Delete branch ${b.name}`}
                          className="p-1.5 text-neutral-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Remote Branches Section */}
      {filteredRemote.length > 0 && (
        <div className="rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden">
          <div className="px-5 py-3.5 bg-neutral-900/90 border-b border-neutral-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-200 flex items-center gap-2">
              <span>Remote Tracking Branches</span>
              <span className="text-[11px] font-mono text-neutral-400 tabular-nums">
                ({filteredRemote.length})
              </span>
            </span>
          </div>

          <div className="divide-y divide-neutral-800/60">
            {filteredRemote.map((b) => (
              <div
                key={b.name}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-neutral-850/40 transition-colors"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs text-neutral-300 font-medium truncate block">
                    {b.name}
                  </span>
                  {b.lastCommitMessage && (
                    <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                      <span className="font-mono text-neutral-500 mr-1.5">{b.lastCommitHash}</span>
                      {b.lastCommitMessage}
                    </p>
                  )}
                </div>

                <button
                  onClick={() => {
                    const localTarget = b.name.replace(/^[^/]+\//, '');
                    handleCheckoutClick(localTarget);
                  }}
                  disabled={isOperating}
                  className="px-2.5 py-1 text-xs text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700/60 rounded-md transition-colors"
                >
                  Checkout as Local
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Delete Branch Confirmation Dialog */}
      {branchToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-400 font-semibold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Delete Branch '{branchToDelete}'?</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              Are you sure you want to delete this branch? Unmerged commits on this branch will be lost unless referenced elsewhere.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
              <button
                type="button"
                onClick={() => setBranchToDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteBranch(branchToDelete, false)}
                className="px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-lg shadow-sm transition-colors"
              >
                Delete Branch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
