using Microsoft.AspNetCore.Mvc;
using GitManager.Mvc.Models;
using GitManager.Mvc.Services;
using GitManager.Mvc.ViewModels;

namespace GitManager.Mvc.Controllers;

public class GitHubController : Controller
{
    private readonly IGitService _gitService;
    private readonly IGitHubService _gitHubService;

    public GitHubController(IGitService gitService, IGitHubService gitHubService)
    {
        _gitService = gitService;
        _gitHubService = gitHubService;
    }

    public async Task<IActionResult> Index()
    {
        var currentPath = HomeController.GetCurrentRepoPath();
        var repoInfo = await _gitService.GetRepositoryInfoAsync(currentPath);
        var authInfo = _gitHubService.GetAuthInfo(currentPath);

        GitHubUserProfile? profile = null;
        if (authInfo.HasToken && !string.IsNullOrWhiteSpace(authInfo.TokenMasked))
        {
            try
            {
                // Profile info already cached or testable
            }
            catch { }
        }

        var model = new GitHubViewModel
        {
            Repository = repoInfo,
            GitHub = authInfo,
            ActivePage = "GitHub",
            UserProfile = profile,
            RemoteName = "origin",
            RemoteUrl = repoInfo.Remotes.FirstOrDefault()?.Url ?? "",
            SuccessMessage = TempData["Success"]?.ToString(),
            ErrorMessage = TempData["Error"]?.ToString()
        };

        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> SaveToken(string token)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            var auth = await _gitHubService.SetTokenAsync(currentPath, token);
            TempData["Success"] = auth.HasToken
                ? $"GitHub token saved! Authenticated as @{auth.Username}"
                : "GitHub token removed.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Clone(string url, string targetPath, string? token = null)
    {
        try
        {
            var destination = await _gitHubService.CloneAsync(url, targetPath, token);
            HomeController.SetCurrentRepoPath(destination);
            TempData["Success"] = $"Successfully cloned repository from GitHub into {destination}";
            return RedirectToAction("Index", "Home");
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
            return RedirectToAction("Index");
        }
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Pull()
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            var msg = await _gitService.PullAsync(currentPath);
            TempData["Success"] = "GitHub Pull completed: " + msg;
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
            var currentPath = HomeController.GetCurrentRepoPath();
            var msg = await _gitService.PushAsync(currentPath, force);
            TempData["Success"] = "GitHub Push completed: " + msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> SetRemote(string name, string url)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            var msg = await _gitHubService.SetRemoteAsync(currentPath, name, url);
            TempData["Success"] = msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }
}
