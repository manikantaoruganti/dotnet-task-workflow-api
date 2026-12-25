using TaskWorkflowApi.Api.Models;
using TaskStatus = TaskWorkflowApi.Api.Models.TaskStatus;

namespace TaskWorkflowApi.Api.Repositories;

/// <summary>
/// Data access abstraction isolating controllers from EF Core tracking and DbContext details.
/// </summary>
public interface ITaskRepository
{
    Task<IReadOnlyList<TaskItem>> GetAllAsync(TaskStatus? status, CancellationToken cancellationToken = default);

    Task<TaskItem?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<TaskItem> AddAsync(TaskItem task, CancellationToken cancellationToken = default);

    Task<TaskItem?> UpdateStatusAsync(Guid id, TaskStatus status, CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
