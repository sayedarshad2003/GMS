import { Router, Request, Response } from 'express';
import { GitService } from './gitService.js';
import path from 'path';
import fs from 'fs';

export function createGitRouter(): Router {
  const router = Router();
  const gitService = new GitService();
  const runner = gitService.getRunner();

  // Helper to resolve repoPath from header, query, or body, falling back to process.cwd()
  const resolveRepo = (req: Request): string => {
    const raw =
      (req.headers['x-repo-path'] as string) ||
      (req.query.repoPath as string) ||
      (req.body && req.body.repoPath) ||
      process.cwd();
    return path.resolve(raw);
  };

  // Structured response helper
  const sendSuccess = (res: Response, data: any, message = 'Success') => {
    return res.json({
      success: true,
      message,
      data,
    });
  };

  const sendError = (res: Response, error: any, statusCode = 400) => {
    const message = error?.message || 'Git operation failed';
    const errorCode = error?.errorCode || 'GIT_OPERATION_FAILED';
    const details = error?.stderr || error?.stdout || undefined;
    return res.status(statusCode).json({
      success: false,
      message,
      errorCode,
      details,
    });
  };

  // 1. REPOSITORY ENDPOINTS
  router.get('/repository/suggested', (req: Request, res: Response) => {
    const cwd = process.cwd();
    res.json({
      success: true,
      data: {
        currentWorkingDirectory: cwd,
        workspaceName: path.basename(cwd),
      },
    });
  });

  router.post('/repository/connect', async (req: Request, res: Response) => {
    try {
      const requestedPath = req.body?.path ? path.resolve(req.body.path) : process.cwd();
      if (!fs.existsSync(requestedPath)) {
        return sendError(res, { message: `Directory does not exist: ${requestedPath}`, errorCode: 'DIR_NOT_FOUND' }, 404);
      }

      const isGit = await gitService.isInsideWorkTree(requestedPath);
      if (!isGit) {
        return res.status(400).json({
          success: false,
          isGitRepo: false,
          errorCode: 'NOT_A_GIT_REPOSITORY',
          message: 'This directory is not a Git repository.',
          data: {
            path: requestedPath,
            name: path.basename(requestedPath),
          },
        });
      }

      const info = await gitService.getRepositoryInfo(requestedPath);
      return sendSuccess(res, info, 'Repository connected successfully');
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/repository/init', async (req: Request, res: Response) => {
    try {
      const targetPath = req.body?.path ? path.resolve(req.body.path) : process.cwd();
      const initialBranch = req.body?.initialBranch || 'main';

      if (!fs.existsSync(targetPath)) {
        fs.mkdirSync(targetPath, { recursive: true });
      }

      const result = await gitService.initRepository(targetPath, initialBranch);
      const info = await gitService.getRepositoryInfo(targetPath);
      return sendSuccess(res, info, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.get('/repository/info', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const info = await gitService.getRepositoryInfo(repo);
      return sendSuccess(res, info);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.get('/repository/status', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const isGit = await gitService.isInsideWorkTree(repo);
      if (!isGit) {
        return sendError(res, { message: 'Not a Git repository', errorCode: 'NOT_A_GIT_REPO' }, 404);
      }

      const [currentBranch, aheadBehind, changes, lastCommit, remotes] = await Promise.all([
        gitService.getCurrentBranch(repo),
        gitService.getAheadBehind(repo),
        gitService.getChanges(repo),
        gitService.getLastCommit(repo),
        gitService.getRemotes(repo),
      ]);

      const isClean = changes.staged.length === 0 && changes.unstaged.length === 0;

      return sendSuccess(res, {
        currentBranch,
        ahead: aheadBehind.ahead,
        behind: aheadBehind.behind,
        isClean,
        unstagedCount: changes.unstaged.length,
        stagedCount: changes.staged.length,
        conflictCount: changes.conflicts.length,
        hasConflicts: changes.conflicts.length > 0,
        lastCommit,
        remotes,
        lockStatus: runner.getLockStatus(),
      });
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  // 2. BRANCHES ENDPOINTS
  router.get('/branches', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const branches = await gitService.getBranches(repo);
      return sendSuccess(res, branches);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/branches/checkout', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const { branch, createNew } = req.body;
      if (!branch) {
        return sendError(res, { message: 'Branch name is required' }, 400);
      }
      const result = await gitService.checkoutBranch(repo, branch, !!createNew);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/branches/create', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const { branch, startPoint } = req.body;
      if (!branch) {
        return sendError(res, { message: 'Branch name is required' }, 400);
      }
      const result = await gitService.createBranch(repo, branch, startPoint);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.delete('/branches/:branch', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const branch = req.params.branch;
      const force = req.query.force === 'true';
      const result = await gitService.deleteBranch(repo, branch, force);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  // 3. COMMITS ENDPOINTS
  router.get('/commits', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const limit = parseInt(req.query.limit as string, 10) || 50;
      const skip = parseInt(req.query.skip as string, 10) || 0;
      const commits = await gitService.getCommits(repo, limit, skip);
      return sendSuccess(res, commits);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.get('/commits/:hash', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const hash = req.params.hash;
      const commit = await gitService.getCommitDetails(repo, hash);
      return sendSuccess(res, commit);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.get('/commits/:hash/diff', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const hash = req.params.hash;
      const file = req.query.file as string | undefined;
      const diff = await gitService.getCommitDiff(repo, hash, file);
      return sendSuccess(res, { diff, hash, file });
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  // 4. CHANGES / WORKING TREE ENDPOINTS
  router.get('/changes', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const changes = await gitService.getChanges(repo);
      return sendSuccess(res, changes);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.get('/changes/diff', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const filePath = req.query.path as string;
      const staged = req.query.staged === 'true';
      if (!filePath) {
        return sendError(res, { message: 'File path query parameter required' }, 400);
      }
      const diff = await gitService.getFileDiff(repo, filePath, staged);
      return sendSuccess(res, { diff, filePath, staged });
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  // 5. GIT OPERATIONS (STAGE / COMMIT / PULL / PUSH / FETCH)
  router.post('/git/stage', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const { files } = req.body;
      const result = await gitService.stageFiles(repo, files || []);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/stage-all', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const result = await gitService.stageAll(repo);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/unstage', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const { files } = req.body;
      const result = await gitService.unstageFiles(repo, files || []);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/unstage-all', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const result = await gitService.unstageAll(repo);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/discard', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const { files } = req.body;
      const result = await gitService.discardFiles(repo, files || []);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/commit', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const { message, pushAfter } = req.body;
      const result = await gitService.commit(repo, message, !!pushAfter);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/fetch', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const result = await gitService.fetch(repo);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/pull', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const result = await gitService.pull(repo);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/git/push', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const force = req.body?.force === true;
      const result = await gitService.push(repo, force);
      return sendSuccess(res, result, result.message);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  // 6. LOGS & SETTINGS
  router.get('/git/logs', (_req: Request, res: Response) => {
    res.json({
      success: true,
      data: runner.getLogs(),
    });
  });

  router.post('/git/clear-logs', (_req: Request, res: Response) => {
    runner.clearLogs();
    res.json({
      success: true,
      message: 'Operation logs cleared',
    });
  });

  router.get('/settings', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const settings = await gitService.getFullSettings(repo);
      return sendSuccess(res, settings);
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  router.post('/settings', async (req: Request, res: Response) => {
    try {
      const repo = resolveRepo(req);
      const updated = await gitService.updateSettings(repo, req.body || {});
      return sendSuccess(res, updated, 'Settings updated successfully');
    } catch (err: any) {
      return sendError(res, err);
    }
  });

  return router;
}
