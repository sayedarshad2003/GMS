import React, { useState } from 'react';
import { useGit } from '../../context/GitContext';
import { Modal } from '../common/Modal';
import { gitApi } from '../../api/gitApi';
import { ArrowUpCircle, CheckCircle2, ShieldAlert, Loader2 } from 'lucide-react';

export const PushModal: React.FC = () => {
  const {
    isPushModalOpen,
    setIsPushModalOpen,
    status,
    repo,
    executeWithLock,
    isOperating,
  } = useGit();

  const [step, setStep] = useState<'idle' | 'pushing' | 'done'>('idle');
  const [pushStatusMessage, setPushStatusMessage] = useState('');

  const currentBranch = status?.currentBranch || repo?.currentBranch || 'main';
  const ahead = status?.ahead ?? repo?.ahead ?? 0;
  const remotes = status?.remotes || repo?.remotes || [];
  const remoteName = remotes[0]?.name || 'origin';

  const handlePush = async () => {
    setStep('pushing');
    setPushStatusMessage('Preparing push to remote...');

    setTimeout(() => {
      if (step === 'pushing') setPushStatusMessage('Authenticating and negotiating objects...');
    }, 600);

    const result = await executeWithLock(
      'Push',
      async () => {
        setPushStatusMessage('Uploading packfile objects...');
        const res = await gitApi.push(false);
        setPushStatusMessage('Push completed successfully.');
        return res;
      },
      `Pushed ${ahead} commit(s) to ${remoteName}/${currentBranch}`
    );

    if (result) {
      setStep('done');
      setTimeout(() => {
        setIsPushModalOpen(false);
        setStep('idle');
      }, 1200);
    } else {
      setStep('idle');
    }
  };

  return (
    <Modal
      isOpen={isPushModalOpen}
      onClose={() => {
        if (!isOperating) setIsPushModalOpen(false);
      }}
      title="Push Changes to Remote"
      subtitle={`Target: ${remoteName}/${currentBranch}`}
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Info card */}
        <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
            <span className="text-neutral-400">Current Branch</span>
            <span className="font-mono font-semibold text-neutral-200">{currentBranch}</span>
          </div>
          <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
            <span className="text-neutral-400">Target Remote</span>
            <span className="font-mono font-semibold text-neutral-200">{remoteName}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-neutral-400">Commits Ahead</span>
            <span className="font-mono font-bold text-sky-400 tabular-nums">
              {ahead} commit{ahead === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {ahead === 0 && (
          <div className="p-3 rounded-lg bg-neutral-850/60 border border-neutral-800 text-xs text-neutral-400 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-neutral-500 shrink-0" />
            <span>Working branch is already up to date with remote {remoteName}/{currentBranch}.</span>
          </div>
        )}

        {/* Live progress indicators */}
        {step === 'pushing' && (
          <div className="p-3 rounded-lg bg-sky-950/40 border border-sky-800/60 text-xs text-sky-200 space-y-2 animate-pulse">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span className="font-medium">{pushStatusMessage}</span>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Pushed successfully to {remoteName}/{currentBranch}.</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-800">
          <button
            type="button"
            disabled={isOperating}
            onClick={() => setIsPushModalOpen(false)}
            className="px-3.5 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={ahead === 0 || isOperating}
            onClick={handlePush}
            className="px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            <span>Push {ahead} Commit{ahead === 1 ? '' : 's'} to {remoteName}/{currentBranch}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
