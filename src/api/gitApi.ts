import {
  ApiResponse,
  RepositoryInfo,
  BranchInfo,
  CommitSummary,
  CommitDetail,
  ChangeFile,
  OperationLog,
  GitSettings,
  QuickStatus,
} from '../types/git';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

class GitApiClient {
  private currentRepoPath: string = '';

  public setRepoPath(path: string) {
    this.currentRepoPath = path;
    if (typeof window !== 'undefined') {
      localStorage.setItem('gitstudio_repo_path', path);
    }
  }

  public getRepoPath(): string {
    if (!this.currentRepoPath && typeof window !== 'undefined') {
      this.currentRepoPath = localStorage.getItem('gitstudio_repo_path') || '';
    }
    return this.currentRepoPath;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${BASE_URL}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    const repo = this.getRepoPath();
    if (repo && !headers['x-repo-path']) {
      headers['x-repo-path'] = repo;
    }

    try {
      const res = await fetch(url, {
        ...options,
        headers,
      });

      const json: ApiResponse<T> = await res.json().catch(() => ({
        success: false,
        message: `HTTP ${res.status}: ${res.statusText}`,
      }));

      if (!res.ok || json.success === false) {
        const error = new Error(json.message || 'Operation failed');
        (error as any).errorCode = json.errorCode;
        (error as any).details = json.details;
        (error as any).status = res.status;
        (error as any).raw = json;
        throw error;
      }

      return json.data as T;
    } catch (err: any) {
      if (!err.errorCode && err.name === 'TypeError') {
        const networkError = new Error('Cannot connect to Git API server. Please ensure the backend is running.');
        (networkError as any).errorCode = 'NETWORK_ERROR';
        throw networkError;
      }
      throw err;
    }
  }

  // Repository
  public async getSuggestedPath(): Promise<{ currentWorkingDirectory: string; workspaceName: string }> {
    return this.request<{ currentWorkingDirectory: string; workspaceName: string }>('/repository/suggested');
  }

  public async connectRepository(path: string): Promise<RepositoryInfo> {
    const data = await this.request<RepositoryInfo>('/repository/connect', {
      method: 'POST',
      body: JSON.stringify({ path }),
    });
    this.setRepoPath(data.path);
    return data;
  }

  public async initRepository(path: string, initialBranch = 'main'): Promise<RepositoryInfo> {
    const data = await this.request<RepositoryInfo>('/repository/init', {
      method: 'POST',
      body: JSON.stringify({ path, initialBranch }),
    });
    this.setRepoPath(data.path);
    return data;
  }

  public async getRepositoryInfo(): Promise<RepositoryInfo> {
    return this.request<RepositoryInfo>('/repository/info');
  }

  public async getStatus(): Promise<QuickStatus> {
    return this.request<QuickStatus>('/repository/status');
  }

  // Branches
  public async getBranches(): Promise<{ local: BranchInfo[]; remote: BranchInfo[]; current: string }> {
    return this.request<{ local: BranchInfo[]; remote: BranchInfo[]; current: string }>('/branches');
  }

  public async checkoutBranch(branch: string, createNew = false): Promise<{ message: string }> {
    return this.request<{ message: string }>('/branches/checkout', {
      method: 'POST',
      body: JSON.stringify({ branch, createNew }),
    });
  }

  public async createBranch(branch: string, startPoint?: string): Promise<{ message: string }> {
    return this.request<{ message: string }>('/branches/create', {
      method: 'POST',
      body: JSON.stringify({ branch, startPoint }),
    });
  }

  public async deleteBranch(branch: string, force = false): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/branches/${encodeURIComponent(branch)}?force=${force}`, {
      method: 'DELETE',
    });
  }

  // Commits
  public async getCommits(limit = 50, skip = 0): Promise<CommitSummary[]> {
    return this.request<CommitSummary[]>(`/commits?limit=${limit}&skip=${skip}`);
  }

  public async getCommit(hash: string): Promise<CommitDetail> {
    return this.request<CommitDetail>(`/commits/${encodeURIComponent(hash)}`);
  }

  public async getCommitDiff(hash: string, file?: string): Promise<{ diff: string; hash: string; file?: string }> {
    const query = file ? `?file=${encodeURIComponent(file)}` : '';
    return this.request<{ diff: string; hash: string; file?: string }>(`/commits/${encodeURIComponent(hash)}/diff${query}`);
  }

  // Changes
  public async getChanges(): Promise<{ unstaged: ChangeFile[]; staged: ChangeFile[]; conflicts: string[] }> {
    return this.request<{ unstaged: ChangeFile[]; staged: ChangeFile[]; conflicts: string[] }>('/changes');
  }

  public async getFileDiff(filePath: string, staged = false): Promise<{ diff: string; filePath: string; staged: boolean }> {
    const query = `?path=${encodeURIComponent(filePath)}&staged=${staged}`;
    return this.request<{ diff: string; filePath: string; staged: boolean }>(`/changes/diff${query}`);
  }

  // Git Operations
  public async stageFiles(files: string[]): Promise<{ message: string; stagedCount: number }> {
    return this.request<{ message: string; stagedCount: number }>('/git/stage', {
      method: 'POST',
      body: JSON.stringify({ files }),
    });
  }

  public async stageAll(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/git/stage-all', {
      method: 'POST',
    });
  }

  public async unstageFiles(files: string[]): Promise<{ message: string; unstagedCount: number }> {
    return this.request<{ message: string; unstagedCount: number }>('/git/unstage', {
      method: 'POST',
      body: JSON.stringify({ files }),
    });
  }

  public async unstageAll(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/git/unstage-all', {
      method: 'POST',
    });
  }

  public async discardFiles(files: string[]): Promise<{ message: string; discardedCount: number }> {
    return this.request<{ message: string; discardedCount: number }>('/git/discard', {
      method: 'POST',
      body: JSON.stringify({ files }),
    });
  }

  public async commit(message: string, pushAfter = false): Promise<{ commitHash: string; message: string; pushed?: boolean }> {
    return this.request<{ commitHash: string; message: string; pushed?: boolean }>('/git/commit', {
      method: 'POST',
      body: JSON.stringify({ message, pushAfter }),
    });
  }

  public async fetch(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/git/fetch', {
      method: 'POST',
    });
  }

  public async pull(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/git/pull', {
      method: 'POST',
    });
  }

  public async push(force = false): Promise<{ message: string }> {
    return this.request<{ message: string }>('/git/push', {
      method: 'POST',
      body: JSON.stringify({ force }),
    });
  }

  // Logs & Settings
  public async getLogs(): Promise<OperationLog[]> {
    return this.request<OperationLog[]>('/git/logs');
  }

  public async clearLogs(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/git/clear-logs', {
      method: 'POST',
    });
  }

  public async getSettings(): Promise<GitSettings> {
    return this.request<GitSettings>('/settings');
  }

  public async updateSettings(settings: Partial<GitSettings>): Promise<GitSettings> {
    return this.request<GitSettings>('/settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  }
}

export const gitApi = new GitApiClient();
