using Microsoft.AspNetCore.Mvc;
using GitManager.Api.Models;
using GitManager.Api.Services;

namespace GitManager.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SettingsController : ControllerBase
{
    private readonly IGitService _gitService;

    public SettingsController(IGitService gitService)
    {
        _gitService = gitService;
    }

    private string ResolveRepoPath()
    {
        if (Request.Headers.TryGetValue("x-repo-path", out var headerPath) && !string.IsNullOrWhiteSpace(headerPath))
            return headerPath!;
        return Directory.GetCurrentDirectory();
    }

    [HttpGet]
    public async Task<IActionResult> GetSettings()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var settings = await _gitService.GetSettingsAsync(repoPath);
            return Ok(ApiResponse<GitSettings>.Ok(settings));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPost]
    public async Task<IActionResult> UpdateSettings([FromBody] GitSettings updates)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var settings = await _gitService.UpdateSettingsAsync(repoPath, updates);
            return Ok(ApiResponse<GitSettings>.Ok(settings, "Settings updated successfully"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }
}
