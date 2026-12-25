using GitManager.Api.Models;

namespace GitManager.Api.Services;

public interface IGitProcessRunner
{
    Task<(string stdout, string stderr, int exitCode)> ExecuteGitAsync(
        string repoPath,
        string[] args,
        string? operationName = null,
        bool isExclusive = true,
        int timeoutSeconds = 45);

    string ValidateRepoPath(string repoPath);
    string ValidateRelativePath(string repoPath, string relativePath);
    void ValidateBranchName(string branchName);
    void ValidateCommitHash(string hash);
    List<OperationLog> GetLogs();
    void ClearLogs();
}
