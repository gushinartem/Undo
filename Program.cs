using Microsoft.EntityFrameworkCore;
using Undo.Data.DbConnection;
using Undo.Hubs;
using Undo.Services;


var builder = WebApplication.CreateBuilder(args);

builder.Services.AddRazorPages();


// services for signalR 
builder.Services.AddSignalR(options =>
{
    // because of long lines and etc
    options.MaximumReceiveMessageSize = 1024 * 1024; // 1 MB
});

builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection"));
});

builder.Services.AddScoped<BoardService>();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();

app.UseRouting();

app.UseAuthorization();

app.MapStaticAssets();


app.MapHub<DrawHub>("/drawHub");
app.MapRazorPages()
    .WithStaticAssets();

   

app.Run();
