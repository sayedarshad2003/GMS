using Microsoft.AspNetCore.Mvc;
using GitManager.Mvc.Models;
using GitManager.Mvc.Services;
using GitManager.Mvc.ViewModels;

namespace GitManager.Mvc.Controllers;

public class SettingsController : Controller
{
    private readonly IGitService _gitService;
    private readonly IGitHubService _gitHubService;

    public SettingsController(IGitService gitService, IGitHubService gitHubService)
    {
        _gitService = gitService;
        _gitHubService = gitHubService;
    }

    public async Task<IActionResult> Index()
    {
        var currentPath = HomeController.GetCurrentRepoPath();
        var repoInfo = await _gitService.GetRepositoryInfoAsync(currentPath);
        var settings = await _gitService.GetSettingsAsync(currentPath);

        var model = new SettingsViewModel
        {
            Repository = repoInfo,
            GitHub = _gitHubService.GetAuthInfo(currentPath),
            ActivePage = "Settings",
            Settings = settings,
            SuccessMessage = TempData["Success"]?.ToString(),
            ErrorMessage = TempData["Error"]?.ToString()
        };

        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Save(GitSettings settings)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            await _gitService.UpdateSettingsAsync(currentPath, settings);
            TempData["Success"] = "Git author and safety settings saved.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }
}
