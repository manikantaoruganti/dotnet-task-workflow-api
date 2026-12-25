namespace TaskWorkflowApi.Api.Models;

/// <summary>
/// Supported lifecycle states for a workflow task in v1.
/// Note: State transition guards (e.g., blocking Completed -> Pending) are out of scope for v1.
/// </summary>
public enum TaskStatus
{
    Pending = 0,
    InProgress = 1,
    Completed = 2
}

/// <summary>
/// Persistence entity mapped by EF Core.
/// Never expose this type directly from API controllers; always project to TaskResponse DTOs.
/// </summary>
public sealed class TaskItem
{
    public Guid Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; }

    public TaskStatus Status { get; set; } = TaskStatus.Pending;

    public DateTimeOffset CreatedAtUtc { get; set; }

    public DateTimeOffset UpdatedAtUtc { get; set; }
}
