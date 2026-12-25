import React, { useEffect, useState } from 'react';
import { useGit } from '../context/GitContext';
import { gitApi } from '../api/gitApi';
import { GitSettings } from '../types/git';
import {
  Settings as SettingsIcon,
  Shield,
  User,
  FolderGit2,
  Save,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  Terminal,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { repo, status, disconnectRepo, addToast, isOperating } = useGit();
  const [settings, setSettings] = useState<GitSettings>({
    userName: '',
    userEmail: '',
    defaultBranch: 'main',
    allowPush: true,
    allowBranchDelete: true,
    allowForcePush: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    gitApi
      .getSettings()
      .then((s) => setSettings(s))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [repo?.path]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updated = await gitApi.updateSettings(settings);
      setSettings(updated);
      addToast({
        type: 'success',
        title: 'Settings Saved',
        message: 'Git user profile and security policies updated.',
      });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Save Failed',
        message: err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-850">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-sky-400" />
            <span>Repository & Git Settings</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Configure Git identity, repository paths, and safety guardrails for destructive actions.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Repository Info */}
        <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
            <FolderGit2 className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-neutral-100">
              Active Repository
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-neutral-400 mb-1">Repository Name</label>
              <div className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg font-mono text-neutral-200">
                {repo?.name || 'N/A'}
              </div>
            </div>

            <div>
              <label className="block text-neutral-400 mb-1">Current Branch</label>
              <div className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg font-mono text-sky-400 font-semibold">
                {status?.currentBranch || repo?.currentBranch || 'main'}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-neutral-400 mb-1">Directory Path</label>
              <div className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg font-mono text-neutral-300 text-[11px] break-all">
                {repo?.path}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Git Identity */}
        <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
            <User className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-neutral-100">
              Git Commit Author Identity
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-neutral-300 font-medium mb-1.5">
                user.name
              </label>
              <input
                type="text"
                value={settings.userName}
                onChange={(e) => setSettings({ ...settings, userName: e.target.value })}
                placeholder="e.g. Arshad Sayed"
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-hidden focus:border-sky-500/60 font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-neutral-300 font-medium mb-1.5">
                user.email
              </label>
              <input
                type="email"
                value={settings.userEmail}
                onChange={(e) => setSettings({ ...settings, userEmail: e.target.value })}
                placeholder="e.g. arshad@example.com"
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-hidden focus:border-sky-500/60 font-mono text-xs"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Safety Guardrails */}
        <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
            <Shield className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-neutral-100">
              Operation Guardrails & Safety Policies
            </h2>
          </div>

          <div className="space-y-3.5 text-xs">
            {/* Toggle 1: Allow Push */}
            <label className="flex items-center justify-between p-3 rounded-xl bg-neutral-950 border border-neutral-850 cursor-pointer">
              <div>
                <span className="font-semibold text-neutral-200 block">
                  Allow Remote Push (git push)
                </span>
                <span className="text-[11px] text-neutral-500 block mt-0.5">
                  When disabled, push operations are locked to prevent accidental remote changes.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.allowPush}
                onChange={(e) => setSettings({ ...settings, allowPush: e.target.checked })}
                className="rounded border-neutral-700 bg-neutral-800 text-sky-500 focus:ring-0 w-4 h-4"
              />
            </label>

            {/* Toggle 2: Allow Branch Delete */}
            <label className="flex items-center justify-between p-3 rounded-xl bg-neutral-950 border border-neutral-850 cursor-pointer">
              <div>
                <span className="font-semibold text-neutral-200 block">
                  Allow Branch Deletion (git branch -d)
                </span>
                <span className="text-[11px] text-neutral-500 block mt-0.5">
                  Permits deletion of inactive local branches from the Branches view.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.allowBranchDelete}
                onChange={(e) => setSettings({ ...settings, allowBranchDelete: e.target.checked })}
                className="rounded border-neutral-700 bg-neutral-800 text-sky-500 focus:ring-0 w-4 h-4"
              />
            </label>

            {/* Toggle 3: Force Push (Disabled by default) */}
            <label className="flex items-center justify-between p-3 rounded-xl bg-neutral-950 border border-neutral-850 cursor-pointer">
              <div>
                <span className="font-semibold text-rose-300 block flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                  <span>Allow Force Push (--force-with-lease)</span>
                </span>
                <span className="text-[11px] text-neutral-500 block mt-0.5">
                  Disabled by default. Destructive operation that may overwrite remote history.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.allowForcePush}
                onChange={(e) => setSettings({ ...settings, allowForcePush: e.target.checked })}
                className="rounded border-neutral-700 bg-neutral-800 text-rose-500 focus:ring-0 w-4 h-4"
              />
            </label>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={isSaving || isOperating}
            className="px-5 py-2.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Danger Zone: Disconnect */}
      <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3">
        <h2 className="text-xs font-semibold text-neutral-200">
          Repository Connection
        </h2>
        <p className="text-xs text-neutral-400 leading-relaxed">
          Switch to a different local repository directory or initialize a new Git repository.
        </p>
        <button
          onClick={disconnectRepo}
          className="px-4 py-2 text-xs font-medium text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700/60 rounded-lg transition-colors flex items-center gap-2"
        >
          <ArrowRightLeft className="w-4 h-4 text-sky-400" />
          <span>Switch Repository</span>
        </button>
      </div>
    </div>
  );
};
