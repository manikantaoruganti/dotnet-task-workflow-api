using Microsoft.EntityFrameworkCore;
using TaskWorkflowApi.Api.Data;
using TaskWorkflowApi.Api.Models;
using TaskStatus = TaskWorkflowApi.Api.Models.TaskStatus;

namespace TaskWorkflowApi.Api.Repositories;

/// <summary>
/// EF Core implementation of <see cref="ITaskRepository"/>.
/// Uses AsNoTracking() on read paths and forwards CancellationToken to every async database call.
/// </summary>
public sealed class EfTaskRepository : ITaskRepository
{
    private readonly AppDbContext _dbContext;
    private readonly TimeProvider _timeProvider;

    public EfTaskRepository(AppDbContext dbContext, TimeProvider timeProvider)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
    }

    public async Task<IReadOnlyList<TaskItem>> GetAllAsync(
        TaskStatus? status,
        CancellationToken cancellationToken = default)
    {
        IQueryable<TaskItem> query = _dbContext.Tasks.AsNoTracking();

        if (status.HasValue)
        {
            query = query.Where(t => t.Status == status.Value);
        }

        return await query
            .OrderByDescending(t => t.CreatedAtUtc)
            .ThenBy(t => t.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<TaskItem?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.Tasks
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
    }

    public async Task<TaskItem> AddAsync(
        TaskItem task,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(task);

        await _dbContext.Tasks.AddAsync(task, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return task;
    }

    public async Task<TaskItem?> UpdateStatusAsync(
        Guid id,
        TaskStatus status,
        CancellationToken cancellationToken = default)
    {
        var existing = await _dbContext.Tasks
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (existing is null)
        {
            return null;
        }

        // Workflow state transition guards are explicitly out of scope for v1.
        existing.Status = status;
        existing.UpdatedAtUtc = _timeProvider.GetUtcNow();

        await _dbContext.SaveChangesAsync(cancellationToken);

        return existing;
    }

    public async Task<bool> DeleteAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var existing = await _dbContext.Tasks
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (existing is null)
        {
            return false;
        }

        _dbContext.Tasks.Remove(existing);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return true;
    }
}
