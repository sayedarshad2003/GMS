using GitManager.Mvc.Models;

namespace GitManager.Mvc.Services;

public interface IGitService
{
    Task<bool> IsInsideWorkTreeAsync(string repoPath);
    Task<RepositoryInfo> GetRepositoryInfoAsync(string repoPath);
    Task<RepositoryInfo> InitRepositoryAsync(string repoPath, string initialBranch = "main");
    Task<(List<BranchInfo> Local, List<BranchInfo> Remote, string Current)> GetBranchesAsync(string repoPath);
    Task<string> CheckoutBranchAsync(string repoPath, string branch, bool createNew = false);
    Task<string> CreateBranchAsync(string repoPath, string branch, string? startPoint = null);
    Task<string> DeleteBranchAsync(string repoPath, string branch, bool force = false);
    Task<List<CommitSummary>> GetCommitsAsync(string repoPath, int limit = 50, int skip = 0);
    Task<CommitDetail> GetCommitDetailsAsync(string repoPath, string hash);
    Task<string> GetCommitDiffAsync(string repoPath, string hash, string? file = null);
    Task<(List<ChangeFile> Unstaged, List<ChangeFile> Staged, List<string> Conflicts)> GetChangesAsync(string repoPath);
    Task<string> GetFileDiffAsync(string repoPath, string filePath, bool staged = false);
    Task<string> StageFilesAsync(string repoPath, List<string> files);
    Task<string> StageAllAsync(string repoPath);
    Task<string> UnstageFilesAsync(string repoPath, List<string> files);
    Task<string> UnstageAllAsync(string repoPath);
    Task<string> DiscardFilesAsync(string repoPath, List<string> files);
    Task<(string CommitHash, string Message)> CommitAsync(string repoPath, string message, bool pushAfter = false, string? gitHubToken = null);
    Task<string> FetchAsync(string repoPath, string? gitHubToken = null);
    Task<string> PullAsync(string repoPath, string? gitHubToken = null);
    Task<string> PushAsync(string repoPath, bool force = false, string? gitHubToken = null);
    Task<GitSettings> GetSettingsAsync(string repoPath);
    Task<GitSettings> UpdateSettingsAsync(string repoPath, GitSettings settings);
}
