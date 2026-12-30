using Undo.Hubs;


var builder = WebApplication.CreateBuilder(args);

builder.Services.AddRazorPages();


// services for signalR 
builder.Services.AddSignalR();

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
