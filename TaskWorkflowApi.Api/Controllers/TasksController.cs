using Microsoft.AspNetCore.Mvc;
using TaskWorkflowApi.Api.Dtos;
using TaskWorkflowApi.Api.Models;
using TaskWorkflowApi.Api.Repositories;
using TaskStatus = TaskWorkflowApi.Api.Models.TaskStatus;

namespace TaskWorkflowApi.Api.Controllers;

/// <summary>
/// REST endpoints for task workflow CRUD operations.
/// Enforces strict DTO boundaries; EF Core entities are never accepted or returned directly.
/// </summary>
[ApiController]
[Route("api/tasks")]
[Produces("application/json")]
public sealed class TasksController : ControllerBase
{
    private readonly ITaskRepository _repository;
    private readonly TimeProvider _timeProvider;

    public TasksController(ITaskRepository repository, TimeProvider timeProvider)
    {
        _repository = repository;
        _timeProvider = timeProvider;
    }

    /// <summary>
    /// Lists tasks, optionally filtered by status.
    /// Pagination is out of scope for v1.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<TaskResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<IReadOnlyList<TaskResponse>>> GetAll(
        [FromQuery] TaskStatus? status,
        CancellationToken cancellationToken)
    {
        var tasks = await _repository.GetAllAsync(status, cancellationToken);
        var response = tasks.Select(TaskResponse.FromEntity).ToList();
        return Ok(response);
    }

    /// <summary>
    /// Retrieves a single task by ID.
    /// </summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(TaskResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskResponse>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var task = await _repository.GetByIdAsync(id, cancellationToken);
        if (task is null)
        {
            return NotFound(new ProblemDetails
            {
                Status = StatusCodes.Status404NotFound,
                Title = "Task not found",
                Detail = $"No task exists with id '{id}'."
            });
        }

        return Ok(TaskResponse.FromEntity(task));
    }

    /// <summary>
    /// Creates a new task in Pending status.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(TaskResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TaskResponse>> Create(
        [FromBody] CreateTaskRequest request,
        CancellationToken cancellationToken)
    {
        var trimmedTitle = request.Title.Trim();
        if (string.IsNullOrWhiteSpace(trimmedTitle))
        {
            ModelState.AddModelError(nameof(request.Title), "Title cannot be empty or whitespace.");
            return ValidationProblem(ModelState);
        }

        var trimmedDescription = string.IsNullOrWhiteSpace(request.Description)
            ? null
            : request.Description.Trim();

        var now = _timeProvider.GetUtcNow();
        var entity = new TaskItem
        {
            Id = Guid.NewGuid(),
            Title = trimmedTitle,
            Description = trimmedDescription,
            Status = TaskStatus.Pending,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var created = await _repository.AddAsync(entity, cancellationToken);
        var response = TaskResponse.FromEntity(created);

        return CreatedAtAction(
            nameof(GetById),
            new { id = response.Id },
            response);
    }

    /// <summary>
    /// Updates a task's workflow status.
    /// Note: Transition guards (e.g., rejecting Completed -> Pending) are out of scope for v1.
    /// </summary>
    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(typeof(TaskResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskResponse>> UpdateStatus(
        Guid id,
        [FromBody] UpdateTaskStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (!request.Status.HasValue)
        {
            ModelState.AddModelError(nameof(request.Status), "Status is required.");
            return ValidationProblem(ModelState);
        }

        var updated = await _repository.UpdateStatusAsync(id, request.Status.Value, cancellationToken);
        if (updated is null)
        {
            return NotFound(new ProblemDetails
            {
                Status = StatusCodes.Status404NotFound,
                Title = "Task not found",
                Detail = $"No task exists with id '{id}'."
            });
        }

        return Ok(TaskResponse.FromEntity(updated));
    }

    /// <summary>
    /// Deletes a task by ID.
    /// </summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken cancellationToken)
    {
        var deleted = await _repository.DeleteAsync(id, cancellationToken);
        if (!deleted)
        {
            return NotFound(new ProblemDetails
            {
                Status = StatusCodes.Status404NotFound,
                Title = "Task not found",
                Detail = $"No task exists with id '{id}'."
            });
        }

        return NoContent();
    }
}
