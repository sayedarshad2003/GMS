namespace GitManager.Mvc.Models;

public class GitHubAuthInfo
{
    public bool HasToken { get; set; }
    public string? TokenMasked { get; set; }
    public string? Username { get; set; }
    public string? Name { get; set; }
    public string? AvatarUrl { get; set; }
    public string? Scopes { get; set; }
}

public class GitHubTokenRequest
{
    public string Token { get; set; } = string.Empty;
    public string? Username { get; set; }
}

public class GitHubCloneRequest
{
    public string Url { get; set; } = string.Empty;
    public string TargetPath { get; set; } = string.Empty;
    public string? Token { get; set; }
}

public class GitHubUserProfile
{
    public string Login { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? AvatarUrl { get; set; }
    public string? HtmlUrl { get; set; }
    public int PublicRepos { get; set; }
    public string? Scopes { get; set; }
    public bool Valid { get; set; }
}
