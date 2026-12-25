using Microsoft.AspNetCore.Mvc;
using GitManager.Api.Models;
using GitManager.Api.Services;

namespace GitManager.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CommitsController : ControllerBase
{
    private readonly IGitService _gitService;

    public CommitsController(IGitService gitService)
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
    public async Task<IActionResult> GetCommits([FromQuery] int limit = 50, [FromQuery] int skip = 0)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var commits = await _gitService.GetCommitsAsync(repoPath, limit, skip);
            return Ok(ApiResponse<List<CommitSummary>>.Ok(commits));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("{hash}")]
    public async Task<IActionResult> GetCommit(string hash)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var detail = await _gitService.GetCommitDetailsAsync(repoPath, hash);
            return Ok(ApiResponse<CommitDetail>.Ok(detail));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("{hash}/diff")]
    public async Task<IActionResult> GetCommitDiff(string hash, [FromQuery] string? file = null)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var diff = await _gitService.GetCommitDiffAsync(repoPath, hash, file);
            return Ok(ApiResponse<object>.Ok(new { diff, hash, file }));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }
}
