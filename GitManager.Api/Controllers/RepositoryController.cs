using Microsoft.AspNetCore.Mvc;
using GitManager.Api.Models;
using GitManager.Api.Services;

namespace GitManager.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RepositoryController : ControllerBase
{
    private readonly IGitService _gitService;

    public RepositoryController(IGitService gitService)
    {
        _gitService = gitService;
    }

    private string ResolveRepoPath()
    {
        if (Request.Headers.TryGetValue("x-repo-path", out var headerPath) && !string.IsNullOrWhiteSpace(headerPath))
            return headerPath!;

        if (Request.Query.TryGetValue("repoPath", out var queryPath) && !string.IsNullOrWhiteSpace(queryPath))
            return queryPath!;

        return Directory.GetCurrentDirectory();
    }

    [HttpGet("suggested")]
    public IActionResult GetSuggested()
    {
        var cwd = Directory.GetCurrentDirectory();
        return Ok(ApiResponse<object>.Ok(new
        {
            CurrentWorkingDirectory = cwd,
            WorkspaceName = Path.GetFileName(cwd)
        }));
    }

    [HttpPost("connect")]
    public async Task<IActionResult> Connect([FromBody] ConnectRepositoryRequest request)
    {
        try
        {
            var targetPath = !string.IsNullOrWhiteSpace(request?.Path) ? request.Path : Directory.GetCurrentDirectory();
            var info = await _gitService.GetRepositoryInfoAsync(targetPath);
            if (!info.IsGitRepo)
            {
                return BadRequest(ApiResponse<RepositoryInfo>.Fail("This directory is not a Git repository.", "NOT_A_GIT_REPOSITORY"));
            }
            return Ok(ApiResponse<RepositoryInfo>.Ok(info, "Repository connected successfully"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "CONNECT_FAILED"));
        }
    }

    [HttpPost("init")]
    public async Task<IActionResult> Init([FromBody] InitRepositoryRequest request)
    {
        try
        {
            var targetPath = !string.IsNullOrWhiteSpace(request?.Path) ? request.Path : Directory.GetCurrentDirectory();
            var info = await _gitService.InitRepositoryAsync(targetPath, request?.InitialBranch ?? "main");
            return Ok(ApiResponse<RepositoryInfo>.Ok(info, "Repository initialized"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "INIT_FAILED"));
        }
    }

    [HttpGet("info")]
    public async Task<IActionResult> GetInfo()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var info = await _gitService.GetRepositoryInfoAsync(repoPath);
            return Ok(ApiResponse<RepositoryInfo>.Ok(info));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("status")]
    public async Task<IActionResult> GetStatus()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var info = await _gitService.GetRepositoryInfoAsync(repoPath);
            return Ok(ApiResponse<object>.Ok(new
            {
                info.CurrentBranch,
                info.Ahead,
                info.Behind,
                info.IsClean,
                info.ChangedFilesCount,
                info.StagedFilesCount,
                info.LastCommit,
                info.Remotes
            }));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }
}
