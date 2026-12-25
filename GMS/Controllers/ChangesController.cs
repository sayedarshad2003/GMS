using Microsoft.AspNetCore.Mvc;
using GitManager.Mvc.Models;
using GitManager.Mvc.Services;
using GitManager.Mvc.ViewModels;

namespace GitManager.Mvc.Controllers;

public class ChangesController : Controller
{
    private readonly IGitService _gitService;
    private readonly IGitHubService _gitHubService;

    public ChangesController(IGitService gitService, IGitHubService gitHubService)
    {
        _gitService = gitService;
        _gitHubService = gitHubService;
    }

    public async Task<IActionResult> Index(string? file = null, bool staged = false)
    {
        var currentPath = HomeController.GetCurrentRepoPath();
        var repoInfo = await _gitService.GetRepositoryInfoAsync(currentPath);
        var (unstaged, stagedFiles, conflicts) = await _gitService.GetChangesAsync(currentPath);

        string? activeDiff = null;
        string? activeFile = file;

        if (string.IsNullOrWhiteSpace(activeFile))
        {
            if (unstaged.Count > 0)
            {
                activeFile = unstaged[0].Path;
                staged = false;
            }
            else if (stagedFiles.Count > 0)
            {
                activeFile = stagedFiles[0].Path;
                staged = true;
            }
        }

        if (!string.IsNullOrWhiteSpace(activeFile))
        {
            try
            {
                activeDiff = await _gitService.GetFileDiffAsync(currentPath, activeFile, staged);
            }
            catch (Exception ex)
            {
                activeDiff = $"Error reading diff: {ex.Message}";
            }
        }

        var model = new ChangesViewModel
        {
            Repository = repoInfo,
            GitHub = _gitHubService.GetAuthInfo(currentPath),
            ActivePage = "Changes",
            UnstagedFiles = unstaged,
            StagedFiles = stagedFiles,
            Conflicts = conflicts,
            ActiveFilePath = activeFile,
            ActiveFileIsStaged = staged,
            ActiveFileDiff = activeDiff,
            SuccessMessage = TempData["Success"]?.ToString(),
            ErrorMessage = TempData["Error"]?.ToString()
        };

        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Stage(string[] files)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            if (files != null && files.Length > 0)
            {
                await _gitService.StageFilesAsync(currentPath, files.ToList());
                TempData["Success"] = $"Staged {files.Length} file(s)";
            }
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> StageAll()
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            await _gitService.StageAllAsync(currentPath);
            TempData["Success"] = "Staged all modified and untracked files.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Unstage(string[] files)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            if (files != null && files.Length > 0)
            {
                await _gitService.UnstageFilesAsync(currentPath, files.ToList());
                TempData["Success"] = $"Unstaged {files.Length} file(s)";
            }
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UnstageAll()
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            await _gitService.UnstageAllAsync(currentPath);
            TempData["Success"] = "Unstaged all changes.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Discard(string[] files)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            if (files != null && files.Length > 0)
            {
                await _gitService.DiscardFilesAsync(currentPath, files.ToList());
                TempData["Success"] = $"Discarded modifications in {files.Length} file(s)";
            }
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Commit(string message, bool pushAfter = false)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            var (hash, msg) = await _gitService.CommitAsync(currentPath, message, pushAfter);
            TempData["Success"] = msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }
}
