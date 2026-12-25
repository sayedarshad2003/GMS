import React, { useState } from 'react';
import { useGit } from '../../context/GitContext';
import { Modal } from '../common/Modal';
import { gitApi } from '../../api/gitApi';
import { ArrowDownCircle, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';

export const PullModal: React.FC = () => {
  const {
    isPullModalOpen,
    setIsPullModalOpen,
    status,
    repo,
    executeWithLock,
    isOperating,
    setActivePage,
  } = useGit();

  const [step, setStep] = useState<'idle' | 'pulling' | 'conflict' | 'done'>('idle');
  const [statusText, setStatusText] = useState('');
  const [conflictFiles, setConflictFiles] = useState<string[]>([]);

  const currentBranch = status?.currentBranch || repo?.currentBranch || 'main';
  const behind = status?.behind ?? repo?.behind ?? 0;
  const remotes = status?.remotes || repo?.remotes || [];
  const remoteName = remotes[0]?.name || 'origin';

  const handlePull = async () => {
    setStep('pulling');
    setStatusText('Fetching remote references (git fetch)...');

    setTimeout(() => {
      if (step === 'pulling') setStatusText(`Pulling ${remoteName}/${currentBranch} (fast-forward)...`);
    }, 700);

    try {
      const result = await executeWithLock(
        'Pull',
        async () => {
          return await gitApi.pull();
        },
        `Pulled changes from ${remoteName}/${currentBranch}`
      );

      if (result) {
        setStep('done');
        setStatusText('Pull completed successfully.');
        setTimeout(() => {
          setIsPullModalOpen(false);
          setStep('idle');
        }, 1200);
      } else {
        setStep('idle');
      }
    } catch (err: any) {
      if (err.errorCode === 'MERGE_CONFLICT') {
        setStep('conflict');
        setConflictFiles(err.conflictFiles || []);
      } else {
        setStep('idle');
      }
    }
  };

  return (
    <Modal
      isOpen={isPullModalOpen}
      onClose={() => {
        if (!isOperating) setIsPullModalOpen(false);
      }}
      title="Pull Changes from Remote"
      subtitle={`Source: ${remoteName}/${currentBranch}`}
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Branch / Remote Info */}
        <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
            <span className="text-neutral-400">Current Branch</span>
            <span className="font-mono font-semibold text-neutral-200">{currentBranch}</span>
          </div>
          <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
            <span className="text-neutral-400">Remote Source</span>
            <span className="font-mono font-semibold text-neutral-200">{remoteName}</span>
          </div>
          <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
            <span className="text-neutral-400">Commits Behind</span>
            <span className="font-mono font-bold text-amber-400 tabular-nums">
              {behind} commit{behind === 1 ? '' : 's'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-neutral-400">Pull Strategy</span>
            <span className="font-mono text-neutral-400 text-[11px]">--ff-only (Fast-forward safe)</span>
          </div>
        </div>

        {/* Live progress */}
        {step === 'pulling' && (
          <div className="p-3 rounded-lg bg-sky-950/40 border border-sky-800/60 text-xs text-sky-200 space-y-2 animate-pulse">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span className="font-medium">{statusText}</span>
            </div>
          </div>
        )}

        {/* Done */}
        {step === 'done' && (
          <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{statusText}</span>
          </div>
        )}

        {/* Conflicts Alert */}
        {step === 'conflict' && (
          <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs space-y-3">
            <div className="flex items-center gap-2 text-rose-300 font-semibold">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Pull stopped: Merge conflicts detected.</span>
            </div>
            <p className="text-neutral-300 text-xs">
              Git aborted automatic fast-forward merge because conflicts would occur. Uncommitted local files or divergent branches require manual resolution.
            </p>
            {conflictFiles.length > 0 && (
              <div className="p-2 rounded bg-neutral-950 border border-neutral-800 text-[11px] font-mono text-neutral-400">
                {conflictFiles.map((f) => (
                  <div key={f}>{f}</div>
                ))}
              </div>
            )}
            <button
              onClick={() => {
                setIsPullModalOpen(false);
                setActivePage('changes');
              }}
              className="w-full px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-medium transition-colors"
            >
              Inspect Changes & Conflicts
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-800">
          <button
            type="button"
            disabled={isOperating}
            onClick={() => setIsPullModalOpen(false)}
            className="px-3.5 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isOperating}
            onClick={handlePull}
            className="px-4 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
          >
            <ArrowDownCircle className="w-3.5 h-3.5" />
            <span>Pull Changes from {remoteName}/{currentBranch}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
