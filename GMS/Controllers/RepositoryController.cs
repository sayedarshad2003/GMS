using Microsoft.AspNetCore.Mvc;
using GitManager.Mvc.Models;
using GitManager.Mvc.Services;
using GitManager.Mvc.ViewModels;

namespace GitManager.Mvc.Controllers;

public class RepositoryController : Controller
{
    private readonly IGitService _gitService;
    private readonly IGitHubService _gitHubService;

    public RepositoryController(IGitService gitService, IGitHubService gitHubService)
    {
        _gitService = gitService;
        _gitHubService = gitHubService;
    }

    public async Task<IActionResult> Index()
    {
        var currentPath = HomeController.GetCurrentRepoPath();
        var repoInfo = await _gitService.GetRepositoryInfoAsync(currentPath);

        var model = new BaseViewModel
        {
            Repository = repoInfo,
            GitHub = _gitHubService.GetAuthInfo(currentPath),
            ActivePage = "Repository",
            SuccessMessage = TempData["Success"]?.ToString(),
            ErrorMessage = TempData["Error"]?.ToString()
        };

        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Connect(string path)
    {
        try
        {
            var target = string.IsNullOrWhiteSpace(path) ? Directory.GetCurrentDirectory() : Path.GetFullPath(path);
            var isGit = await _gitService.IsInsideWorkTreeAsync(target);
            if (!isGit)
            {
                TempData["Error"] = $"The directory '{target}' is not a valid Git repository.";
                return RedirectToAction("Index");
            }

            HomeController.SetCurrentRepoPath(target);
            TempData["Success"] = $"Connected to repository at {target}";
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
    public async Task<IActionResult> Init(string path, string branch = "main")
    {
        try
        {
            var target = string.IsNullOrWhiteSpace(path) ? Directory.GetCurrentDirectory() : Path.GetFullPath(path);
            if (!Directory.Exists(target))
            {
                Directory.CreateDirectory(target);
            }

            await _gitService.InitRepositoryAsync(target, branch);
            HomeController.SetCurrentRepoPath(target);
            TempData["Success"] = $"Initialized empty Git repository at {target} with branch '{branch}'.";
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
    public async Task<IActionResult> AddRemote(string name, string url)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            await _gitHubService.SetRemoteAsync(currentPath, name, url);
            TempData["Success"] = $"Remote '{name}' configured to '{url}'";
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }
}
