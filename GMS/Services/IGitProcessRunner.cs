using GitManager.Mvc.Models;

namespace GitManager.Mvc.Services;

public interface IGitProcessRunner
{
    Task<(string stdout, string stderr, int exitCode)> ExecuteGitAsync(
        string repoPath,
        string[] args,
        string? operationName = null,
        bool isExclusive = true,
        int timeoutSeconds = 60,
        string? workingDirOverride = null,
        Dictionary<string, string>? customEnv = null);

    string ValidateRepoPath(string repoPath);
    string ValidateRelativePath(string repoPath, string relativePath);
    void ValidateBranchName(string branchName);
    void ValidateCommitHash(string hash);
    List<OperationLog> GetLogs();
    void ClearLogs();
    string MaskSecrets(string text);
}
