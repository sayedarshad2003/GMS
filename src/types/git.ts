export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  errorCode?: string;
  details?: string;
}

export interface RemoteInfo {
  name: string;
  url: string;
  type: 'fetch' | 'push';
}

export interface CommitSummary {
  hash: string;
  shortHash: string;
  author: string;
  authorEmail: string;
  date: string;
  relativeDate: string;
  message: string;
  parents: string[];
}

export interface RepositoryInfo {
  name: string;
  path: string;
  isGitRepo: boolean;
  currentBranch: string;
  remotes: RemoteInfo[];
  isClean: boolean;
  changedFilesCount: number;
  stagedFilesCount: number;
  ahead: number;
  behind: number;
  lastCommit?: CommitSummary;
}

export interface BranchInfo {
  name: string;
  isCurrent: boolean;
  isRemote: boolean;
  upstream?: string;
  lastCommitHash?: string;
  lastCommitMessage?: string;
}

export interface ChangeFile {
  path: string;
  staged: boolean;
  status: 'M' | 'A' | 'D' | 'R' | '?' | 'U';
  statusDescription: string;
  oldPath?: string;
  additions?: number;
  deletions?: number;
}

export interface CommitFileChange {
  path: string;
  status: 'M' | 'A' | 'D' | 'R';
  additions: number;
  deletions: number;
}

export interface CommitDetail extends CommitSummary {
  files: CommitFileChange[];
  totalAdditions: number;
  totalDeletions: number;
}

export interface OperationLog {
  id: string;
  command: string;
  args?: string[];
  repoPath: string;
  timestamp: string;
  durationMs: number;
  success: boolean;
  exitCode: number | null;
  output: string;
  error?: string;
}

export interface GitSettings {
  userName: string;
  userEmail: string;
  defaultBranch: string;
  allowPush: boolean;
  allowBranchDelete: boolean;
  allowForcePush: boolean;
}

export interface QuickStatus {
  currentBranch: string;
  ahead: number;
  behind: number;
  isClean: boolean;
  unstagedCount: number;
  stagedCount: number;
  conflictCount: number;
  hasConflicts: boolean;
  lastCommit?: CommitSummary;
  remotes: RemoteInfo[];
  lockStatus?: { isLocked: boolean; activeOperation: string | null };
}

export type ActivePage = 'dashboard' | 'repository' | 'branches' | 'commits' | 'changes' | 'settings';
