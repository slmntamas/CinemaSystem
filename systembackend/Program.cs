using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.Services;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using systembackend.Services.Recommendation;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReact", policy =>
    {
        policy.WithOrigins("http://localhost:5173")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .WithExposedHeaders("X-Recommendation-Pending");
    });
});

builder.Services.AddControllers()
.AddJsonOptions(options =>
 {
     options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;

     options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
 });

builder.Services.AddDbContext<CinemaDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("CinemaConnection")));

builder.Services.AddHttpClient<TmdbService>();
builder.Services.AddScoped<TmdbService>();

builder.Services.AddScoped<TokenService>();

builder.Services.AddScoped<ActiveUserFilter>();

var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Hiányzik a Jwt:Key beállítás (dotnet user-secrets)!");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            NameClaimType = "name",
            RoleClaimType = "role",
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

// --- AI AJÁNLÓ ---
builder.Services.Configure<RecommendationOptions>(builder.Configuration.GetSection(RecommendationOptions.SectionName));
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<IEmbeddingProvider, QwenEmbeddingProvider>();
builder.Services.AddSingleton<MovieVectorStore>();
builder.Services.AddScoped<RecommendationService>();
builder.Services.AddSingleton<IChatProvider, QwenChatProvider>();
builder.Services.AddSingleton<RecommendationQueue>();
builder.Services.AddHostedService<RecommendationRefiner>();
builder.Services.AddHostedService<RecommendationWarmupService>();
// -----------------

var app = builder.Build();

app.UseCors("AllowReact");

app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();