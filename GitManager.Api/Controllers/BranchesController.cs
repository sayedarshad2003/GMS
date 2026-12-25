using Microsoft.AspNetCore.Mvc;
using GitManager.Api.Models;
using GitManager.Api.Services;

namespace GitManager.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BranchesController : ControllerBase
{
    private readonly IGitService _gitService;

    public BranchesController(IGitService gitService)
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
    public async Task<IActionResult> GetBranches()
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var (local, remote, current) = await _gitService.GetBranchesAsync(repoPath);
            return Ok(ApiResponse<object>.Ok(new { local, remote, current }));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPost("checkout")]
    public async Task<IActionResult> Checkout([FromBody] CheckoutBranchRequest request)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.CheckoutBranchAsync(repoPath, request.Branch, request.CreateNew);
            return Ok(ApiResponse<object>.Ok(new { request.Branch }, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "CHECKOUT_FAILED"));
        }
    }

    [HttpPost("create")]
    public async Task<IActionResult> Create([FromBody] CreateBranchRequest request)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.CreateBranchAsync(repoPath, request.Branch, request.StartPoint);
            return Ok(ApiResponse<object>.Ok(new { request.Branch }, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "CREATE_BRANCH_FAILED"));
        }
    }

    [HttpDelete("{branch}")]
    public async Task<IActionResult> Delete(string branch, [FromQuery] bool force = false)
    {
        try
        {
            var repoPath = ResolveRepoPath();
            var msg = await _gitService.DeleteBranchAsync(repoPath, branch, force);
            return Ok(ApiResponse<object>.Ok(new { branch }, msg));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message, "DELETE_BRANCH_FAILED"));
        }
    }
}
