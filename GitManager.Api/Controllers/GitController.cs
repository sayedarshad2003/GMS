using Microsoft.AspNetCore.Mvc;
using GitManager.Api.Models;
using GitManager.Api.Services;

namespace GitManager.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class GitController : ControllerBase
{
    private readonly IGitService _gitService;
    private readonly IGitProcessRunner _runner;

    public GitController(IGitService gitService, IGitProcessRunner runner)
    {
        _gitService = gitService;
        _runner = runner;
    }

    private string ResolveRepoPath()
    {
        if (Request.Headers.TryGetValue("x-repo-path", out var headerPath) && !string.IsNullOrWhiteSpace(headerPath))
            return headerPath!;
        return Directory.GetCurrentDirectory();
    }

    [HttpPost("stage")]
    public async Task<IActionResult> Stage([FromBody] StageFilesRequest request)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.StageFilesAsync(repoPath, request.Files);
            return Ok(ApiResponse<object>.Ok(new { count = request.Files.Count }, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "STAGE_FAILED"));
        }
    }

    [HttpPost("stage-all")]
    public async Task<IActionResult> StageAll()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.StageAllAsync(repoPath);
            return Ok(ApiResponse<object>.Ok(null, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "STAGE_ALL_FAILED"));
        }
    }

    [HttpPost("unstage")]
    public async Task<IActionResult> Unstage([FromBody] StageFilesRequest request)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.UnstageFilesAsync(repoPath, request.Files);
            return Ok(ApiResponse<object>.Ok(new { count = request.Files.Count }, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "UNSTAGE_FAILED"));
        }
    }

    [HttpPost("unstage-all")]
    public async Task<IActionResult> UnstageAll()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.UnstageAllAsync(repoPath);
            return Ok(ApiResponse<object>.Ok(null, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "UNSTAGE_ALL_FAILED"));
        }
    }

    [HttpPost("discard")]
    public async Task<IActionResult> Discard([FromBody] StageFilesRequest request)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.DiscardFilesAsync(repoPath, request.Files);
            return Ok(ApiResponse<object>.Ok(new { count = request.Files.Count }, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "DISCARD_FAILED"));
        }
    }

    [HttpPost("commit")]
    public async Task<IActionResult> Commit([FromBody] CommitRequest request)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var (hash, msg) = await _gitService.CommitAsync(repoPath, request.Message, request.PushAfter);
            return Ok(ApiResponse<object>.Ok(new { commitHash = hash, pushed = request.PushAfter }, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "COMMIT_FAILED"));
        }
    }

    [HttpPost("fetch")]
    public async Task<IActionResult> Fetch()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.FetchAsync(repoPath);
            return Ok(ApiResponse<object>.Ok(null, "Fetch completed successfully"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "FETCH_FAILED"));
        }
    }

    [HttpPost("pull")]
    public async Task<IActionResult> Pull()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.PullAsync(repoPath);
            return Ok(ApiResponse<object>.Ok(null, "Pull completed successfully"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "PULL_FAILED"));
        }
    }

    [HttpPost("push")]
    public async Task<IActionResult> Push([FromBody] PushRequest? request)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.PushAsync(repoPath, request?.Force ?? false);
            return Ok(ApiResponse<object>.Ok(null, "Changes pushed successfully"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "PUSH_FAILED"));
        }
    }

    [HttpGet("logs")]
    public IActionResult GetLogs()
    {
        return Ok(ApiResponse<List<OperationLog>>.Ok(_runner.GetLogs()));
    }

    [HttpPost("clear-logs")]
    public IActionResult ClearLogs()
    {
        _runner.ClearLogs();
        return Ok(ApiResponse<object>.Ok(null, "Logs cleared"));
    }
}
