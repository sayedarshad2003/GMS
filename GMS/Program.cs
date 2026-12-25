using GitManager.Mvc.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container for ASP.NET Core MVC 9
builder.Services.AddControllersWithViews();
builder.Services.AddHttpContextAccessor();

// Register Git & GitHub process services
builder.Services.AddSingleton<IGitProcessRunner, GitProcessRunner>();
builder.Services.AddSingleton<IGitHubService, GitHubService>();
builder.Services.AddScoped<IGitService, GitService>();

var app = builder.Build();

// Configure the HTTP request pipeline
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
