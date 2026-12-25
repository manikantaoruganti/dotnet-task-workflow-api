using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using TaskWorkflowApi.Api.Controllers;
using TaskWorkflowApi.Api.Data;
using TaskWorkflowApi.Api.Dtos;
using TaskWorkflowApi.Api.Models;
using TaskWorkflowApi.Api.Repositories;
using Xunit;
using TaskStatus = TaskWorkflowApi.Api.Models.TaskStatus;

namespace TaskWorkflowApi.Tests;

/// <summary>
/// Deterministic tests exercising TasksController and EfTaskRepository against a real in-memory SQLite database.
/// Using SQLite :memory: (rather than EF InMemory) validates constraints, indexes, and value converters.
/// </summary>
public sealed class TasksControllerTests
{
    private static readonly DateTimeOffset BaseTime = new(2025, 1, 15, 9, 0, 0, TimeSpan.Zero);

    private sealed class FixedTimeProvider(DateTimeOffset initialUtcNow) : TimeProvider
    {
        private DateTimeOffset _now = initialUtcNow;

        public void Advance(TimeSpan delta) => _now = _now.Add(delta);

        public override DateTimeOffset GetUtcNow() => _now;
    }

    private sealed class TestHarness : IAsyncDisposable
    {
        private readonly SqliteConnection _connection;

        public AppDbContext DbContext { get; }
        public FixedTimeProvider TimeProvider { get; }
        public EfTaskRepository Repository { get; }
        public TasksController Controller { get; }

        private TestHarness(SqliteConnection connection, AppDbContext dbContext, FixedTimeProvider timeProvider)
        {
            _connection = connection;
            DbContext = dbContext;
            TimeProvider = timeProvider;
            Repository = new EfTaskRepository(dbContext, timeProvider);
            Controller = new TasksController(Repository, timeProvider);
        }

        public static async Task<TestHarness> CreateAsync()
        {
            var connection = new SqliteConnection("DataSource=:memory:");
            await connection.OpenAsync();

            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseSqlite(connection)
                .Options;

            var dbContext = new AppDbContext(options);
            await dbContext.Database.EnsureCreatedAsync();

            return new TestHarness(connection, dbContext, new FixedTimeProvider(BaseTime));
        }

        public async ValueTask DisposeAsync()
        {
            await DbContext.DisposeAsync();
            await _connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task Create_ReturnsCreatedAtAction_WithPendingTaskResponseDto()
    {
        await using var harness = await TestHarness.CreateAsync();

        var result = await harness.Controller.Create(
            new CreateTaskRequest
            {
                Title = "  Review PR #42  ",
                Description = "  Check DTO mapping and indexes  "
            },
            CancellationToken.None);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        Assert.Equal(nameof(TasksController.GetById), created.ActionName);

        var dto = Assert.IsType<TaskResponse>(created.Value);
        Assert.NotEqual(Guid.Empty, dto.Id);
        Assert.Equal("Review PR #42", dto.Title);
        Assert.Equal("Check DTO mapping and indexes", dto.Description);
        Assert.Equal(TaskStatus.Pending, dto.Status);
        Assert.Equal(BaseTime, dto.CreatedAtUtc);
        Assert.Equal(BaseTime, dto.UpdatedAtUtc);
    }

    [Fact]
    public async Task Create_WithWhitespaceTitle_ReturnsValidationProblem()
    {
        await using var harness = await TestHarness.CreateAsync();

        var result = await harness.Controller.Create(
            new CreateTaskRequest { Title = "   " },
            CancellationToken.None);

        var objectResult = Assert.IsType<ObjectResult>(result.Result);
        var details = Assert.IsType<ValidationProblemDetails>(objectResult.Value);
        Assert.True(details.Errors.ContainsKey(nameof(CreateTaskRequest.Title)));
    }

    [Fact]
    public async Task GetAll_FiltersByStatus_AndReturnsOrderedDtos()
    {
        await using var harness = await TestHarness.CreateAsync();

        var first = await CreateSeededTaskAsync(harness, "First task");
        harness.TimeProvider.Advance(TimeSpan.FromMinutes(5));
        var second = await CreateSeededTaskAsync(harness, "Second task");
        harness.TimeProvider.Advance(TimeSpan.FromMinutes(5));
        await harness.Controller.UpdateStatus(
            first.Id,
            new UpdateTaskStatusRequest { Status = TaskStatus.InProgress },
            CancellationToken.None);

        var allResult = await harness.Controller.GetAll(status: null, CancellationToken.None);
        var allOk = Assert.IsType<OkObjectResult>(allResult.Result);
        var allDtos = Assert.IsAssignableFrom<IReadOnlyList<TaskResponse>>(allOk.Value);
        Assert.Equal(2, allDtos.Count);
        Assert.Equal(second.Id, allDtos[0].Id); // newest CreatedAtUtc first

        var filteredResult = await harness.Controller.GetAll(TaskStatus.InProgress, CancellationToken.None);
        var filteredOk = Assert.IsType<OkObjectResult>(filteredResult.Result);
        var filteredDtos = Assert.IsAssignableFrom<IReadOnlyList<TaskResponse>>(filteredOk.Value);
        var onlyItem = Assert.Single(filteredDtos);
        Assert.Equal(first.Id, onlyItem.Id);
        Assert.Equal(TaskStatus.InProgress, onlyItem.Status);
    }

    [Fact]
    public async Task GetAll_WithStatusWithNoMatchingTasks_ReturnsEmptyOkList()
    {
        await using var harness = await TestHarness.CreateAsync();
        await CreateSeededTaskAsync(harness, "Still pending");

        var result = await harness.Controller.GetAll(TaskStatus.Completed, CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dtos = Assert.IsAssignableFrom<IReadOnlyList<TaskResponse>>(ok.Value);
        Assert.Empty(dtos);
    }

    [Theory]
    [InlineData(TaskStatus.Pending)]
    [InlineData(TaskStatus.InProgress)]
    [InlineData(TaskStatus.Completed)]
    public async Task GetAll_FiltersByEachStatus_ReturnsOnlyMatchingTasks(TaskStatus filterStatus)
    {
        await using var harness = await TestHarness.CreateAsync();

        var pending = await CreateSeededTaskAsync(harness, "Pending task");
        harness.TimeProvider.Advance(TimeSpan.FromMinutes(1));
        var inProgress = await CreateSeededTaskAsync(harness, "In progress task");
        harness.TimeProvider.Advance(TimeSpan.FromMinutes(1));
        var completed = await CreateSeededTaskAsync(harness, "Completed task");

        await harness.Controller.UpdateStatus(
            inProgress.Id,
            new UpdateTaskStatusRequest { Status = TaskStatus.InProgress },
            CancellationToken.None);
        await harness.Controller.UpdateStatus(
            completed.Id,
            new UpdateTaskStatusRequest { Status = TaskStatus.Completed },
            CancellationToken.None);

        var expectedId = filterStatus switch
        {
            TaskStatus.Pending => pending.Id,
            TaskStatus.InProgress => inProgress.Id,
            TaskStatus.Completed => completed.Id,
            _ => throw new ArgumentOutOfRangeException(nameof(filterStatus), filterStatus, null)
        };

        var result = await harness.Controller.GetAll(filterStatus, CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dtos = Assert.IsAssignableFrom<IReadOnlyList<TaskResponse>>(ok.Value);
        var only = Assert.Single(dtos);
        Assert.Equal(expectedId, only.Id);
        Assert.Equal(filterStatus, only.Status);
    }

    [Fact]
    public async Task GetById_WhenMissing_ReturnsNotFoundProblemDetails()
    {
        await using var harness = await TestHarness.CreateAsync();
        var missingId = Guid.NewGuid();

        var result = await harness.Controller.GetById(missingId, CancellationToken.None);

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        var problem = Assert.IsType<ProblemDetails>(notFound.Value);
        Assert.Equal(StatusCodes.Status404NotFound, problem.Status);
        Assert.Equal("Task not found", problem.Title);
        Assert.Contains(missingId.ToString(), problem.Detail);
    }

    [Fact]
    public async Task UpdateStatus_UpdatesStatusAndTimestamp_AndReturnsOk()
    {
        await using var harness = await TestHarness.CreateAsync();
        var seeded = await CreateSeededTaskAsync(harness, "Draft API contract");

        harness.TimeProvider.Advance(TimeSpan.FromMinutes(15));
        var expectedUpdatedAt = harness.TimeProvider.GetUtcNow();

        var result = await harness.Controller.UpdateStatus(
            seeded.Id,
            new UpdateTaskStatusRequest { Status = TaskStatus.Completed },
            CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var dto = Assert.IsType<TaskResponse>(ok.Value);
        Assert.Equal(TaskStatus.Completed, dto.Status);
        Assert.Equal(BaseTime, dto.CreatedAtUtc);
        Assert.Equal(expectedUpdatedAt, dto.UpdatedAtUtc);
    }

    [Fact]
    public async Task UpdateStatus_WhenMissing_ReturnsNotFoundProblemDetails()
    {
        await using var harness = await TestHarness.CreateAsync();
        var missingId = Guid.NewGuid();

        var result = await harness.Controller.UpdateStatus(
            missingId,
            new UpdateTaskStatusRequest { Status = TaskStatus.InProgress },
            CancellationToken.None);

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        var problem = Assert.IsType<ProblemDetails>(notFound.Value);
        Assert.Equal(StatusCodes.Status404NotFound, problem.Status);
        Assert.Equal("Task not found", problem.Title);
        Assert.Contains(missingId.ToString(), problem.Detail);
    }

    [Fact]
    public async Task UpdateStatus_WhenStatusMissing_ReturnsValidationProblem()
    {
        await using var harness = await TestHarness.CreateAsync();
        var seeded = await CreateSeededTaskAsync(harness, "Validate payload");

        var result = await harness.Controller.UpdateStatus(
            seeded.Id,
            new UpdateTaskStatusRequest { Status = null },
            CancellationToken.None);

        var objectResult = Assert.IsType<ObjectResult>(result.Result);
        var details = Assert.IsType<ValidationProblemDetails>(objectResult.Value);
        Assert.True(details.Errors.ContainsKey(nameof(UpdateTaskStatusRequest.Status)));
    }

    [Fact]
    public async Task Delete_RemovesExistingTask_AndReturnsNoContent()
    {
        await using var harness = await TestHarness.CreateAsync();
        var seeded = await CreateSeededTaskAsync(harness, "Delete me");

        var deleteResult = await harness.Controller.Delete(seeded.Id, CancellationToken.None);
        Assert.IsType<NoContentResult>(deleteResult);

        var getResult = await harness.Controller.GetById(seeded.Id, CancellationToken.None);
        Assert.IsType<NotFoundObjectResult>(getResult.Result);
    }

    [Fact]
    public async Task Delete_WhenMissing_ReturnsNotFoundProblemDetails()
    {
        await using var harness = await TestHarness.CreateAsync();
        var missingId = Guid.NewGuid();

        var result = await harness.Controller.Delete(missingId, CancellationToken.None);

        var notFound = Assert.IsType<NotFoundObjectResult>(result);
        var problem = Assert.IsType<ProblemDetails>(notFound.Value);
        Assert.Equal(StatusCodes.Status404NotFound, problem.Status);
        Assert.Equal("Task not found", problem.Title);
        Assert.Contains(missingId.ToString(), problem.Detail);
    }

    [Fact]
    public async Task Repository_ReadsUseNoTracking()
    {
        await using var harness = await TestHarness.CreateAsync();
        var seeded = await CreateSeededTaskAsync(harness, "Verify AsNoTracking");
        harness.DbContext.ChangeTracker.Clear();

        _ = await harness.Repository.GetAllAsync(null, CancellationToken.None);
        Assert.Empty(harness.DbContext.ChangeTracker.Entries());

        _ = await harness.Repository.GetByIdAsync(seeded.Id, CancellationToken.None);
        Assert.Empty(harness.DbContext.ChangeTracker.Entries());
    }

    [Fact]
    public async Task Repository_ReadsForwardCancellationToken()
    {
        await using var harness = await TestHarness.CreateAsync();
        using var cts = new CancellationTokenSource();
        cts.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => harness.Repository.GetAllAsync(null, cts.Token));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => harness.Repository.GetByIdAsync(Guid.NewGuid(), cts.Token));
    }

    private static async Task<TaskResponse> CreateSeededTaskAsync(TestHarness harness, string title)
    {
        var result = await harness.Controller.Create(
            new CreateTaskRequest { Title = title },
            CancellationToken.None);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        return Assert.IsType<TaskResponse>(created.Value);
    }
}
