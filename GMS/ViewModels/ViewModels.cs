using GitManager.Mvc.Models;

namespace GitManager.Mvc.ViewModels;

public class BaseViewModel
{
    public RepositoryInfo? Repository { get; set; }
    public GitHubAuthInfo? GitHub { get; set; }
    public string ActivePage { get; set; } = "Home";
    public string? SuccessMessage { get; set; }
    public string? ErrorMessage { get; set; }
}

public class DashboardViewModel : BaseViewModel
{
    public List<CommitSummary> RecentCommits { get; set; } = new();
    public List<BranchInfo> Branches { get; set; } = new();
}

public class BranchesViewModel : BaseViewModel
{
    public List<BranchInfo> LocalBranches { get; set; } = new();
    public List<BranchInfo> RemoteBranches { get; set; } = new();
    public string CurrentBranch { get; set; } = "main";
    public string SearchQuery { get; set; } = string.Empty;
}

public class CommitsViewModel : BaseViewModel
{
    public List<CommitSummary> Commits { get; set; } = new();
    public string SearchQuery { get; set; } = string.Empty;
    public string? SelectedHash { get; set; }
    public CommitDetail? SelectedCommit { get; set; }
    public string? FileDiff { get; set; }
    public string? SelectedFilePath { get; set; }
}

public class ChangesViewModel : BaseViewModel
{
    public List<ChangeFile> UnstagedFiles { get; set; } = new();
    public List<ChangeFile> StagedFiles { get; set; } = new();
    public List<string> Conflicts { get; set; } = new();
    public string? ActiveFilePath { get; set; }
    public bool ActiveFileIsStaged { get; set; }
    public string? ActiveFileDiff { get; set; }
    public string CommitMessage { get; set; } = string.Empty;
    public bool PushAfterCommit { get; set; }
}

public class GitHubViewModel : BaseViewModel
{
    public GitHubUserProfile? UserProfile { get; set; }
    public string TokenInput { get; set; } = string.Empty;
    public string CloneUrl { get; set; } = string.Empty;
    public string CloneTargetPath { get; set; } = string.Empty;
    public string RemoteUrl { get; set; } = string.Empty;
    public string RemoteName { get; set; } = "origin";
}

public class SettingsViewModel : BaseViewModel
{
    public GitSettings Settings { get; set; } = new();
}
