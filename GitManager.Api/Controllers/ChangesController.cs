using Microsoft.AspNetCore.Mvc;
using GitManager.Api.Models;
using GitManager.Api.Services;

namespace GitManager.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ChangesController : ControllerBase
{
    private readonly IGitService _gitService;

    public ChangesController(IGitService gitService)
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
    public async Task<IActionResult> GetChanges()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var (unstaged, staged, conflicts) = await _gitService.GetChangesAsync(repoPath);
            return Ok(ApiResponse<object>.Ok(new { unstaged, staged, conflicts }));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("diff")]
    public async Task<IActionResult> GetDiff([FromQuery] string path, [FromQuery] bool staged = false)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(path))
                return BadRequest(ApiResponse<object>.Fail("Path query parameter is required"));

            var repoPath = ResolveRepoPath();
            var diff = await _gitService.GetFileDiffAsync(repoPath, path, staged);
            return Ok(ApiResponse<object>.Ok(new { diff, path, staged }));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }
}
