import React, { useState, useEffect } from 'react';
import { useGit } from '../context/GitContext';
import { gitApi } from '../api/gitApi';
import {
  FolderGit2,
  FolderOpen,
  ArrowRight,
  Plus,
  AlertCircle,
  CheckCircle2,
  Terminal,
  Loader2,
} from 'lucide-react';

export const ConnectRepoPage: React.FC = () => {
  const { connectRepo, initRepo, isLoading } = useGit();
  const [repoPath, setRepoPath] = useState('');
  const [suggested, setSuggested] = useState<{ currentWorkingDirectory: string; workspaceName: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notGitRepoPath, setNotGitRepoPath] = useState<string | null>(null);

  useEffect(() => {
    gitApi
      .getSuggestedPath()
      .then((s) => {
        setSuggested(s);
        if (!repoPath) {
          setRepoPath(s.currentWorkingDirectory);
        }
      })
      .catch(() => {});
  }, []);

  const handleConnect = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!repoPath.trim()) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    setNotGitRepoPath(null);

    try {
      const ok = await connectRepo(repoPath.trim());
      if (!ok) {
        setNotGitRepoPath(repoPath.trim());
      }
    } catch (err: any) {
      if (err.errorCode === 'NOT_A_GIT_REPOSITORY') {
        setNotGitRepoPath(repoPath.trim());
      } else {
        setErrorMsg(err.message || 'Failed to connect to directory');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInit = async () => {
    const target = notGitRepoPath || repoPath.trim();
    if (!target) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await initRepo(target, 'main');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to initialize Git repository');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col items-center justify-center p-6 text-neutral-100 select-none">
      <div className="w-full max-w-lg space-y-6">
        {/* Header Branding */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 mb-2">
            <FolderGit2 className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Connect Git Repository
          </h1>
          <p className="text-xs text-neutral-400 max-w-md mx-auto leading-relaxed">
            Select or enter a local repository path to inspect branches, view diffs, stage files, and manage your Git workflow safely.
          </p>
        </div>

        {/* Card */}
        <div className="p-6 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-2xl space-y-5">
          <form onSubmit={handleConnect} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-2">
                Repository Path
              </label>
              <div className="relative">
                <FolderOpen className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={repoPath}
                  onChange={(e) => {
                    setRepoPath(e.target.value);
                    setErrorMsg(null);
                    setNotGitRepoPath(null);
                  }}
                  placeholder="/workspace or C:\Projects\Repository"
                  className="w-full pl-9 pr-3 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100 placeholder:text-neutral-600 focus:outline-hidden focus:border-sky-500/60 transition-colors"
                />
              </div>
            </div>

            {/* Suggested quick path */}
            {suggested && (
              <div className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-neutral-950 border border-neutral-850">
                <span className="text-neutral-400 truncate max-w-[280px]">
                  Workspace: <span className="font-mono text-neutral-300">{suggested.workspaceName}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRepoPath(suggested.currentWorkingDirectory);
                    setErrorMsg(null);
                    setNotGitRepoPath(null);
                  }}
                  className="text-sky-400 hover:text-sky-300 font-medium text-xs ml-2 shrink-0"
                >
                  Use current
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
            )}

            {/* Not a git repo notice */}
            {notGitRepoPath && (
              <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200 space-y-3">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>This directory is not a Git repository.</span>
                </div>
                <p className="text-neutral-300 leading-relaxed">
                  No <span className="font-mono text-neutral-100">.git</span> folder was found at{' '}
                  <span className="font-mono text-neutral-100">{notGitRepoPath}</span>. Would you like to initialize a new Git repository here?
                </p>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleInit}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Initialize Repository (git init -b main)</span>
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={!repoPath.trim() || isSubmitting || isLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting Repository...</span>
                </>
              ) : (
                <>
                  <span>Connect Repository</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Feature checklist */}
          <div className="pt-4 border-t border-neutral-800 space-y-2 text-xs text-neutral-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Full branch checkout, creation, and remote tracking</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Interactive staging, side-by-side file diffs & commits</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Safe process execution with path traversal protection</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
