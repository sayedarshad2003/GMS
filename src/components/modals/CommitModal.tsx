import React, { useState } from 'react';
import { useGit } from '../../context/GitContext';
import { Modal } from '../common/Modal';
import { gitApi } from '../../api/gitApi';
import { GitCommit, ArrowUpCircle, CheckCircle2, AlertCircle } from 'lucide-react';

export const CommitModal: React.FC = () => {
  const {
    isCommitModalOpen,
    setIsCommitModalOpen,
    status,
    repo,
    executeWithLock,
    isOperating,
  } = useGit();

  const [message, setMessage] = useState('');
  const [pushAfter, setPushAfter] = useState(false);

  const stagedCount = status?.stagedCount ?? repo?.stagedFilesCount ?? 0;
  const currentBranch = status?.currentBranch || repo?.currentBranch || 'main';

  const handleCommit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) return;

    const result = await executeWithLock(
      'Commit',
      async () => {
        return await gitApi.commit(trimmed, pushAfter);
      },
      `Created commit: ${trimmed.substring(0, 40)}${pushAfter ? ' & pushed' : ''}`
    );

    if (result) {
      setMessage('');
      setIsCommitModalOpen(false);
    }
  };

  return (
    <Modal
      isOpen={isCommitModalOpen}
      onClose={() => setIsCommitModalOpen(false)}
      title="Create Commit"
      subtitle={`Committing to branch: ${currentBranch}`}
      maxWidth="md"
    >
      <form onSubmit={handleCommit} className="space-y-4">
        {/* Staged files alert */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-950 border border-neutral-800 text-xs">
          <div className="flex items-center gap-2 text-neutral-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold">{stagedCount} files</span>
            <span>will be committed</span>
          </div>
          <span className="text-[11px] font-mono text-neutral-500">
            branch: {currentBranch}
          </span>
        </div>

        {stagedCount === 0 && (
          <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              No changes are staged. Please stage files in the Changes page before committing.
            </span>
          </div>
        )}

        {/* Message Input */}
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
            Commit Message <span className="text-rose-400">*</span>
          </label>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                handleCommit();
              }
            }}
            placeholder="Fix checkout stock validation or describe your changes..."
            className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-hidden focus:border-sky-500/60 resize-none font-mono"
          />
          <p className="text-[11px] text-neutral-500 mt-1">
            Tip: Press <kbd className="px-1 py-0.5 bg-neutral-800 rounded text-neutral-300">Ctrl+Enter</kbd> to commit.
          </p>
        </div>

        {/* Push after commit checkbox */}
        <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={pushAfter}
            onChange={(e) => setPushAfter(e.target.checked)}
            className="rounded border-neutral-700 bg-neutral-800 text-sky-500 focus:ring-0 focus:outline-hidden w-4 h-4"
          />
          <span className="flex items-center gap-1.5">
            <ArrowUpCircle className="w-3.5 h-3.5 text-sky-400" />
            <span>Push commits to remote immediately after commit</span>
          </span>
        </label>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-800">
          <button
            type="button"
            onClick={() => setIsCommitModalOpen(false)}
            className="px-3.5 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!message.trim() || stagedCount === 0 || isOperating}
            className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
          >
            <GitCommit className="w-3.5 h-3.5" />
            <span>Commit {stagedCount} Staged Files</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
