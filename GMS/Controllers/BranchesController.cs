using Microsoft.AspNetCore.Mvc;
using GitManager.Mvc.Models;
using GitManager.Mvc.Services;
using GitManager.Mvc.ViewModels;

namespace GitManager.Mvc.Controllers;

public class BranchesController : Controller
{
    private readonly IGitService _gitService;
    private readonly IGitHubService _gitHubService;

    public BranchesController(IGitService gitService, IGitHubService gitHubService)
    {
        _gitService = gitService;
        _gitHubService = gitHubService;
    }

    public async Task<IActionResult> Index(string search = "")
    {
        var currentPath = HomeController.GetCurrentRepoPath();
        var repoInfo = await _gitService.GetRepositoryInfoAsync(currentPath);
        var (local, remote, current) = await _gitService.GetBranchesAsync(currentPath);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim().ToLowerInvariant();
            local = local.Where(b => b.Name.ToLowerInvariant().Contains(q)).ToList();
            remote = remote.Where(b => b.Name.ToLowerInvariant().Contains(q)).ToList();
        }

        var model = new BranchesViewModel
        {
            Repository = repoInfo,
            GitHub = _gitHubService.GetAuthInfo(currentPath),
            ActivePage = "Branches",
            LocalBranches = local,
            RemoteBranches = remote,
            CurrentBranch = current,
            SearchQuery = search,
            SuccessMessage = TempData["Success"]?.ToString(),
            ErrorMessage = TempData["Error"]?.ToString()
        };

        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Checkout(string branch, bool createNew = false)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            var msg = await _gitService.CheckoutBranchAsync(currentPath, branch, createNew);
            TempData["Success"] = msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(string branch, string? startPoint = null)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            var msg = await _gitService.CreateBranchAsync(currentPath, branch, startPoint);
            TempData["Success"] = msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Delete(string branch, bool force = false)
    {
        try
        {
            var currentPath = HomeController.GetCurrentRepoPath();
            var msg = await _gitService.DeleteBranchAsync(currentPath, branch, force);
            TempData["Success"] = msg;
        }
        catch (Exception ex)
        {
            TempData["Error"] = ex.Message;
        }
        return RedirectToAction("Index");
    }
}
