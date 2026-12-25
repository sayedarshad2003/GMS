using Microsoft.AspNetCore.Mvc;
using GitManager.Mvc.Models;
using GitManager.Mvc.Services;
using GitManager.Mvc.ViewModels;

namespace GitManager.Mvc.Controllers;

public class CommitsController : Controller
{
    private readonly IGitService _gitService;
    private readonly IGitHubService _gitHubService;

    public CommitsController(IGitService gitService, IGitHubService gitHubService)
    {
        _gitService = gitService;
        _gitHubService = gitHubService;
    }

    public async Task<IActionResult> Index(string search = "", string? hash = null, string? file = null)
    {
        var currentPath = HomeController.GetCurrentRepoPath();
        var repoInfo = await _gitService.GetRepositoryInfoAsync(currentPath);
        var commits = await _gitService.GetCommitsAsync(currentPath, 80, 0);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim().ToLowerInvariant();
            commits = commits.Where(c => c.Message.ToLowerInvariant().Contains(q) ||
                                         c.Author.ToLowerInvariant().Contains(q) ||
                                         c.Hash.ToLowerInvariant().Contains(q)).ToList();
        }

        CommitDetail? selectedCommit = null;
        string? diff = null;

        if (!string.IsNullOrWhiteSpace(hash))
        {
            try
            {
                selectedCommit = await _gitService.GetCommitDetailsAsync(currentPath, hash);
                diff = await _gitService.GetCommitDiffAsync(currentPath, hash, file);
            }
            catch (Exception ex)
            {
                TempData["Error"] = ex.Message;
            }
        }

        var model = new CommitsViewModel
        {
            Repository = repoInfo,
            GitHub = _gitHubService.GetAuthInfo(currentPath),
            ActivePage = "Commits",
            Commits = commits,
            SearchQuery = search,
            SelectedHash = hash,
            SelectedCommit = selectedCommit,
            FileDiff = diff,
            SelectedFilePath = file,
            SuccessMessage = TempData["Success"]?.ToString(),
            ErrorMessage = TempData["Error"]?.ToString()
        };

        return View(model);
    }
}
