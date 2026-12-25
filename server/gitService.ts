import { GitProcessRunner } from './gitRunner.js';
import path from 'path';

export interface RepositoryInfo {
  name: string;
  path: string;
  isGitRepo: boolean;
  currentBranch: string;
  remotes: { name: string; url: string; type: 'fetch' | 'push' }[];
  isClean: boolean;
  changedFilesCount: number;
  stagedFilesCount: number;
  ahead: number;
  behind: number;
  lastCommit?: CommitSummary;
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

export interface CommitDetail extends CommitSummary {
  files: {
    path: string;
    status: 'M' | 'A' | 'D' | 'R';
    additions: number;
    deletions: number;
  }[];
  totalAdditions: number;
  totalDeletions: number;
}

export interface GitSettings {
  userName: string;
  userEmail: string;
  defaultBranch: string;
  allowPush: boolean;
  allowBranchDelete: boolean;
  allowForcePush: boolean;
}

// In-memory runtime safety settings
const securitySettings: Record<string, { allowPush: boolean; allowBranchDelete: boolean; allowForcePush: boolean }> = {};

export class GitService {
  private runner = GitProcessRunner.getInstance();

  public getRunner(): GitProcessRunner {
    return this.runner;
  }

  public async isInsideWorkTree(repoPath: string): Promise<boolean> {
    try {
      const res = await this.runner.executeGit(repoPath, ['rev-parse', '--is-inside-work-tree'], {
        isExclusive: false,
      });
      return res.stdout.trim() === 'true';
    } catch {
      return false;
    }
  }

  public async initRepository(repoPath: string, initialBranch = 'main'): Promise<{ success: boolean; message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    await this.runner.executeGit(validated, ['init', '-b', initialBranch], {
      operationName: `git init -b ${initialBranch}`,
      isExclusive: true,
    });
    return { success: true, message: `Initialized empty Git repository in ${validated}` };
  }

  public async getRemotes(repoPath: string): Promise<{ name: string; url: string; type: 'fetch' | 'push' }[]> {
    try {
      const { stdout } = await this.runner.executeGit(repoPath, ['remote', '-v'], { isExclusive: false });
      const remotes: { name: string; url: string; type: 'fetch' | 'push' }[] = [];
      const lines = stdout.split('\n').filter(Boolean);
      for (const line of lines) {
        const match = line.match(/^(\S+)\s+(\S+)\s+\((fetch|push)\)$/);
        if (match) {
          remotes.push({
            name: match[1],
            url: match[2],
            type: match[3] as 'fetch' | 'push',
          });
        }
      }
      return remotes;
    } catch {
      return [];
    }
  }

  public async getCurrentBranch(repoPath: string): Promise<string> {
    try {
      const { stdout } = await this.runner.executeGit(repoPath, ['branch', '--show-current'], { isExclusive: false });
      const branch = stdout.trim();
      if (branch) return branch;

      // Might be detached HEAD
      const head = await this.runner.executeGit(repoPath, ['rev-parse', '--short', 'HEAD'], { isExclusive: false });
      return `HEAD (${head.stdout.trim()})`;
    } catch {
      return 'main';
    }
  }

  public async getAheadBehind(repoPath: string): Promise<{ ahead: number; behind: number }> {
    try {
      const { stdout } = await this.runner.executeGit(
        repoPath,
        ['rev-list', '--left-right', '--count', 'HEAD...@{upstream}'],
        { isExclusive: false }
      );
      const parts = stdout.trim().split(/\s+/);
      return {
        ahead: parseInt(parts[0], 10) || 0,
        behind: parseInt(parts[1], 10) || 0,
      };
    } catch {
      return { ahead: 0, behind: 0 };
    }
  }

  public async getLastCommit(repoPath: string): Promise<CommitSummary | undefined> {
    try {
      const format = '%H%x1f%h%x1f%an%x1f%ae%x1f%aI%x1f%ar%x1f%s%x1f%P';
      const { stdout } = await this.runner.executeGit(
        repoPath,
        ['log', '-1', `--format=${format}`],
        { isExclusive: false }
      );
      const parts = stdout.trim().split('\x1f');
      if (parts.length < 7) return undefined;
      return {
        hash: parts[0],
        shortHash: parts[1],
        author: parts[2],
        authorEmail: parts[3],
        date: parts[4],
        relativeDate: parts[5],
        message: parts[6],
        parents: parts[7] ? parts[7].split(' ') : [],
      };
    } catch {
      return undefined;
    }
  }

  public async getRepositoryInfo(repoPath: string): Promise<RepositoryInfo> {
    const validated = this.runner.validateRepoPath(repoPath);
    const isGit = await this.isInsideWorkTree(validated);
    const repoName = path.basename(validated);

    if (!isGit) {
      return {
        name: repoName,
        path: validated,
        isGitRepo: false,
        currentBranch: '',
        remotes: [],
        isClean: true,
        changedFilesCount: 0,
        stagedFilesCount: 0,
        ahead: 0,
        behind: 0,
      };
    }

    const [currentBranch, remotes, aheadBehind, changes, lastCommit] = await Promise.all([
      this.getCurrentBranch(validated),
      this.getRemotes(validated),
      this.getAheadBehind(validated),
      this.getChanges(validated),
      this.getLastCommit(validated),
    ]);

    const stagedCount = changes.staged.length;
    const unstagedCount = changes.unstaged.length;
    const isClean = stagedCount === 0 && unstagedCount === 0;

    return {
      name: repoName,
      path: validated,
      isGitRepo: true,
      currentBranch,
      remotes,
      isClean,
      changedFilesCount: unstagedCount + stagedCount,
      stagedFilesCount: stagedCount,
      ahead: aheadBehind.ahead,
      behind: aheadBehind.behind,
      lastCommit,
    };
  }

  public async getBranches(repoPath: string): Promise<{ local: BranchInfo[]; remote: BranchInfo[]; current: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    const currentBranch = await this.getCurrentBranch(validated);

    // List local branches with upstream and last commit info
    const { stdout: localOut } = await this.runner.executeGit(
      validated,
      ['branch', '--list', '--format=%(refname:short)%x1f%(upstream:short)%x1f%(objectname:short)%x1f%(subject)'],
      { isExclusive: false }
    );

    const localBranches: BranchInfo[] = [];
    const localLines = localOut.split('\n').filter(Boolean);
    for (const line of localLines) {
      const [name, upstream, hash, subject] = line.split('\x1f');
      if (name) {
        localBranches.push({
          name: name.trim(),
          isCurrent: name.trim() === currentBranch,
          isRemote: false,
          upstream: upstream ? upstream.trim() : undefined,
          lastCommitHash: hash?.trim(),
          lastCommitMessage: subject?.trim(),
        });
      }
    }

    // List remote branches
    const remoteBranches: BranchInfo[] = [];
    try {
      const { stdout: remoteOut } = await this.runner.executeGit(
        validated,
        ['branch', '-r', '--format=%(refname:short)%x1f%(objectname:short)%x1f%(subject)'],
        { isExclusive: false }
      );
      const remoteLines = remoteOut.split('\n').filter(Boolean);
      for (const line of remoteLines) {
        const [name, hash, subject] = line.split('\x1f');
        if (name && !name.includes('/HEAD')) {
          remoteBranches.push({
            name: name.trim(),
            isCurrent: false,
            isRemote: true,
            lastCommitHash: hash?.trim(),
            lastCommitMessage: subject?.trim(),
          });
        }
      }
    } catch {
      // Remote branches might not exist
    }

    return {
      local: localBranches,
      remote: remoteBranches,
      current: currentBranch,
    };
  }

  public async checkoutBranch(repoPath: string, branchName: string, createNew = false): Promise<{ message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    this.runner.validateBranchName(branchName);

    // Safety check for uncommitted changes
    const changes = await this.getChanges(validated);
    const totalChanges = changes.unstaged.length + changes.staged.length;

    const args = createNew ? ['checkout', '-b', branchName] : ['checkout', branchName];

    try {
      await this.runner.executeGit(validated, args, {
        operationName: `git ${args.join(' ')}`,
        isExclusive: true,
      });
      return { message: `Switched to branch '${branchName}'` };
    } catch (err: any) {
      if (err.message && err.message.includes('Your local changes to the following files would be overwritten')) {
        const error = new Error('Switching branches was aborted because local changes would be overwritten.');
        (error as any).errorCode = 'UNCOMMITTED_CHANGES_CONFLICT';
        (error as any).uncommittedCount = totalChanges;
        throw error;
      }
      throw err;
    }
  }

  public async createBranch(repoPath: string, branchName: string, startPoint?: string): Promise<{ message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    this.runner.validateBranchName(branchName);
    const args = ['branch', branchName];
    if (startPoint) {
      this.runner.validateBranchName(startPoint);
      args.push(startPoint);
    }
    await this.runner.executeGit(validated, args, {
      operationName: `git ${args.join(' ')}`,
      isExclusive: true,
    });
    return { message: `Branch '${branchName}' created successfully` };
  }

  public async deleteBranch(repoPath: string, branchName: string, force = false): Promise<{ message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    this.runner.validateBranchName(branchName);

    const settings = this.getSettings(validated);
    if (!settings.allowBranchDelete) {
      const err = new Error('Branch deletion is currently disabled in repository settings.');
      (err as any).errorCode = 'BRANCH_DELETE_DISABLED';
      throw err;
    }

    const current = await this.getCurrentBranch(validated);
    if (branchName === current) {
      throw new Error(`Cannot delete active branch '${branchName}'. Checkout another branch first.`);
    }

    const flag = force ? '-D' : '-d';
    await this.runner.executeGit(validated, ['branch', flag, branchName], {
      operationName: `git branch ${flag} ${branchName}`,
      isExclusive: true,
    });
    return { message: `Branch '${branchName}' deleted successfully` };
  }

  public async getCommits(repoPath: string, limit = 50, skip = 0): Promise<CommitSummary[]> {
    const validated = this.runner.validateRepoPath(repoPath);
    const format = '%H%x1f%h%x1f%an%x1f%ae%x1f%aI%x1f%ar%x1f%s%x1f%P';
    try {
      const { stdout } = await this.runner.executeGit(
        validated,
        ['log', `-n`, `${Math.min(limit, 200)}`, `--skip=${skip}`, `--format=${format}`],
        { isExclusive: false }
      );

      const commits: CommitSummary[] = [];
      const lines = stdout.split('\n').filter(Boolean);
      for (const line of lines) {
        const parts = line.split('\x1f');
        if (parts.length >= 7) {
          commits.push({
            hash: parts[0],
            shortHash: parts[1],
            author: parts[2],
            authorEmail: parts[3],
            date: parts[4],
            relativeDate: parts[5],
            message: parts[6],
            parents: parts[7] ? parts[7].split(' ') : [],
          });
        }
      }
      return commits;
    } catch {
      return [];
    }
  }

  public async getCommitDetails(repoPath: string, hash: string): Promise<CommitDetail> {
    const validated = this.runner.validateRepoPath(repoPath);
    this.runner.validateCommitHash(hash);

    const format = '%H%x1f%h%x1f%an%x1f%ae%x1f%aI%x1f%ar%x1f%s%x1f%P%x1f%B';
    const { stdout: commitInfo } = await this.runner.executeGit(
      validated,
      ['show', '-s', `--format=${format}`, hash],
      { isExclusive: false }
    );

    const parts = commitInfo.split('\x1f');
    if (parts.length < 7) {
      throw new Error(`Commit not found: ${hash}`);
    }

    // Get changed files with numstat
    const { stdout: numstatOut } = await this.runner.executeGit(
      validated,
      ['show', '--numstat', '--format=', hash],
      { isExclusive: false }
    );

    // Get status (M, A, D, R)
    const { stdout: nameStatusOut } = await this.runner.executeGit(
      validated,
      ['show', '--name-status', '--format=', hash],
      { isExclusive: false }
    );

    const statusMap = new Map<string, 'M' | 'A' | 'D' | 'R'>();
    for (const line of nameStatusOut.split('\n').filter(Boolean)) {
      const p = line.split('\t');
      if (p.length >= 2) {
        const rawStatus = p[0].charAt(0).toUpperCase();
        const filePath = p[p.length - 1];
        statusMap.set(filePath, (rawStatus as any) || 'M');
      }
    }

    let totalAdditions = 0;
    let totalDeletions = 0;
    const files: CommitDetail['files'] = [];

    for (const line of numstatOut.split('\n').filter(Boolean)) {
      const [addStr, delStr, filePath] = line.split('\t');
      if (filePath) {
        const additions = addStr === '-' ? 0 : parseInt(addStr, 10) || 0;
        const deletions = delStr === '-' ? 0 : parseInt(delStr, 10) || 0;
        totalAdditions += additions;
        totalDeletions += deletions;
        files.push({
          path: filePath,
          status: statusMap.get(filePath) || 'M',
          additions,
          deletions,
        });
      }
    }

    return {
      hash: parts[0],
      shortHash: parts[1],
      author: parts[2],
      authorEmail: parts[3],
      date: parts[4],
      relativeDate: parts[5],
      message: parts[7] || parts[6],
      parents: parts[7] ? parts[7].split(' ') : [],
      files,
      totalAdditions,
      totalDeletions,
    };
  }

  public async getCommitDiff(repoPath: string, hash: string, specificFile?: string): Promise<string> {
    const validated = this.runner.validateRepoPath(repoPath);
    this.runner.validateCommitHash(hash);

    const args = ['show', '--unified=3', hash];
    if (specificFile) {
      const validatedFile = this.runner.validateRelativePath(validated, specificFile);
      args.push('--', validatedFile);
    }

    const { stdout } = await this.runner.executeGit(validated, args, { isExclusive: false });
    return stdout;
  }

  public async getChanges(repoPath: string): Promise<{ unstaged: ChangeFile[]; staged: ChangeFile[]; conflicts: string[] }> {
    const validated = this.runner.validateRepoPath(repoPath);

    // git status --porcelain=v1 -uall
    let stdout = '';
    try {
      const res = await this.runner.executeGit(validated, ['status', '--porcelain=v1', '-uall'], { isExclusive: false });
      stdout = res.stdout;
    } catch {
      return { unstaged: [], staged: [], conflicts: [] };
    }

    const unstaged: ChangeFile[] = [];
    const staged: ChangeFile[] = [];
    const conflicts: string[] = [];

    const lines = stdout.split('\n').filter(Boolean);
    for (const line of lines) {
      if (line.length < 3) continue;
      const indexStatus = line.charAt(0);
      const workTreeStatus = line.charAt(1);
      const rawPath = line.substring(3).trim();
      const filePath = rawPath.replace(/^"|"$/g, '');

      // Check conflicts (UU, AA, DD, etc.)
      if (indexStatus === 'U' || workTreeStatus === 'U' || (indexStatus === 'A' && workTreeStatus === 'A')) {
        conflicts.push(filePath);
        continue;
      }

      // Untracked
      if (indexStatus === '?' && workTreeStatus === '?') {
        unstaged.push({
          path: filePath,
          staged: false,
          status: '?',
          statusDescription: 'Untracked file',
        });
        continue;
      }

      // Staged changes
      if (indexStatus !== ' ' && indexStatus !== '?') {
        staged.push({
          path: filePath,
          staged: true,
          status: (indexStatus as any) || 'M',
          statusDescription: this.describeStatus(indexStatus, true),
        });
      }

      // Unstaged changes
      if (workTreeStatus !== ' ' && workTreeStatus !== '?') {
        unstaged.push({
          path: filePath,
          staged: false,
          status: (workTreeStatus as any) || 'M',
          statusDescription: this.describeStatus(workTreeStatus, false),
        });
      }
    }

    return { unstaged, staged, conflicts };
  }

  private describeStatus(code: string, staged: boolean): string {
    const target = staged ? 'staged' : 'unstaged';
    switch (code) {
      case 'M': return `Modified (${target})`;
      case 'A': return `New file (${target})`;
      case 'D': return `Deleted (${target})`;
      case 'R': return `Renamed (${target})`;
      case 'C': return `Copied (${target})`;
      default: return `Changed (${target})`;
    }
  }

  public async getFileDiff(repoPath: string, filePath: string, staged = false): Promise<string> {
    const validated = this.runner.validateRepoPath(repoPath);
    const validRelativePath = this.runner.validateRelativePath(validated, filePath);

    const args = ['diff', '--unified=3'];
    if (staged) {
      args.push('--cached');
    }
    args.push('--', validRelativePath);

    const { stdout } = await this.runner.executeGit(validated, args, { isExclusive: false });
    if (!stdout && !staged) {
      // Check if it's untracked file, show full content as additions
      try {
        const untrackedDiff = await this.runner.executeGit(
          validated,
          ['diff', '--no-index', '/dev/null', validRelativePath],
          { isExclusive: false }
        );
        return untrackedDiff.stdout;
      } catch (diffErr: any) {
        // diff --no-index exits with 1 when differences exist
        if (diffErr.stdout) {
          return diffErr.stdout;
        }
      }
    }
    return stdout;
  }

  public async stageFiles(repoPath: string, filePaths: string[]): Promise<{ message: string; stagedCount: number }> {
    const validated = this.runner.validateRepoPath(repoPath);
    if (!filePaths || filePaths.length === 0) {
      throw new Error('No files specified to stage.');
    }
    const safePaths = filePaths.map((f) => this.runner.validateRelativePath(validated, f));
    await this.runner.executeGit(validated, ['add', '--', ...safePaths], {
      operationName: `git add -- ${safePaths.length} file(s)`,
      isExclusive: true,
    });
    return { message: `Staged ${safePaths.length} file(s)`, stagedCount: safePaths.length };
  }

  public async stageAll(repoPath: string): Promise<{ message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    await this.runner.executeGit(validated, ['add', '-A'], {
      operationName: 'git add -A',
      isExclusive: true,
    });
    return { message: 'Staged all changes' };
  }

  public async unstageFiles(repoPath: string, filePaths: string[]): Promise<{ message: string; unstagedCount: number }> {
    const validated = this.runner.validateRepoPath(repoPath);
    if (!filePaths || filePaths.length === 0) {
      throw new Error('No files specified to unstage.');
    }
    const safePaths = filePaths.map((f) => this.runner.validateRelativePath(validated, f));

    // Try git restore --staged first, fallback to git reset HEAD
    try {
      await this.runner.executeGit(validated, ['restore', '--staged', '--', ...safePaths], {
        operationName: `git restore --staged -- ${safePaths.length} file(s)`,
        isExclusive: true,
      });
    } catch {
      await this.runner.executeGit(validated, ['reset', 'HEAD', '--', ...safePaths], {
        operationName: `git reset HEAD -- ${safePaths.length} file(s)`,
        isExclusive: true,
      });
    }
    return { message: `Unstaged ${safePaths.length} file(s)`, unstagedCount: safePaths.length };
  }

  public async unstageAll(repoPath: string): Promise<{ message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    try {
      await this.runner.executeGit(validated, ['restore', '--staged', '.'], {
        operationName: 'git restore --staged .',
        isExclusive: true,
      });
    } catch {
      await this.runner.executeGit(validated, ['reset', 'HEAD'], {
        operationName: 'git reset HEAD',
        isExclusive: true,
      });
    }
    return { message: 'Unstaged all changes' };
  }

  public async discardFiles(repoPath: string, filePaths: string[]): Promise<{ message: string; discardedCount: number }> {
    const validated = this.runner.validateRepoPath(repoPath);
    if (!filePaths || filePaths.length === 0) {
      throw new Error('No files specified to discard.');
    }
    const safePaths = filePaths.map((f) => this.runner.validateRelativePath(validated, f));

    // Restore tracked modified files
    try {
      await this.runner.executeGit(validated, ['restore', '--', ...safePaths], {
        operationName: `git restore -- ${safePaths.length} file(s)`,
        isExclusive: true,
      });
    } catch {
      await this.runner.executeGit(validated, ['checkout', '--', ...safePaths], {
        operationName: `git checkout -- ${safePaths.length} file(s)`,
        isExclusive: true,
      });
    }

    // Clean untracked files if any
    try {
      await this.runner.executeGit(validated, ['clean', '-f', '--', ...safePaths], {
        operationName: `git clean -f -- ${safePaths.length} file(s)`,
        isExclusive: true,
      });
    } catch {
      // Ignored if files weren't untracked
    }

    return { message: `Discarded modifications in ${safePaths.length} file(s)`, discardedCount: safePaths.length };
  }

  public async commit(repoPath: string, message: string, pushAfter = false): Promise<{ commitHash: string; message: string; pushed?: boolean }> {
    const validated = this.runner.validateRepoPath(repoPath);
    const trimmedMessage = (message || '').trim();
    if (!trimmedMessage) {
      throw new Error('Commit message cannot be empty.');
    }

    // Check if anything is staged
    const changes = await this.getChanges(validated);
    if (changes.staged.length === 0) {
      const err = new Error('No staged changes available to commit. Please stage files first.');
      (err as any).errorCode = 'NO_STAGED_CHANGES';
      throw err;
    }

    const res = await this.runner.executeGit(validated, ['commit', '-m', trimmedMessage], {
      operationName: `git commit -m "${trimmedMessage.substring(0, 30)}..."`,
      isExclusive: true,
    });

    const hashRes = await this.runner.executeGit(validated, ['rev-parse', 'HEAD'], { isExclusive: false });
    const commitHash = hashRes.stdout.trim();

    let pushed = false;
    if (pushAfter) {
      await this.push(validated);
      pushed = true;
    }

    return {
      commitHash,
      message: `Committed ${changes.staged.length} file(s) successfully (${commitHash.substring(0, 7)})`,
      pushed,
    };
  }

  public async fetch(repoPath: string): Promise<{ message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    await this.runner.executeGit(validated, ['fetch', '--all', '--prune'], {
      operationName: 'git fetch --all --prune',
      isExclusive: true,
      timeoutMs: 60000,
    });
    return { message: 'Fetch completed successfully' };
  }

  public async pull(repoPath: string): Promise<{ message: string; conflictFiles?: string[] }> {
    const validated = this.runner.validateRepoPath(repoPath);

    // Pre-check fetch
    try {
      await this.fetch(validated);
    } catch (e: any) {
      // Continue to pull or catch auth failure
      if (e.message && (e.message.includes('Authentication failed') || e.message.includes('Permission denied'))) {
        const authErr = new Error('Git authentication failed. Please verify your repository credentials or SSH key.');
        (authErr as any).errorCode = 'GIT_AUTH_FAILED';
        throw authErr;
      }
    }

    try {
      const res = await this.runner.executeGit(validated, ['pull', '--ff-only'], {
        operationName: 'git pull --ff-only',
        isExclusive: true,
        timeoutMs: 60000,
      });
      return { message: res.stdout || 'Pull completed successfully (fast-forward).' };
    } catch (err: any) {
      const output = err.message || '';
      if (output.includes('Not possible to fast-forward') || output.includes('divergent branches')) {
        // Divergence detected
        const divErr = new Error('Pull rejected: Local and remote branches have diverged (non fast-forward).');
        (divErr as any).errorCode = 'PULL_DIVERGENT';
        throw divErr;
      }
      if (output.includes('CONFLICT') || output.includes('Automatic merge failed')) {
        const changes = await this.getChanges(validated);
        const confErr = new Error('Pull stopped because merge conflicts were detected.');
        (confErr as any).errorCode = 'MERGE_CONFLICT';
        (confErr as any).conflictFiles = changes.conflicts;
        throw confErr;
      }
      if (output.includes('Your local changes to the following files would be overwritten')) {
        const changeErr = new Error('Pull aborted: Local uncommitted changes would be overwritten. Please commit or stash first.');
        (changeErr as any).errorCode = 'UNCOMMITTED_CHANGES';
        throw changeErr;
      }
      throw err;
    }
  }

  public async push(repoPath: string, force = false): Promise<{ message: string }> {
    const validated = this.runner.validateRepoPath(repoPath);
    const settings = this.getSettings(validated);

    if (!settings.allowPush) {
      const err = new Error('Push is disabled in repository settings.');
      (err as any).errorCode = 'PUSH_DISABLED';
      throw err;
    }

    if (force && !settings.allowForcePush) {
      const err = new Error('Force push is disabled in repository settings.');
      (err as any).errorCode = 'FORCE_PUSH_DISABLED';
      throw err;
    }

    const currentBranch = await this.getCurrentBranch(validated);
    const remotes = await this.getRemotes(validated);
    const remoteName = remotes[0]?.name || 'origin';

    const args = ['push', remoteName, currentBranch];
    if (force) {
      args.push('--force-with-lease');
    }

    try {
      const res = await this.runner.executeGit(validated, args, {
        operationName: `git push ${remoteName} ${currentBranch}${force ? ' --force-with-lease' : ''}`,
        isExclusive: true,
        timeoutMs: 90000,
      });
      return { message: res.stderr || res.stdout || `Pushed changes to ${remoteName}/${currentBranch}` };
    } catch (err: any) {
      const output = err.message || '';
      if (output.includes('fetch first') || output.includes('non-fast-forward') || output.includes('Updates were rejected')) {
        const rejectErr = new Error('Push rejected: The remote branch contains commits that are not present locally. Pull first.');
        (rejectErr as any).errorCode = 'PUSH_REJECTED';
        throw rejectErr;
      }
      if (output.includes('Authentication failed') || output.includes('Permission denied')) {
        const authErr = new Error('Push authentication failed. Please verify your repository write credentials.');
        (authErr as any).errorCode = 'GIT_AUTH_FAILED';
        throw authErr;
      }
      throw err;
    }
  }

  public getSettings(repoPath: string): GitSettings {
    const validated = path.resolve(repoPath || process.cwd());
    const sec = securitySettings[validated] || {
      allowPush: true,
      allowBranchDelete: true,
      allowForcePush: false,
    };

    return {
      userName: '',
      userEmail: '',
      defaultBranch: 'main',
      allowPush: sec.allowPush,
      allowBranchDelete: sec.allowBranchDelete,
      allowForcePush: sec.allowForcePush,
    };
  }

  public async getFullSettings(repoPath: string): Promise<GitSettings> {
    const validated = this.runner.validateRepoPath(repoPath);
    let userName = '';
    let userEmail = '';
    let defaultBranch = 'main';

    try {
      const nameRes = await this.runner.executeGit(validated, ['config', '--get', 'user.name'], { isExclusive: false });
      userName = nameRes.stdout.trim();
    } catch {}

    try {
      const emailRes = await this.runner.executeGit(validated, ['config', '--get', 'user.email'], { isExclusive: false });
      userEmail = emailRes.stdout.trim();
    } catch {}

    try {
      const branchRes = await this.runner.executeGit(validated, ['config', '--get', 'init.defaultBranch'], { isExclusive: false });
      defaultBranch = branchRes.stdout.trim() || 'main';
    } catch {}

    const sec = securitySettings[validated] || {
      allowPush: true,
      allowBranchDelete: true,
      allowForcePush: false,
    };

    return {
      userName,
      userEmail,
      defaultBranch,
      allowPush: sec.allowPush,
      allowBranchDelete: sec.allowBranchDelete,
      allowForcePush: sec.allowForcePush,
    };
  }

  public async updateSettings(repoPath: string, updates: Partial<GitSettings>): Promise<GitSettings> {
    const validated = this.runner.validateRepoPath(repoPath);

    if (updates.userName !== undefined) {
      await this.runner.executeGit(validated, ['config', 'user.name', updates.userName], { isExclusive: true });
    }
    if (updates.userEmail !== undefined) {
      await this.runner.executeGit(validated, ['config', 'user.email', updates.userEmail], { isExclusive: true });
    }

    const currentSec = securitySettings[validated] || {
      allowPush: true,
      allowBranchDelete: true,
      allowForcePush: false,
    };

    securitySettings[validated] = {
      allowPush: updates.allowPush !== undefined ? updates.allowPush : currentSec.allowPush,
      allowBranchDelete: updates.allowBranchDelete !== undefined ? updates.allowBranchDelete : currentSec.allowBranchDelete,
      allowForcePush: updates.allowForcePush !== undefined ? updates.allowForcePush : currentSec.allowForcePush,
    };

    return this.getFullSettings(validated);
  }
}
