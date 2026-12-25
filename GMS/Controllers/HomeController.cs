using Microsoft.AspNetCore.Mvc;
using GitManager.Mvc.Models;
using GitManager.Mvc.Services;
using GitManager.Mvc.ViewModels;

namespace GitManager.Mvc.Controllers;

public class HomeController : Controller
{
    private readonly IGitService _gitService;
    private readonly IGitHubService _gitHubService;
    private static string _currentRepoPath = Directory.GetCurrentDirectory();

    public HomeController(IGitService gitService, IGitHubService gitHubService)
    {
        _gitService = gitService;
        _gitHubService = gitHubService;
    }

    public static string GetCurrentRepoPath() => _currentRepoPath;
    public static void SetCurrentRepoPath(string path) => _currentRepoPath = path;

    public async Task<IActionResult> Index()
    {
        var repoInfo = await _gitService.GetRepositoryInfoAsync(_currentRepoPath);
        if (!repoInfo.IsGitRepo)
        {
            return RedirectToAction("Index", "Repository");
        }

        var (local, remote, _) = await _gitService.GetBranchesAsync(_currentRepoPath);
        var recentCommits = await _gitService.GetCommitsAsync(_currentRepoPath, 5, 0);

        var model = new DashboardViewModel
        {
            Repository = repoInfo,
            GitHub = _gitHubService.GetAuthInfo(_currentRepoPath),
            ActivePage = "Home",
            RecentCommits = recentCommits,
            Branches = local,
            SuccessMessage = TempData["Success"]?.ToString(),
            ErrorMessage = TempData["Error"]?.ToString()
        };

        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Fetch()
    {
        try
        {
            await _gitService.FetchAsync(_currentRepoPath);
            TempData["Success"] = "Fetched latest references from remotes.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Pull()
    {
        try
        {
            var msg = await _gitService.PullAsync(_currentRepoPath);
            TempData["Success"] = "Pull completed: " + msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Push(bool force = false)
    {
        try
        {
            var msg = await _gitService.PushAsync(_currentRepoPath, force);
            TempData["Success"] = "Push completed: " + msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }
}
