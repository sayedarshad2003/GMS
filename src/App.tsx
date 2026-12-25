/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { GitProvider, useGit } from './context/GitContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { OperationConsole } from './components/layout/OperationConsole';
import { ToastContainer } from './components/common/Toast';
import { ConnectRepoPage } from './pages/ConnectRepoPage';
import { DashboardPage } from './pages/DashboardPage';
import { RepositoryPage } from './pages/RepositoryPage';
import { BranchesPage } from './pages/BranchesPage';
import { CommitsPage } from './pages/CommitsPage';
import { ChangesPage } from './pages/ChangesPage';
import { SettingsPage } from './pages/SettingsPage';
import { CommitModal } from './components/modals/CommitModal';
import { PushModal } from './components/modals/PushModal';
import { PullModal } from './components/modals/PullModal';
import { CheckoutModal } from './components/modals/CheckoutModal';
import { CreateBranchModal } from './components/modals/CreateBranchModal';
import { Loader2 } from 'lucide-react';

const MainAppContent: React.FC = () => {
  const { repo, isLoading, activePage } = useGit();

  if (isLoading && !repo) {
    return (
      <div className="h-screen w-screen bg-neutral-950 flex flex-col items-center justify-center gap-3 text-neutral-400">
        <Loader2 className="w-6 h-6 animate-spin text-sky-400" />
        <span className="text-xs font-mono">Initializing GitStudio...</span>
      </div>
    );
  }

  if (!repo) {
    return (
      <>
        <ConnectRepoPage />
        <ToastContainer />
      </>
    );
  }

  const renderActivePage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'repository':
        return <RepositoryPage />;
      case 'branches':
        return <BranchesPage />;
      case 'commits':
        return <CommitsPage />;
      case 'changes':
        return <ChangesPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="h-screen w-screen bg-neutral-950 text-neutral-100 flex flex-col overflow-hidden font-sans">
      {/* Top Header */}
      <Header />

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <Sidebar />

        {/* Dynamic Page Content */}
        <main className="flex-1 overflow-y-auto bg-neutral-950">
          {renderActivePage()}
        </main>
      </div>

      {/* Collapsible Git Operation Console */}
      <OperationConsole />

      {/* Modals & Dialogs */}
      <CommitModal />
      <PushModal />
      <PullModal />
      <CheckoutModal />
      <CreateBranchModal />

      {/* Toast Notifications */}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <GitProvider>
      <MainAppContent />
    </GitProvider>
  );
}
