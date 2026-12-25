import React, { useState } from 'react';
import { useGit } from '../../context/GitContext';
import { Modal } from '../common/Modal';
import { gitApi } from '../../api/gitApi';
import { GitBranch, Plus } from 'lucide-react';

export const CreateBranchModal: React.FC = () => {
  const {
    isCreateBranchModalOpen,
    setIsCreateBranchModalOpen,
    status,
    repo,
    executeWithLock,
    isOperating,
  } = useGit();

  const currentBranch = status?.currentBranch || repo?.currentBranch || 'main';
  const [branchName, setBranchName] = useState('');
  const [checkoutImmediately, setCheckoutImmediately] = useState(true);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = branchName.trim();
    if (!cleanName) return;

    const result = await executeWithLock(
      `Create Branch ${cleanName}`,
      async () => {
        if (checkoutImmediately) {
          return await gitApi.checkoutBranch(cleanName, true);
        } else {
          return await gitApi.createBranch(cleanName);
        }
      },
      `Created branch '${cleanName}'${checkoutImmediately ? ' and checked out' : ''}`
    );

    if (result) {
      setBranchName('');
      setIsCreateBranchModalOpen(false);
    }
  };

  return (
    <Modal
      isOpen={isCreateBranchModalOpen}
      onClose={() => setIsCreateBranchModalOpen(false)}
      title="Create New Branch"
      subtitle={`Based on '${currentBranch}'`}
      maxWidth="md"
    >
      <form onSubmit={handleCreate} className="space-y-4 text-xs">
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
            Branch Name <span className="text-rose-400">*</span>
          </label>
          <div className="relative">
            <GitBranch className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              autoFocus
              value={branchName}
              onChange={(e) => setBranchName(e.target.value.replace(/\s+/g, '-'))}
              placeholder="feature/marketplace-checkout"
              className="w-full pl-9 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-hidden focus:border-sky-500/60 font-mono text-xs"
            />
          </div>
          <p className="text-[11px] text-neutral-500 mt-1">
            Standard branch formats: feature/name, bugfix/name, hotfix/name. Spaces will be converted to hyphens.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={checkoutImmediately}
            onChange={(e) => setCheckoutImmediately(e.target.checked)}
            className="rounded border-neutral-700 bg-neutral-800 text-sky-500 focus:ring-0 w-4 h-4"
          />
          <span>Checkout new branch immediately after creation</span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-800">
          <button
            type="button"
            disabled={isOperating}
            onClick={() => setIsCreateBranchModalOpen(false)}
            className="px-3.5 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!branchName.trim() || isOperating}
            className="px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Branch</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
