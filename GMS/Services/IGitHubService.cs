using GitManager.Mvc.Models;

namespace GitManager.Mvc.Services;

public interface IGitHubService
{
    GitHubAuthInfo GetAuthInfo(string? repoPath = null);
    Task<GitHubAuthInfo> SetTokenAsync(string? repoPath, string token, string? username = null);
    Task<GitHubUserProfile> TestTokenAsync(string token);
    Task<string> CloneAsync(string remoteUrl, string targetPath, string? token = null);
    Task<string> SetRemoteAsync(string repoPath, string name, string url);
    string? GetToken(string? repoPath = null);
}
