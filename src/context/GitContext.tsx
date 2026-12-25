import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { gitApi } from '../api/gitApi';
import {
  RepositoryInfo,
  QuickStatus,
  OperationLog,
  ActivePage,
  BranchInfo,
  ChangeFile,
} from '../types/git';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  durationMs?: number;
}

interface GitContextType {
  repo: RepositoryInfo | null;
  status: QuickStatus | null;
  isLoading: boolean;
  isRefreshing: boolean;
  isOperating: boolean;
  operatingMessage: string | null;
  activePage: ActivePage;
  setActivePage: (page: ActivePage) => void;
  selectedCommitHash: string | null;
  setSelectedCommitHash: (hash: string | null) => void;
  selectedFilePath: { path: string; staged: boolean } | null;
  setSelectedFilePath: (file: { path: string; staged: boolean } | null) => void;
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  isConsoleOpen: boolean;
  setIsConsoleOpen: (open: boolean) => void;
  toggleConsole: () => void;
  operationLogs: OperationLog[];
  fetchLogs: () => Promise<void>;
  clearLogs: () => Promise<void>;
  connectRepo: (path: string) => Promise<boolean>;
  initRepo: (path: string, branch?: string) => Promise<boolean>;
  disconnectRepo: () => void;
  refresh: () => Promise<void>;
  executeWithLock: <T>(opName: string, action: () => Promise<T>, successMsg?: string) => Promise<T | null>;
  // Modals
  isCommitModalOpen: boolean;
  setIsCommitModalOpen: (open: boolean) => void;
  isPushModalOpen: boolean;
  setIsPushModalOpen: (open: boolean) => void;
  isPullModalOpen: boolean;
  setIsPullModalOpen: (open: boolean) => void;
  isCreateBranchModalOpen: boolean;
  setIsCreateBranchModalOpen: (open: boolean) => void;
  checkoutBranchConfirm: { branch: string; hasChanges: boolean } | null;
  setCheckoutBranchConfirm: (val: { branch: string; hasChanges: boolean } | null) => void;
}

const GitContext = createContext<GitContextType | undefined>(undefined);

export const GitProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [repo, setRepo] = useState<RepositoryInfo | null>(null);
  const [status, setStatus] = useState<QuickStatus | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isOperating, setIsOperating] = useState<boolean>(false);
  const [operatingMessage, setOperatingMessage] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<ActivePage>('dashboard');
  const [selectedCommitHash, setSelectedCommitHash] = useState<string | null>(null);
  const [selectedFilePath, setSelectedFilePath] = useState<{ path: string; staged: boolean } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isConsoleOpen, setIsConsoleOpen] = useState<boolean>(false);
  const [operationLogs, setOperationLogs] = useState<OperationLog[]>([]);

  // Modals state
  const [isCommitModalOpen, setIsCommitModalOpen] = useState(false);
  const [isPushModalOpen, setIsPushModalOpen] = useState(false);
  const [isPullModalOpen, setIsPullModalOpen] = useState(false);
  const [isCreateBranchModalOpen, setIsCreateBranchModalOpen] = useState(false);
  const [checkoutBranchConfirm, setCheckoutBranchConfirm] = useState<{ branch: string; hasChanges: boolean } | null>(null);

  const addToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast: ToastItem = { ...toast, id };
    setToasts((prev) => [...prev, newToast]);

    const duration = toast.durationMs || 5000;
    setTimeout(() => {
      removeToast(id);
    }, duration);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      const logs = await gitApi.getLogs();
      setOperationLogs(logs);
    } catch {
      // Ignored
    }
  }, []);

  const clearLogs = useCallback(async () => {
    try {
      await gitApi.clearLogs();
      setOperationLogs([]);
      addToast({ type: 'info', title: 'Logs cleared', message: 'Operation console log history cleared.' });
    } catch (err: any) {
      addToast({ type: 'error', title: 'Failed to clear logs', message: err.message });
    }
  }, [addToast]);

  const refresh = useCallback(async () => {
    const currentRepo = gitApi.getRepoPath();
    if (!currentRepo) return;

    setIsRefreshing(true);
    try {
      const [repoInfo, quickStatus] = await Promise.all([
        gitApi.getRepositoryInfo(),
        gitApi.getStatus(),
      ]);
      setRepo(repoInfo);
      setStatus(quickStatus);
      await fetchLogs();
    } catch (err: any) {
      // If not a git repo or directory moved
      if (err.errorCode === 'NOT_A_GIT_REPOSITORY' || err.status === 404) {
        setRepo(null);
        setStatus(null);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchLogs]);

  // Connect
  const connectRepo = useCallback(async (path: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const info = await gitApi.connectRepository(path);
      setRepo(info);
      const quickStatus = await gitApi.getStatus();
      setStatus(quickStatus);
      await fetchLogs();
      addToast({
        type: 'success',
        title: 'Repository Connected',
        message: `Connected to ${info.name} (${info.currentBranch})`,
      });
      return true;
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Connection Failed',
        message: err.message || 'Could not connect to the specified repository.',
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [addToast, fetchLogs]);

  // Init
  const initRepo = useCallback(async (path: string, branch = 'main'): Promise<boolean> => {
    setIsLoading(true);
    try {
      const info = await gitApi.initRepository(path, branch);
      setRepo(info);
      const quickStatus = await gitApi.getStatus();
      setStatus(quickStatus);
      await fetchLogs();
      addToast({
        type: 'success',
        title: 'Repository Initialized',
        message: `Initialized new repository at ${info.path}`,
      });
      return true;
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Initialization Failed',
        message: err.message || 'Failed to initialize Git repository.',
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [addToast, fetchLogs]);

  const disconnectRepo = useCallback(() => {
    gitApi.setRepoPath('');
    setRepo(null);
    setStatus(null);
    setSelectedCommitHash(null);
    setSelectedFilePath(null);
    setActivePage('dashboard');
    addToast({
      type: 'info',
      title: 'Repository Disconnected',
      message: 'Choose another repository or initialize one to continue.',
    });
  }, [addToast]);

  const executeWithLock = useCallback(
    async <T,>(opName: string, action: () => Promise<T>, successMsg?: string): Promise<T | null> => {
      if (isOperating) {
        addToast({
          type: 'warning',
          title: 'Operation In Progress',
          message: `Cannot start '${opName}' because another operation is running.`,
        });
        return null;
      }

      setIsOperating(true);
      setOperatingMessage(opName);

      try {
        const result = await action();
        if (successMsg) {
          addToast({
            type: 'success',
            title: 'Operation Completed',
            message: successMsg,
          });
        }
        await refresh();
        return result;
      } catch (err: any) {
        addToast({
          type: 'error',
          title: `${opName} Failed`,
          message: err.message || 'An error occurred during Git execution.',
        });
        await fetchLogs();
        return null;
      } finally {
        setIsOperating(false);
        setOperatingMessage(null);
      }
    },
    [isOperating, addToast, refresh, fetchLogs]
  );

  // Initial load
  useEffect(() => {
    const initApp = async () => {
      setIsLoading(true);
      const savedPath = gitApi.getRepoPath();

      if (savedPath) {
        try {
          const info = await gitApi.connectRepository(savedPath);
          setRepo(info);
          const quickStatus = await gitApi.getStatus();
          setStatus(quickStatus);
          await fetchLogs();
        } catch {
          // If saved repo failed, try current working directory
          try {
            const suggested = await gitApi.getSuggestedPath();
            if (suggested?.currentWorkingDirectory) {
              const info = await gitApi.connectRepository(suggested.currentWorkingDirectory);
              setRepo(info);
              const quickStatus = await gitApi.getStatus();
              setStatus(quickStatus);
              await fetchLogs();
            }
          } catch {
            // Not connected yet
          }
        }
      } else {
        // Try suggested
        try {
          const suggested = await gitApi.getSuggestedPath();
          if (suggested?.currentWorkingDirectory) {
            const info = await gitApi.connectRepository(suggested.currentWorkingDirectory);
            setRepo(info);
            const quickStatus = await gitApi.getStatus();
            setStatus(quickStatus);
            await fetchLogs();
          }
        } catch {
          // Wait for user to connect
        }
      }

      setIsLoading(false);
    };

    initApp();
  }, [fetchLogs]);

  return (
    <GitContext.Provider
      value={{
        repo,
        status,
        isLoading,
        isRefreshing,
        isOperating,
        operatingMessage,
        activePage,
        setActivePage,
        selectedCommitHash,
        setSelectedCommitHash,
        selectedFilePath,
        setSelectedFilePath,
        toasts,
        addToast,
        removeToast,
        isConsoleOpen,
        setIsConsoleOpen,
        toggleConsole: () => setIsConsoleOpen((v) => !v),
        operationLogs,
        fetchLogs,
        clearLogs,
        connectRepo,
        initRepo,
        disconnectRepo,
        refresh,
        executeWithLock,
        isCommitModalOpen,
        setIsCommitModalOpen,
        isPushModalOpen,
        setIsPushModalOpen,
        isPullModalOpen,
        setIsPullModalOpen,
        isCreateBranchModalOpen,
        setIsCreateBranchModalOpen,
        checkoutBranchConfirm,
        setCheckoutBranchConfirm,
      }}
    >
      {children}
    </GitContext.Provider>
  );
};

export const useGit = () => {
  const context = useContext(GitContext);
  if (!context) {
    throw new Error('useGit must be used within a GitProvider');
  }
  return context;
};
