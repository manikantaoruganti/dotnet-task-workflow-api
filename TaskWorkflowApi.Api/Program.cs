using System.Reflection;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;
using TaskWorkflowApi.Api.Data;
using TaskWorkflowApi.Api.Repositories;

var builder = WebApplication.CreateBuilder(args);

const string PreviewCorsPolicy = "PreviewUi";

// Serialize/deserialize enums (e.g., TaskStatus) as readable strings rather than integers.
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddProblemDetails();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=tasks.db";

builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseSqlite(connectionString);

    /*
     * PostgreSQL swap option (uncomment after adding Npgsql.EntityFrameworkCore.PostgreSQL):
     * options.UseNpgsql(connectionString);
     *
     * Note: Full SQLite-to-PostgreSQL parity (migrations, collation, concurrency tokens)
     * is intentionally out of scope for v1. See README.md before running against PostgreSQL.
     */
});

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<ITaskRepository, EfTaskRepository>();

var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy(PreviewCorsPolicy, policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Task Workflow API",
        Version = "v1",
        Description = "Deterministic task workflow starter API (v1). Auth/RBAC, pagination, workflow state guards, EF migrations, and PostgreSQL parity are out of scope."
    });

    var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    if (File.Exists(xmlPath))
    {
        options.IncludeXmlComments(xmlPath);
    }
});

var app = builder.Build();

// Development convenience only: EnsureCreated() creates tasks.db without tracking schema history.
// Replace with EF Core migrations before deploying to shared or production environments.
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await dbContext.Database.EnsureCreatedAsync();

    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "Task Workflow API v1");
    });
}
else
{
    app.UseExceptionHandler();
}

app.UseCors(PreviewCorsPolicy);
app.MapControllers();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }))
    .ExcludeFromDescription();

await app.RunAsync();
