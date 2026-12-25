import { execFile } from 'child_process';
import path from 'path';
import fs from 'fs';

export interface OperationLog {
  id: string;
  command: string;
  args: string[];
  repoPath: string;
  timestamp: string;
  durationMs: number;
  success: boolean;
  exitCode: number | null;
  output: string;
  error?: string;
}

export class GitProcessRunner {
  private static instance: GitProcessRunner;
  private isLocked = false;
  private activeOperation: string | null = null;
  private logs: OperationLog[] = [];
  private maxLogs = 60;

  private constructor() {}

  public static getInstance(): GitProcessRunner {
    if (!GitProcessRunner.instance) {
      GitProcessRunner.instance = new GitProcessRunner();
    }
    return GitProcessRunner.instance;
  }

  public getLockStatus(): { isLocked: boolean; activeOperation: string | null } {
    return { isLocked: this.isLocked, activeOperation: this.activeOperation };
  }

  public getLogs(): OperationLog[] {
    return [...this.logs];
  }

  public clearLogs(): void {
    this.logs = [];
  }

  public maskSecrets(text: string): string {
    if (!text) return '';
    return text
      // Mask basic auth URLs: https://user:password@github.com
      .replace(/(https?:\/\/)([^:@\s]+):([^@\s]+)@/g, '$1$2:***@')
      // Mask GitHub tokens ghp_..., gho_..., etc.
      .replace(/gh[pousr]_[A-Za-z0-9_]{16,}/g, 'ghp_***')
      // Mask Bearer tokens
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer ***')
      // Mask password in key-value pairs
      .replace(/(password|passwd|secret|token)\s*=\s*[^\s;&]+/gi, '$1=***');
  }

  public validateRepoPath(repoPath: string): string {
    if (!repoPath || typeof repoPath !== 'string') {
      throw new Error('Invalid repository path specified.');
    }
    const resolved = path.resolve(repoPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Directory does not exist: ${resolved}`);
    }
    const stats = fs.statSync(resolved);
    if (!stats.isDirectory()) {
      throw new Error(`Path is not a directory: ${resolved}`);
    }
    return resolved;
  }

  public validateRelativePath(repoPath: string, relativeFilePath: string): string {
    if (!relativeFilePath || typeof relativeFilePath !== 'string') {
      throw new Error('Invalid file path.');
    }
    const resolved = path.resolve(repoPath, relativeFilePath);
    const normalizedRepo = path.resolve(repoPath);
    if (!resolved.startsWith(normalizedRepo)) {
      throw new Error(`Security violation: Path traversal outside repository root: ${relativeFilePath}`);
    }
    return path.relative(normalizedRepo, resolved);
  }

  public validateBranchName(branchName: string): void {
    if (!branchName || typeof branchName !== 'string') {
      throw new Error('Branch name cannot be empty.');
    }
    // Prevent command injection flags or invalid git branch ref formats
    if (branchName.startsWith('-') || branchName.includes('..') || branchName.includes('@{') || branchName.endsWith('.lock')) {
      throw new Error(`Invalid branch name format: ${branchName}`);
    }
    const validBranchRegex = /^[a-zA-Z0-9_\-\./]+$/;
    if (!validBranchRegex.test(branchName)) {
      throw new Error(`Branch name contains invalid characters: ${branchName}`);
    }
  }

  public validateCommitHash(hash: string): void {
    if (!hash || typeof hash !== 'string') {
      throw new Error('Commit hash cannot be empty.');
    }
    if (!/^[0-9a-fA-F]{4,40}$/.test(hash)) {
      throw new Error(`Invalid commit hash: ${hash}`);
    }
  }

  /**
   * Executes a Git command safely with argument arrays and concurrency locking
   */
  public async executeGit(
    repoPath: string,
    args: string[],
    options: {
      operationName?: string;
      isExclusive?: boolean;
      timeoutMs?: number;
    } = {}
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const validatedRepo = this.validateRepoPath(repoPath);
    const operationName = options.operationName || `git ${args[0] || 'command'}`;
    const isExclusive = options.isExclusive ?? (args[0] !== 'status' && args[0] !== 'log' && args[0] !== 'diff' && args[0] !== 'rev-parse' && args[0] !== 'branch');

    if (isExclusive && this.isLocked) {
      throw new Error(
        `Operation in progress: Cannot run '${operationName}' because another Git operation (${this.activeOperation}) is currently executing.`
      );
    }

    if (isExclusive) {
      this.isLocked = true;
      this.activeOperation = operationName;
    }

    const startTime = Date.now();
    const commandDisplay = `git ${args.join(' ')}`;

    return new Promise((resolve, reject) => {
      const timeout = options.timeoutMs || 45000;
      execFile(
        'git',
        args,
        {
          cwd: validatedRepo,
          timeout,
          maxBuffer: 25 * 1024 * 1024,
          env: {
            ...process.env,
            LC_ALL: 'C.UTF-8',
            GIT_TERMINAL_PROMPT: '0', // never hang on interactive password prompts
          },
        },
        (error, stdout, stderr) => {
          const durationMs = Date.now() - startTime;
          const exitCode = error?.code !== undefined ? (typeof error.code === 'number' ? error.code : 1) : 0;
          const maskedStdout = this.maskSecrets(stdout?.toString() || '');
          const maskedStderr = this.maskSecrets(stderr?.toString() || '');

          if (isExclusive) {
            this.isLocked = false;
            this.activeOperation = null;
          }

          const logEntry: OperationLog = {
            id: Math.random().toString(36).substring(2, 9),
            command: commandDisplay,
            args,
            repoPath: validatedRepo,
            timestamp: new Date().toISOString(),
            durationMs,
            success: !error,
            exitCode,
            output: maskedStdout + (maskedStderr ? (maskedStdout ? '\n' : '') + maskedStderr : ''),
            error: error ? this.maskSecrets(error.message) : undefined,
          };

          this.logs.unshift(logEntry);
          if (this.logs.length > this.maxLogs) {
            this.logs.pop();
          }

          if (error) {
            const enhancedError = new Error(maskedStderr || error.message);
            (enhancedError as any).code = exitCode;
            (enhancedError as any).stdout = maskedStdout;
            (enhancedError as any).stderr = maskedStderr;
            reject(enhancedError);
          } else {
            resolve({
              stdout: maskedStdout,
              stderr: maskedStderr,
              exitCode,
            });
          }
        }
      );
    });
  }
}
