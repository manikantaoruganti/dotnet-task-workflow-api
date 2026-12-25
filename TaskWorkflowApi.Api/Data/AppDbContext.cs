using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using TaskWorkflowApi.Api.Models;

namespace TaskWorkflowApi.Api.Data;

/// <summary>
/// EF Core database context for task workflow persistence.
/// Defaults to SQLite in v1; PostgreSQL parity (migrations, collation, concurrency) is out of scope for v1.
/// </summary>
public sealed class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<TaskItem> Tasks => Set<TaskItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        var entity = modelBuilder.Entity<TaskItem>();

        entity.ToTable("tasks");

        entity.HasKey(t => t.Id);

        entity.Property(t => t.Title)
            .IsRequired()
            .HasMaxLength(200);

        entity.Property(t => t.Description)
            .HasMaxLength(2000);

        entity.Property(t => t.Status)
            .IsRequired()
            .HasConversion<string>()
            .HasMaxLength(32);

        entity.Property(t => t.CreatedAtUtc)
            .IsRequired();

        entity.Property(t => t.UpdatedAtUtc)
            .IsRequired();

        // SQLite cannot natively ORDER BY DateTimeOffset expressions in EF Core 8.
        // Storing UTC-normalized round-trip ("O") strings preserves deterministic chronological ordering in SQLite
        // while leaving PostgreSQL free to map native timestamptz columns when swapped.
        if (Database.IsSqlite())
        {
            var utcIsoConverter = new ValueConverter<DateTimeOffset, string>(
                v => v.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture),
                v => DateTimeOffset.Parse(v, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind));

            entity.Property(t => t.CreatedAtUtc).HasConversion(utcIsoConverter);
            entity.Property(t => t.UpdatedAtUtc).HasConversion(utcIsoConverter);
        }

        // Index supports filtered list queries: GET /api/tasks?status={status}
        entity.HasIndex(t => t.Status)
            .HasDatabaseName("ix_tasks_status");
    }
}
