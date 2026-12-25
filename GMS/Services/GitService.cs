using System.Text;
using System.Text.RegularExpressions;
using GitManager.Mvc.Models;

namespace GitManager.Mvc.Services;

public class GitService : IGitService
{
    private readonly IGitProcessRunner _runner;
    private readonly IGitHubService _gitHubService;
    private static readonly Dictionary<string, GitSettings> _runtimeSettings = new();

    public GitService(IGitProcessRunner runner, IGitHubService gitHubService)
    {
        _runner = runner;
        _gitHubService = gitHubService;
    }

    public async Task<bool> IsInsideWorkTreeAsync(string repoPath)
    {
        try
        {
            var res = await _runner.ExecuteGitAsync(repoPath, new[] { "rev-parse", "--is-inside-work-tree" }, isExclusive: false);
            return res.stdout.Trim().Equals("true", StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return false;
        }
    }

    public async Task<RepositoryInfo> InitRepositoryAsync(string repoPath, string initialBranch = "main")
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        await _runner.ExecuteGitAsync(validated, new[] { "init", "-b", initialBranch }, $"git init -b {initialBranch}");
        return await GetRepositoryInfoAsync(validated);
    }

    public async Task<RepositoryInfo> GetRepositoryInfoAsync(string repoPath)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var isGit = await IsInsideWorkTreeAsync(validated);
        var repoName = Path.GetFileName(validated);

        if (!isGit)
        {
            return new RepositoryInfo
            {
                Name = repoName,
                Path = validated,
                IsGitRepo = false,
                CurrentBranch = string.Empty,
                IsClean = true
            };
        }

        var currentBranchTask = GetCurrentBranchAsync(validated);
        var remotesTask = GetRemotesAsync(validated);
        var aheadBehindTask = GetAheadBehindAsync(validated);
        var changesTask = GetChangesAsync(validated);
        var lastCommitTask = GetLastCommitAsync(validated);

        await Task.WhenAll(currentBranchTask, remotesTask, aheadBehindTask, changesTask, lastCommitTask);

        var (unstaged, staged, _) = await changesTask;
        var (ahead, behind) = await aheadBehindTask;

        return new RepositoryInfo
        {
            Name = repoName,
            Path = validated,
            IsGitRepo = true,
            CurrentBranch = await currentBranchTask,
            Remotes = await remotesTask,
            IsClean = unstaged.Count == 0 && staged.Count == 0,
            ChangedFilesCount = unstaged.Count + staged.Count,
            StagedFilesCount = staged.Count,
            Ahead = ahead,
            Behind = behind,
            LastCommit = await lastCommitTask
        };
    }

    private async Task<string> GetCurrentBranchAsync(string repoPath)
    {
        try
        {
            var (stdout, _, _) = await _runner.ExecuteGitAsync(repoPath, new[] { "branch", "--show-current" }, isExclusive: false);
            var branch = stdout.Trim();
            return string.IsNullOrEmpty(branch) ? "main" : branch;
        }
        catch
        {
            return "main";
        }
    }

    private async Task<List<RemoteInfo>> GetRemotesAsync(string repoPath)
    {
        try
        {
            var (stdout, _, _) = await _runner.ExecuteGitAsync(repoPath, new[] { "remote", "-v" }, isExclusive: false);
            var remotes = new List<RemoteInfo>();
            foreach (var line in stdout.Split('\n', StringSplitOptions.RemoveEmptyEntries))
            {
                var match = Regex.Match(line, @"^(\S+)\s+(\S+)\s+\((fetch|push)\)$");
                if (match.Success)
                {
                    remotes.Add(new RemoteInfo
                    {
                        Name = match.Groups[1].Value,
                        Url = match.Groups[2].Value,
                        Type = match.Groups[3].Value
                    });
                }
            }
            return remotes;
        }
        catch
        {
            return new List<RemoteInfo>();
        }
    }

    private async Task<(int Ahead, int Behind)> GetAheadBehindAsync(string repoPath)
    {
        try
        {
            var (stdout, _, _) = await _runner.ExecuteGitAsync(repoPath, new[] { "rev-list", "--left-right", "--count", "HEAD...@{upstream}" }, isExclusive: false);
            var parts = stdout.Trim().Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
            var ahead = parts.Length > 0 && int.TryParse(parts[0], out var a) ? a : 0;
            var behind = parts.Length > 1 && int.TryParse(parts[1], out var b) ? b : 0;
            return (ahead, behind);
        }
        catch
        {
            return (0, 0);
        }
    }

    private async Task<CommitSummary?> GetLastCommitAsync(string repoPath)
    {
        try
        {
            const string format = "%H\x1f%h\x1f%an\x1f%ae\x1f%aI\x1f%ar\x1f%s\x1f%P";
            var (stdout, _, _) = await _runner.ExecuteGitAsync(repoPath, new[] { "log", "-1", $"--format={format}" }, isExclusive: false);
            var parts = stdout.Trim().Split('\x1f');
            if (parts.Length < 7) return null;

            return new CommitSummary
            {
                Hash = parts[0],
                ShortHash = parts[1],
                Author = parts[2],
                AuthorEmail = parts[3],
                Date = parts[4],
                RelativeDate = parts[5],
                Message = parts[6],
                Parents = parts.Length > 7 ? parts[7].Split(' ', StringSplitOptions.RemoveEmptyEntries).ToList() : new List<string>()
            };
        }
        catch
        {
            return null;
        }
    }

    public async Task<(List<BranchInfo> Local, List<BranchInfo> Remote, string Current)> GetBranchesAsync(string repoPath)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var current = await GetCurrentBranchAsync(validated);

        var (localOut, _, _) = await _runner.ExecuteGitAsync(
            validated,
            new[] { "branch", "--list", "--format=%(refname:short)\x1f%(upstream:short)\x1f%(objectname:short)\x1f%(subject)" },
            isExclusive: false);

        var local = new List<BranchInfo>();
        foreach (var line in localOut.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var p = line.Split('\x1f');
            if (p.Length > 0 && !string.IsNullOrWhiteSpace(p[0]))
            {
                var name = p[0].Trim();
                local.Add(new BranchInfo
                {
                    Name = name,
                    IsCurrent = name == current,
                    IsRemote = false,
                    Upstream = p.Length > 1 && !string.IsNullOrWhiteSpace(p[1]) ? p[1].Trim() : null,
                    LastCommitHash = p.Length > 2 ? p[2].Trim() : null,
                    LastCommitMessage = p.Length > 3 ? p[3].Trim() : null
                });
            }
        }

        var remote = new List<BranchInfo>();
        try
        {
            var (remoteOut, _, _) = await _runner.ExecuteGitAsync(
                validated,
                new[] { "branch", "-r", "--format=%(refname:short)\x1f%(objectname:short)\x1f%(subject)" },
                isExclusive: false);

            foreach (var line in remoteOut.Split('\n', StringSplitOptions.RemoveEmptyEntries))
            {
                var p = line.Split('\x1f');
                if (p.Length > 0 && !p[0].Contains("/HEAD"))
                {
                    remote.Add(new BranchInfo
                    {
                        Name = p[0].Trim(),
                        IsCurrent = false,
                        IsRemote = true,
                        LastCommitHash = p.Length > 1 ? p[1].Trim() : null,
                        LastCommitMessage = p.Length > 2 ? p[2].Trim() : null
                    });
                }
            }
        }
        catch { }

        return (local, remote, current);
    }

    public async Task<string> CheckoutBranchAsync(string repoPath, string branch, bool createNew = false)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        _runner.ValidateBranchName(branch);

        var args = createNew ? new[] { "checkout", "-b", branch } : new[] { "checkout", branch };
        await _runner.ExecuteGitAsync(validated, args, $"git checkout {branch}");
        return $"Switched to branch '{branch}'";
    }

    public async Task<string> CreateBranchAsync(string repoPath, string branch, string? startPoint = null)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        _runner.ValidateBranchName(branch);

        var args = new List<string> { "branch", branch };
        if (!string.IsNullOrWhiteSpace(startPoint))
        {
            _runner.ValidateBranchName(startPoint);
            args.Add(startPoint);
        }

        await _runner.ExecuteGitAsync(validated, args.ToArray(), $"git branch {branch}");
        return $"Branch '{branch}' created";
    }

    public async Task<string> DeleteBranchAsync(string repoPath, string branch, bool force = false)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        _runner.ValidateBranchName(branch);

        var current = await GetCurrentBranchAsync(validated);
        if (branch == current)
            throw new InvalidOperationException($"Cannot delete currently checked-out branch '{branch}'.");

        var flag = force ? "-D" : "-d";
        await _runner.ExecuteGitAsync(validated, new[] { "branch", flag, branch }, $"git branch {flag} {branch}");
        return $"Branch '{branch}' deleted";
    }

    public async Task<List<CommitSummary>> GetCommitsAsync(string repoPath, int limit = 50, int skip = 0)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        const string format = "%H\x1f%h\x1f%an\x1f%ae\x1f%aI\x1f%ar\x1f%s\x1f%P";

        try
        {
            var (stdout, _, _) = await _runner.ExecuteGitAsync(
                validated,
                new[] { "log", $"-n", $"{Math.Min(limit, 200)}", $"--skip={skip}", $"--format={format}" },
                isExclusive: false);

            var list = new List<CommitSummary>();
            foreach (var line in stdout.Split('\n', StringSplitOptions.RemoveEmptyEntries))
            {
                var parts = line.Split('\x1f');
                if (parts.Length >= 7)
                {
                    list.Add(new CommitSummary
                    {
                        Hash = parts[0],
                        ShortHash = parts[1],
                        Author = parts[2],
                        AuthorEmail = parts[3],
                        Date = parts[4],
                        RelativeDate = parts[5],
                        Message = parts[6],
                        Parents = parts.Length > 7 ? parts[7].Split(' ', StringSplitOptions.RemoveEmptyEntries).ToList() : new List<string>()
                    });
                }
            }
            return list;
        }
        catch
        {
            return new List<CommitSummary>();
        }
    }

    public async Task<CommitDetail> GetCommitDetailsAsync(string repoPath, string hash)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        _runner.ValidateCommitHash(hash);

        const string format = "%H\x1f%h\x1f%an\x1f%ae\x1f%aI\x1f%ar\x1f%s\x1f%P\x1f%B";
        var (commitInfo, _, _) = await _runner.ExecuteGitAsync(validated, new[] { "show", "-s", $"--format={format}", hash }, isExclusive: false);
        var parts = commitInfo.Split('\x1f');
        if (parts.Length < 7) throw new KeyNotFoundException($"Commit not found: {hash}");

        var (numstatOut, _, _) = await _runner.ExecuteGitAsync(validated, new[] { "show", "--numstat", "--format=", hash }, isExclusive: false);
        var (nameStatusOut, _, _) = await _runner.ExecuteGitAsync(validated, new[] { "show", "--name-status", "--format=", hash }, isExclusive: false);

        var statusMap = new Dictionary<string, string>();
        foreach (var line in nameStatusOut.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var p = line.Split('\t');
            if (p.Length >= 2)
            {
                statusMap[p[^1].Trim()] = p[0].Substring(0, 1).ToUpperInvariant();
            }
        }

        var files = new List<CommitFileChange>();
        int totalAdd = 0, totalDel = 0;

        foreach (var line in numstatOut.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var p = line.Split('\t');
            if (p.Length >= 3)
            {
                int.TryParse(p[0], out var add);
                int.TryParse(p[1], out var del);
                var fPath = p[2].Trim();
                totalAdd += add;
                totalDel += del;
                files.Add(new CommitFileChange
                {
                    Path = fPath,
                    Status = statusMap.TryGetValue(fPath, out var s) ? s : "M",
                    Additions = add,
                    Deletions = del
                });
            }
        }

        return new CommitDetail
        {
            Hash = parts[0],
            ShortHash = parts[1],
            Author = parts[2],
            AuthorEmail = parts[3],
            Date = parts[4],
            RelativeDate = parts[5],
            Message = parts.Length > 8 ? parts[8].Trim() : parts[6].Trim(),
            Parents = parts.Length > 7 ? parts[7].Split(' ', StringSplitOptions.RemoveEmptyEntries).ToList() : new List<string>(),
            Files = files,
            TotalAdditions = totalAdd,
            TotalDeletions = totalDel
        };
    }

    public async Task<string> GetCommitDiffAsync(string repoPath, string hash, string? file = null)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        _runner.ValidateCommitHash(hash);

        var args = new List<string> { "show", "--unified=3", hash };
        if (!string.IsNullOrWhiteSpace(file))
        {
            var rel = _runner.ValidateRelativePath(validated, file);
            args.Add("--");
            args.Add(rel);
        }

        var (stdout, _, _) = await _runner.ExecuteGitAsync(validated, args.ToArray(), isExclusive: false);
        return stdout;
    }

    public async Task<(List<ChangeFile> Unstaged, List<ChangeFile> Staged, List<string> Conflicts)> GetChangesAsync(string repoPath)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var unstaged = new List<ChangeFile>();
        var staged = new List<ChangeFile>();
        var conflicts = new List<string>();

        try
        {
            var (stdout, _, _) = await _runner.ExecuteGitAsync(validated, new[] { "status", "--porcelain=v1", "-uall" }, isExclusive: false);
            foreach (var line in stdout.Split('\n', StringSplitOptions.RemoveEmptyEntries))
            {
                if (line.Length < 3) continue;
                var x = line[0];
                var y = line[1];
                var fPath = line.Substring(3).Trim().Trim('"');

                if (x == 'U' || y == 'U' || (x == 'A' && y == 'A'))
                {
                    conflicts.Add(fPath);
                    continue;
                }

                if (x == '?' && y == '?')
                {
                    unstaged.Add(new ChangeFile
                    {
                        Path = fPath,
                        Staged = false,
                        Status = "?",
                        StatusDescription = "Untracked"
                    });
                    continue;
                }

                if (x != ' ' && x != '?')
                {
                    staged.Add(new ChangeFile
                    {
                        Path = fPath,
                        Staged = true,
                        Status = x.ToString(),
                        StatusDescription = $"Staged {x}"
                    });
                }

                if (y != ' ' && y != '?')
                {
                    unstaged.Add(new ChangeFile
                    {
                        Path = fPath,
                        Staged = false,
                        Status = y.ToString(),
                        StatusDescription = $"Unstaged {y}"
                    });
                }
            }
        }
        catch { }

        return (unstaged, staged, conflicts);
    }

    public async Task<string> GetFileDiffAsync(string repoPath, string filePath, bool staged = false)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var rel = _runner.ValidateRelativePath(validated, filePath);

        var args = new List<string> { "diff", "--unified=3" };
        if (staged) args.Add("--cached");
        args.Add("--");
        args.Add(rel);

        var (stdout, _, _) = await _runner.ExecuteGitAsync(validated, args.ToArray(), isExclusive: false);
        return stdout;
    }

    public async Task<string> StageFilesAsync(string repoPath, List<string> files)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        if (files.Count == 0) throw new ArgumentException("No files to stage.");

        var safeFiles = files.Select(f => _runner.ValidateRelativePath(validated, f)).ToList();
        var args = new List<string> { "add", "--" };
        args.AddRange(safeFiles);

        await _runner.ExecuteGitAsync(validated, args.ToArray(), $"git add -- {safeFiles.Count} files");
        return $"Staged {safeFiles.Count} file(s)";
    }

    public async Task<string> StageAllAsync(string repoPath)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        await _runner.ExecuteGitAsync(validated, new[] { "add", "-A" }, "git add -A");
        return "Staged all changes";
    }

    public async Task<string> UnstageFilesAsync(string repoPath, List<string> files)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        if (files.Count == 0) throw new ArgumentException("No files to unstage.");

        var safeFiles = files.Select(f => _runner.ValidateRelativePath(validated, f)).ToList();
        var args = new List<string> { "restore", "--staged", "--" };
        args.AddRange(safeFiles);

        try
        {
            await _runner.ExecuteGitAsync(validated, args.ToArray(), $"git restore --staged -- {safeFiles.Count} files");
        }
        catch
        {
            var resetArgs = new List<string> { "reset", "HEAD", "--" };
            resetArgs.AddRange(safeFiles);
            await _runner.ExecuteGitAsync(validated, resetArgs.ToArray());
        }

        return $"Unstaged {safeFiles.Count} file(s)";
    }

    public async Task<string> UnstageAllAsync(string repoPath)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        try
        {
            await _runner.ExecuteGitAsync(validated, new[] { "restore", "--staged", "." });
        }
        catch
        {
            await _runner.ExecuteGitAsync(validated, new[] { "reset", "HEAD" });
        }
        return "Unstaged all changes";
    }

    public async Task<string> DiscardFilesAsync(string repoPath, List<string> files)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        if (files.Count == 0) throw new ArgumentException("No files to discard.");

        var safeFiles = files.Select(f => _runner.ValidateRelativePath(validated, f)).ToList();
        var args = new List<string> { "restore", "--" };
        args.AddRange(safeFiles);

        try
        {
            await _runner.ExecuteGitAsync(validated, args.ToArray(), $"git restore -- {safeFiles.Count} files");
        }
        catch
        {
            var cleanArgs = new List<string> { "clean", "-f", "--" };
            cleanArgs.AddRange(safeFiles);
            await _runner.ExecuteGitAsync(validated, cleanArgs.ToArray());
        }

        return $"Discarded {safeFiles.Count} file(s)";
    }

    public async Task<(string CommitHash, string Message)> CommitAsync(string repoPath, string message, bool pushAfter = false, string? gitHubToken = null)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var trimmed = (message ?? "").Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ArgumentException("Commit message cannot be empty.");

        await _runner.ExecuteGitAsync(validated, new[] { "commit", "-m", trimmed }, $"git commit -m \"{trimmed}\"");
        var (stdout, _, _) = await _runner.ExecuteGitAsync(validated, new[] { "rev-parse", "HEAD" }, isExclusive: false);
        var hash = stdout.Trim();

        if (pushAfter)
        {
            await PushAsync(validated, false, gitHubToken);
        }

        return (hash, $"Committed successfully ({hash.Substring(0, Math.Min(7, hash.Length))})");
    }

    public async Task<string> FetchAsync(string repoPath, string? gitHubToken = null)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var token = !string.IsNullOrWhiteSpace(gitHubToken) ? gitHubToken : _gitHubService.GetToken(validated);

        var args = new List<string>();
        if (!string.IsNullOrWhiteSpace(token))
        {
            var basicAuth = Convert.ToBase64String(Encoding.UTF8.GetBytes($"x-access-token:{token}"));
            args.Add("-c");
            args.Add($"http.extraHeader=AUTHORIZATION: basic {basicAuth}");
        }

        args.AddRange(new[] { "fetch", "--all", "--prune" });
        var (stdout, stderr, _) = await _runner.ExecuteGitAsync(validated, args.ToArray(), "git fetch --all --prune");
        return stdout + (string.IsNullOrEmpty(stdout) ? stderr : "");
    }

    public async Task<string> PullAsync(string repoPath, string? gitHubToken = null)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var token = !string.IsNullOrWhiteSpace(gitHubToken) ? gitHubToken : _gitHubService.GetToken(validated);

        var args = new List<string>();
        if (!string.IsNullOrWhiteSpace(token))
        {
            var basicAuth = Convert.ToBase64String(Encoding.UTF8.GetBytes($"x-access-token:{token}"));
            args.Add("-c");
            args.Add($"http.extraHeader=AUTHORIZATION: basic {basicAuth}");
        }

        args.AddRange(new[] { "pull", "--ff-only" });
        var (stdout, stderr, _) = await _runner.ExecuteGitAsync(validated, args.ToArray(), "git pull --ff-only");
        return stdout + (string.IsNullOrEmpty(stdout) ? stderr : "");
    }

    public async Task<string> PushAsync(string repoPath, bool force = false, string? gitHubToken = null)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var current = await GetCurrentBranchAsync(validated);
        var remotes = await GetRemotesAsync(validated);
        var remote = remotes.Count > 0 ? remotes[0].Name : "origin";
        var token = !string.IsNullOrWhiteSpace(gitHubToken) ? gitHubToken : _gitHubService.GetToken(validated);

        var args = new List<string>();
        if (!string.IsNullOrWhiteSpace(token))
        {
            var basicAuth = Convert.ToBase64String(Encoding.UTF8.GetBytes($"x-access-token:{token}"));
            args.Add("-c");
            args.Add($"http.extraHeader=AUTHORIZATION: basic {basicAuth}");
        }

        args.AddRange(new[] { "push", remote, current });
        if (force) args.Add("--force-with-lease");

        var (stdout, stderr, _) = await _runner.ExecuteGitAsync(validated, args.ToArray(), $"git push {remote} {current}");
        return stdout + (string.IsNullOrEmpty(stdout) ? stderr : "");
    }

    public async Task<GitSettings> GetSettingsAsync(string repoPath)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var settings = _runtimeSettings.TryGetValue(validated, out var s) ? s : new GitSettings();

        try
        {
            var (nameOut, _, _) = await _runner.ExecuteGitAsync(validated, new[] { "config", "--get", "user.name" }, isExclusive: false);
            settings.UserName = nameOut.Trim();
        }
        catch { }

        try
        {
            var (emailOut, _, _) = await _runner.ExecuteGitAsync(validated, new[] { "config", "--get", "user.email" }, isExclusive: false);
            settings.UserEmail = emailOut.Trim();
        }
        catch { }

        return settings;
    }

    public async Task<GitSettings> UpdateSettingsAsync(string repoPath, GitSettings updates)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        if (!string.IsNullOrWhiteSpace(updates.UserName))
        {
            await _runner.ExecuteGitAsync(validated, new[] { "config", "user.name", updates.UserName.Trim() });
        }
        if (!string.IsNullOrWhiteSpace(updates.UserEmail))
        {
            await _runner.ExecuteGitAsync(validated, new[] { "config", "user.email", updates.UserEmail.Trim() });
        }

        _runtimeSettings[validated] = updates;
        return await GetSettingsAsync(validated);
    }
}
