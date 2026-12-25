import React from 'react';
import { useGit } from '../../context/GitContext';
import { Modal } from '../common/Modal';
import { gitApi } from '../../api/gitApi';
import { GitBranch, AlertTriangle } from 'lucide-react';

export const CheckoutModal: React.FC = () => {
  const {
    checkoutBranchConfirm,
    setCheckoutBranchConfirm,
    status,
    repo,
    executeWithLock,
    isOperating,
  } = useGit();

  if (!checkoutBranchConfirm) return null;

  const currentBranch = status?.currentBranch || repo?.currentBranch || 'main';
  const targetBranch = checkoutBranchConfirm.branch;
  const changedCount = (status?.unstagedCount ?? 0) + (status?.stagedCount ?? 0);

  const handleCheckout = async () => {
    const result = await executeWithLock(
      `Checkout ${targetBranch}`,
      async () => {
        return await gitApi.checkoutBranch(targetBranch);
      },
      `Switched to branch '${targetBranch}'`
    );

    if (result) {
      setCheckoutBranchConfirm(null);
    }
  };

  return (
    <Modal
      isOpen={!!checkoutBranchConfirm}
      onClose={() => setCheckoutBranchConfirm(null)}
      title="Checkout Branch"
      subtitle={`Switch from ${currentBranch} to ${targetBranch}`}
      maxWidth="md"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center gap-3 p-3.5 rounded-lg bg-neutral-950 border border-neutral-800">
          <GitBranch className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <p className="font-semibold text-neutral-100">
              Switch from <span className="font-mono text-neutral-300">{currentBranch}</span> to{' '}
              <span className="font-mono text-sky-400">{targetBranch}</span>?
            </p>
            <p className="text-neutral-400 mt-0.5">
              Git will update the working tree and index to reflect the target branch.
            </p>
          </div>
        </div>

        {checkoutBranchConfirm.hasChanges && changedCount > 0 && (
          <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-800/60 text-amber-200 space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Uncommitted changes ({changedCount} files) detected!</span>
            </div>
            <p className="text-neutral-300 leading-relaxed">
              You have uncommitted modifications. Switching branches may overwrite or conflict with local changes if both branches touch the same files.
            </p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-800">
          <button
            type="button"
            disabled={isOperating}
            onClick={() => setCheckoutBranchConfirm(null)}
            className="px-3.5 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isOperating}
            onClick={handleCheckout}
            className="px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Switch to {targetBranch}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
