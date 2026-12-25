# GitStudio — Professional Git Repository Management Dashboard

GitStudio is a modern, developer-grade repository management dashboard built with **React + Vite + TypeScript** and backed by a secure REST API and safe Git process runner.

Inspired by GitHub Desktop, VS Code Source Control, and Linear, GitStudio provides visual branch management, interactive hunk/file diff inspection, safe file-by-file staging, commit creation, and remote synchronization (Fetch, Pull, Push) without touching the terminal.

---

## Architecture Overview

```text
React Vite Frontend (Port 3000)
        │
        │ REST API (/api/*)
        ▼
ASP.NET Core Web API (or Node Express Dev Server)
        │
        │ Safe process execution (argument arrays, no shell interpolation)
        ▼
Local Git CLI (git rev-parse, git status, git log, git diff, etc.)
        │
        ▼
Local Git Repository Worktree
```

The application strictly enforces:
- **Never executes arbitrary user commands** (`POST /api/execute` with arbitrary strings is prohibited).
- **Strict path traversal defense** (`path.resolve` checking and repository containment verification).
- **Argument isolation** using process argument arrays (e.g. `['add', '--', file1, file2]`).
- **Secret masking** for GitHub tokens (`ghp_***`), Basic Auth passwords, and Bearer tokens in logs.
- **Global operation locking** to prevent concurrent mutations (e.g. pulling while checking out).

---

## 1. Quick Start

### Option A: AI Studio / Node Full-Stack Environment (All-in-One)

The full-stack development server serves both the Express Git API and the React SPA with Vite middleware:

```bash
# 1. Install dependencies
npm install

# 2. Run the application
npm run dev
```

Visit `http://localhost:3000` to access the dashboard.

### Option B: ASP.NET Core Backend + React Vite Frontend

GitStudio includes a complete production-ready **ASP.NET Core Web API** in `GitManager.Api/`.

#### 1. Run ASP.NET Core API

```bash
cd GitManager.Api
dotnet restore
dotnet run
```

The ASP.NET Core service runs at `https://localhost:7001` (or `http://localhost:5000`) and serves Swagger documentation at `/swagger`.

#### 2. Run Frontend Connected to ASP.NET Core

Set the API base URL in `.env`:

```env
VITE_API_BASE_URL=https://localhost:7001/api
```

Then start the Vite frontend:

```bash
npm install
npm run dev
```

---

## 2. API Endpoints Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/repository/connect` | Validates and connects to a repository path (`git rev-parse --is-inside-work-tree`) |
| `POST` | `/api/repository/init` | Initializes a new Git repository (`git init -b main`) |
| `GET` | `/api/repository/info` | Retrieves full repository info (remotes, branch, clean status, ahead/behind) |
| `GET` | `/api/repository/status` | Returns quick status, counts, and lock state |
| `GET` | `/api/branches` | Lists all local and remote tracking branches |
| `POST` | `/api/branches/checkout` | Checks out a branch (with safety checks for uncommitted changes) |
| `POST` | `/api/branches/create` | Creates a new branch from current HEAD or commit |
| `DELETE` | `/api/branches/{branch}` | Deletes an inactive local branch |
| `GET` | `/api/commits` | Returns structured commit log with authors, dates, and hashes |
| `GET` | `/api/commits/{hash}` | Returns commit metadata and list of changed files with additions/deletions |
| `GET` | `/api/commits/{hash}/diff` | Returns unified diff for an entire commit or single file |
| `GET` | `/api/changes` | Returns unstaged, staged, and conflicted files in the working tree |
| `GET` | `/api/changes/diff?path={p}&staged={bool}` | Returns unified diff for a working tree or index file |
| `POST` | `/api/git/stage` | Stages selected files (`git add -- file1 file2`) |
| `POST` | `/api/git/stage-all` | Stages all modified and untracked files (`git add -A`) |
| `POST` | `/api/git/unstage` | Unstages selected files (`git restore --staged -- file1`) |
| `POST` | `/api/git/unstage-all` | Unstages all index changes (`git restore --staged .`) |
| `POST` | `/api/git/discard` | Reverts modifications and cleans untracked files with confirmation |
| `POST` | `/api/git/commit` | Creates a new commit with a mandatory message |
| `POST` | `/api/git/fetch` | Fetches all remotes and prunes deleted references |
| `POST` | `/api/git/pull` | Pulls remote branch changes using `--ff-only` fast-forward safe strategy |
| `POST` | `/api/git/push` | Pushes commits to remote upstream (with commit confirmation) |
| `GET` | `/api/git/logs` | Returns recent Git operation logs (commands, stdout/stderr, durations) |
| `POST` | `/api/git/clear-logs` | Clears operation log history |
| `GET` | `/api/settings` | Retrieves `user.name`, `user.email`, and safety guardrail settings |
| `POST` | `/api/settings` | Updates Git author identity and security policies |

---

## 3. Key Features

- **Working Tree Changes**:
  - Unstaged files list with individual and multi-select checkboxes.
  - Staged files list with one-click unstaging.
  - Unified diff viewer displaying additions (green), deletions (red), context lines, and dual line numbers.
  - Stage/unstage toggle directly in the diff viewer header.
  - Inline commit box with required message validation and optional instant push.
- **Branch Management**:
  - Visual checkout with uncommitted changes warning.
  - Branch creation with optional instant checkout.
  - Safe branch deletion with policy enforcement.
- **Commit History**:
  - Detailed commit list with relative timestamps, author avatars, and hashes.
  - Commit detail drawer showing file change breakdown with `M` (Modified), `A` (Added), `D` (Deleted), `R` (Renamed).
- **Operation Console**:
  - Collapsible terminal-style execution log showing exact commands executed, execution duration in milliseconds, exit codes, and output.
- **Safety & Guardrails**:
  - Settings page allows enabling/disabling push, branch deletion, and force-push.
