import React from 'react';
import { useGit } from '../../context/GitContext';
import { ActivePage } from '../../types/git';
import {
  LayoutDashboard,
  FolderGit2,
  GitBranch,
  GitCommit,
  FileCode2,
  Settings,
  ChevronRight,
  GitFork,
  ArrowRightLeft,
} from 'lucide-react';

interface NavItem {
  id: ActivePage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeColor?: string;
}

export const Sidebar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    status,
    repo,
    disconnectRepo,
  } = useGit();

  const changedCount = (status?.unstagedCount ?? 0) + (status?.stagedCount ?? 0);

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'repository', label: 'Repository', icon: FolderGit2 },
    { id: 'branches', label: 'Branches', icon: GitBranch },
    { id: 'commits', label: 'Commits', icon: GitCommit },
    {
      id: 'changes',
      label: 'Changes',
      icon: FileCode2,
      badge: changedCount > 0 ? changedCount : undefined,
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-60 border-r border-neutral-800 bg-neutral-925 flex flex-col shrink-0 select-none h-full">
      {/* Brand Zone */}
      <div className="h-14 px-4 border-b border-neutral-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
            <GitFork className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-sm tracking-tight text-white block">
              GitStudio
            </span>
            <span className="text-[10px] text-neutral-400 block -mt-0.5">
              Repository Manager
            </span>
          </div>
        </div>
      </div>

      {/* Nav List */}
      <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-neutral-800 text-white font-semibold shadow-xs border border-neutral-700/60'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-850'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-sky-400' : 'text-neutral-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums border ${
                    item.badgeColor || 'bg-neutral-800 text-neutral-300 border-neutral-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer / Connected status & switch repo */}
      <div className="p-3 border-t border-neutral-800 bg-neutral-900/40">
        <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-neutral-400 font-medium">Worktree</span>
            <span
              className={`font-mono text-[11px] font-semibold ${
                status?.isClean ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {status?.isClean ? 'Clean' : `${changedCount} modified`}
            </span>
          </div>
          <p className="text-[11px] font-mono text-neutral-400 truncate mb-2.5">
            {repo?.path || 'No path configured'}
          </p>
          <button
            onClick={disconnectRepo}
            className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700/60 rounded-md transition-colors"
          >
            <ArrowRightLeft className="w-3 h-3 text-sky-400" />
            <span>Switch Repository</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
