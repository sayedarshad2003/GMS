using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using GitManager.Mvc.Models;

namespace GitManager.Mvc.Services;

public class GitHubService : IGitHubService
{
    private readonly IGitProcessRunner _runner;
    private static readonly Dictionary<string, GitHubAuthInfo> _repoTokens = new();
    private static GitHubAuthInfo _globalAuth = new();
    private static readonly HttpClient _httpClient = new();

    public GitHubService(IGitProcessRunner runner)
    {
        _runner = runner;
    }

    public string? GetToken(string? repoPath = null)
    {
        if (!string.IsNullOrWhiteSpace(repoPath) && _repoTokens.TryGetValue(Path.GetFullPath(repoPath), out var info))
        {
            return info.TokenMasked != null ? info.TokenMasked : null;
        }
        return _globalAuth.TokenMasked != null ? _globalAuth.TokenMasked : null;
    }

    public GitHubAuthInfo GetAuthInfo(string? repoPath = null)
    {
        if (!string.IsNullOrWhiteSpace(repoPath) && _repoTokens.TryGetValue(Path.GetFullPath(repoPath), out var info))
        {
            return info;
        }
        return _globalAuth;
    }

    public async Task<GitHubUserProfile> TestTokenAsync(string token)
    {
        var clean = token.Trim();
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.github.com/user");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", clean);
        request.Headers.UserAgent.Add(new ProductInfoHeaderValue("GitManager-Mvc9", "1.0"));
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github.v3+json"));

        var response = await _httpClient.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"GitHub authentication failed (HTTP {response.StatusCode}): Invalid token or insufficient permissions.");
        }

        var json = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        var scopes = response.Headers.TryGetValues("X-OAuth-Scopes", out var scopeValues)
            ? string.Join(", ", scopeValues)
            : "";

        return new GitHubUserProfile
        {
            Login = root.GetProperty("login").GetString() ?? "",
            Name = root.TryGetProperty("name", out var n) ? n.GetString() : null,
            AvatarUrl = root.TryGetProperty("avatar_url", out var a) ? a.GetString() : null,
            HtmlUrl = root.TryGetProperty("html_url", out var h) ? h.GetString() : null,
            PublicRepos = root.TryGetProperty("public_repos", out var pr) ? pr.GetInt32() : 0,
            Scopes = scopes,
            Valid = true
        };
    }

    public async Task<GitHubAuthInfo> SetTokenAsync(string? repoPath, string token, string? username = null)
    {
        var clean = token.Trim();
        if (string.IsNullOrWhiteSpace(clean))
        {
            if (!string.IsNullOrWhiteSpace(repoPath)) _repoTokens.Remove(Path.GetFullPath(repoPath));
            _globalAuth = new GitHubAuthInfo();
            return _globalAuth;
        }

        var profile = await TestTokenAsync(clean);
        var masked = clean.Length > 8 ? $"{clean.Substring(0, 4)}...{clean.Substring(clean.Length - 4)}" : "***";

        var auth = new GitHubAuthInfo
        {
            HasToken = true,
            TokenMasked = masked,
            Username = profile.Login,
            Name = profile.Name ?? profile.Login,
            AvatarUrl = profile.AvatarUrl,
            Scopes = profile.Scopes
        };

        if (!string.IsNullOrWhiteSpace(repoPath))
        {
            _repoTokens[Path.GetFullPath(repoPath)] = auth;
        }
        _globalAuth = auth;

        return auth;
    }

    public async Task<string> CloneAsync(string remoteUrl, string targetPath, string? token = null)
    {
        var cleanUrl = remoteUrl.Trim();
        var fullTarget = Path.GetFullPath(targetPath);
        var parentDir = Path.GetDirectoryName(fullTarget) ?? Directory.GetCurrentDirectory();

        if (!Directory.Exists(parentDir))
        {
            Directory.CreateDirectory(parentDir);
        }

        var activeToken = !string.IsNullOrWhiteSpace(token) ? token.Trim() : (_globalAuth.HasToken ? _globalAuth.TokenMasked : null);
        var args = new List<string>();

        if (!string.IsNullOrWhiteSpace(activeToken) && cleanUrl.Contains("github.com"))
        {
            var basicAuth = Convert.ToBase64String(Encoding.UTF8.GetBytes($"x-access-token:{activeToken}"));
            args.Add("-c");
            args.Add($"http.extraHeader=AUTHORIZATION: basic {basicAuth}");
        }

        args.Add("clone");
        args.Add(cleanUrl);
        args.Add(fullTarget);

        await _runner.ExecuteGitAsync(
            parentDir,
            args.ToArray(),
            $"git clone {cleanUrl}",
            isExclusive: true,
            timeoutSeconds: 120,
            workingDirOverride: parentDir);

        return fullTarget;
    }

    public async Task<string> SetRemoteAsync(string repoPath, string name, string url)
    {
        var validated = _runner.ValidateRepoPath(repoPath);
        var cleanName = string.IsNullOrWhiteSpace(name) ? "origin" : name.Trim();
        var cleanUrl = url.Trim();

        try
        {
            await _runner.ExecuteGitAsync(validated, new[] { "remote", "set-url", cleanName, cleanUrl }, $"git remote set-url {cleanName} {cleanUrl}");
            return $"Updated remote '{cleanName}' to {cleanUrl}";
        }
        catch
        {
            await _runner.ExecuteGitAsync(validated, new[] { "remote", "add", cleanName, cleanUrl }, $"git remote add {cleanName} {cleanUrl}");
            return $"Added remote '{cleanName}': {cleanUrl}";
        }
    }
}
