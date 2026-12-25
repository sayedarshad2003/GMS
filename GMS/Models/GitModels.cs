namespace GitManager.Mvc.Models;

public class RepositoryInfo
{
    public string Name { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;
    public bool IsGitRepo { get; set; }
    public string CurrentBranch { get; set; } = string.Empty;
    public List<RemoteInfo> Remotes { get; set; } = new();
    public bool IsClean { get; set; }
    public int ChangedFilesCount { get; set; }
    public int StagedFilesCount { get; set; }
    public int Ahead { get; set; }
    public int Behind { get; set; }
    public CommitSummary? LastCommit { get; set; }
}

public class RemoteInfo
{
    public string Name { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
}

public class CommitSummary
{
    public string Hash { get; set; } = string.Empty;
    public string ShortHash { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public string AuthorEmail { get; set; } = string.Empty;
    public string Date { get; set; } = string.Empty;
    public string RelativeDate { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public List<string> Parents { get; set; } = new();
}

public class BranchInfo
{
    public string Name { get; set; } = string.Empty;
    public bool IsCurrent { get; set; }
    public bool IsRemote { get; set; }
    public string? Upstream { get; set; }
    public string? LastCommitHash { get; set; }
    public string? LastCommitMessage { get; set; }
}

public class ChangeFile
{
    public string Path { get; set; } = string.Empty;
    public bool Staged { get; set; }
    public string Status { get; set; } = "M";
    public string StatusDescription { get; set; } = string.Empty;
    public int Additions { get; set; }
    public int Deletions { get; set; }
}

public class CommitDetail : CommitSummary
{
    public List<CommitFileChange> Files { get; set; } = new();
    public int TotalAdditions { get; set; }
    public int TotalDeletions { get; set; }
}

public class CommitFileChange
{
    public string Path { get; set; } = string.Empty;
    public string Status { get; set; } = "M";
    public int Additions { get; set; }
    public int Deletions { get; set; }
}

public class GitSettings
{
    public string UserName { get; set; } = string.Empty;
    public string UserEmail { get; set; } = string.Empty;
    public string DefaultBranch { get; set; } = "main";
    public bool AllowPush { get; set; } = true;
    public bool AllowBranchDelete { get; set; } = true;
    public bool AllowForcePush { get; set; } = false;
}

public class OperationLog
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Command { get; set; } = string.Empty;
    public string RepoPath { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public long DurationMs { get; set; }
    public bool Success { get; set; }
    public int? ExitCode { get; set; }
    public string Output { get; set; } = string.Empty;
    public string? Error { get; set; }
}
