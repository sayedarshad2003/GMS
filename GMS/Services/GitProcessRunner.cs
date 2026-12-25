using System.Diagnostics;
using System.Text.RegularExpressions;
using GitManager.Mvc.Models;

namespace GitManager.Mvc.Services;

public class GitProcessRunner : IGitProcessRunner
{
    private static readonly SemaphoreSlim _lock = new(1, 1);
    private static readonly List<OperationLog> _logs = new();
    private const int MaxLogs = 70;

    public string ValidateRepoPath(string repoPath)
    {
        if (string.IsNullOrWhiteSpace(repoPath))
            throw new ArgumentException("Repository path cannot be empty.");

        var fullPath = Path.GetFullPath(repoPath);
        if (!Directory.Exists(fullPath))
            throw new DirectoryNotFoundException($"Directory not found: {fullPath}");

        return fullPath;
    }

    public string ValidateRelativePath(string repoPath, string relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
            throw new ArgumentException("Relative path cannot be empty.");

        var normalizedRepo = Path.GetFullPath(repoPath);
        var resolved = Path.GetFullPath(Path.Combine(normalizedRepo, relativePath));

        if (!resolved.StartsWith(normalizedRepo, StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException($"Security exception: Path traversal attempt: {relativePath}");

        return Path.GetRelativePath(normalizedRepo, resolved);
    }

    public void ValidateBranchName(string branchName)
    {
        if (string.IsNullOrWhiteSpace(branchName))
            throw new ArgumentException("Branch name cannot be empty.");

        if (branchName.StartsWith("-") || branchName.Contains("..") || branchName.Contains("@{") || branchName.EndsWith(".lock"))
            throw new ArgumentException($"Invalid branch name pattern: {branchName}");

        if (!Regex.IsMatch(branchName, @"^[a-zA-Z0-9_\-\./]+$"))
            throw new ArgumentException($"Branch name contains invalid characters: {branchName}");
    }

    public void ValidateCommitHash(string hash)
    {
        if (string.IsNullOrWhiteSpace(hash))
            throw new ArgumentException("Commit hash cannot be empty.");

        if (!Regex.IsMatch(hash, @"^[0-9a-fA-F]{4,40}$"))
            throw new ArgumentException($"Invalid commit hash: {hash}");
    }

    public List<OperationLog> GetLogs()
    {
        lock (_logs)
        {
            return new List<OperationLog>(_logs);
        }
    }

    public void ClearLogs()
    {
        lock (_logs)
        {
            _logs.Clear();
        }
    }

    public string MaskSecrets(string text)
    {
        if (string.IsNullOrEmpty(text)) return string.Empty;
        var masked = Regex.Replace(text, @"(https?:\/\/)([^:@\s]+):([^@\s]+)@", "$1$2:***@");
        masked = Regex.Replace(masked, @"gh[pousr]_[A-Za-z0-9_]{16,}", "ghp_***");
        masked = Regex.Replace(masked, @"github_pat_[A-Za-z0-9_]{22,}", "github_pat_***");
        masked = Regex.Replace(masked, @"Bearer\s+[A-Za-z0-9\-._~+/]+=*", "Bearer ***", RegexOptions.IgnoreCase);
        masked = Regex.Replace(masked, @"authorization:\s*basic\s+[A-Za-z0-9+/=]+", "authorization: basic ***", RegexOptions.IgnoreCase);
        masked = Regex.Replace(masked, @"(password|passwd|secret|token)\s*=\s*[^\s;&]+", "$1=***", RegexOptions.IgnoreCase);
        return masked;
    }

    public async Task<(string stdout, string stderr, int exitCode)> ExecuteGitAsync(
        string repoPath,
        string[] args,
        string? operationName = null,
        bool isExclusive = true,
        int timeoutSeconds = 60,
        string? workingDirOverride = null,
        Dictionary<string, string>? customEnv = null)
    {
        var validatedDir = workingDirOverride ?? ValidateRepoPath(repoPath);
        var stopwatch = Stopwatch.StartNew();

        if (isExclusive)
        {
            await _lock.WaitAsync();
        }

        try
        {
            using var process = new Process();
            process.StartInfo = new ProcessStartInfo
            {
                FileName = "git",
                WorkingDirectory = validatedDir,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            };

            process.StartInfo.EnvironmentVariables["LC_ALL"] = "C.UTF-8";
            process.StartInfo.EnvironmentVariables["GIT_TERMINAL_PROMPT"] = "0";

            if (customEnv != null)
            {
                foreach (var kvp in customEnv)
                {
                    process.StartInfo.EnvironmentVariables[kvp.Key] = kvp.Value;
                }
            }

            foreach (var arg in args)
            {
                process.StartInfo.ArgumentList.Add(arg);
            }

            process.Start();

            var stdoutTask = process.StandardOutput.ReadToEndAsync();
            var stderrTask = process.StandardError.ReadToEndAsync();

            var completed = await Task.WhenAny(process.WaitForExitAsync(), Task.Delay(timeoutSeconds * 1000));
            if (completed != process.WaitForExitAsync())
            {
                process.Kill(entireProcessTree: true);
                throw new TimeoutException($"Git operation timed out after {timeoutSeconds}s: git {string.Join(" ", args)}");
            }

            var stdout = MaskSecrets(await stdoutTask);
            var stderr = MaskSecrets(await stderrTask);
            var exitCode = process.ExitCode;

            stopwatch.Stop();

            var log = new OperationLog
            {
                Command = MaskSecrets($"git {string.Join(" ", args)}"),
                RepoPath = validatedDir,
                DurationMs = stopwatch.ElapsedMilliseconds,
                Success = exitCode == 0,
                ExitCode = exitCode,
                Output = (stdout + "\n" + stderr).Trim(),
                Error = exitCode != 0 ? stderr : null
            };

            lock (_logs)
            {
                _logs.Insert(0, log);
                if (_logs.Count > MaxLogs) _logs.RemoveAt(_logs.Count - 1);
            }

            if (exitCode != 0)
            {
                throw new InvalidOperationException(stderr.Trim() != "" ? stderr : stdout);
            }

            return (stdout, stderr, exitCode);
        }
        finally
        {
            if (isExclusive)
            {
                _lock.Release();
            }
        }
    }
}
