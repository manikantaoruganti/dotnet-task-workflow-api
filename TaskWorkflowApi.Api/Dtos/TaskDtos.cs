using System.ComponentModel.DataAnnotations;
using TaskWorkflowApi.Api.Models;
using TaskStatus = TaskWorkflowApi.Api.Models.TaskStatus;

namespace TaskWorkflowApi.Api.Dtos;

/// <summary>
/// Request payload for creating a new task.
/// New tasks always start in <see cref="TaskStatus.Pending"/>.
/// </summary>
public sealed record CreateTaskRequest
{
    [Required(AllowEmptyStrings = false, ErrorMessage = "Title is required.")]
    [StringLength(200, MinimumLength = 1, ErrorMessage = "Title must be between 1 and 200 characters.")]
    public string Title { get; init; } = string.Empty;

    [StringLength(2000, ErrorMessage = "Description must be 2000 characters or fewer.")]
    public string? Description { get; init; }
}

/// <summary>
/// Request payload for updating a task's status.
/// Nullable Status paired with [Required] prevents an omitted JSON field from silently binding to Pending (0).
/// </summary>
public sealed record UpdateTaskStatusRequest
{
    [Required(ErrorMessage = "Status is required.")]
    [EnumDataType(typeof(TaskStatus), ErrorMessage = "Status must be one of: Pending, InProgress, Completed.")]
    public TaskStatus? Status { get; init; }
}

/// <summary>
/// Public API representation of a task. Decouples HTTP contract from EF Core entity shape.
/// </summary>
public sealed record TaskResponse(
    Guid Id,
    string Title,
    string? Description,
    TaskStatus Status,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc)
{
    public static TaskResponse FromEntity(TaskItem entity)
    {
        ArgumentNullException.ThrowIfNull(entity);

        return new TaskResponse(
            entity.Id,
            entity.Title,
            entity.Description,
            entity.Status,
            entity.CreatedAtUtc,
            entity.UpdatedAtUtc);
    }
}
