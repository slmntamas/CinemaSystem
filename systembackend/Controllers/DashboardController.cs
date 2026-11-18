using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class DashboardController : ControllerBase
    {
        private const int SoonWindowMinutes = 60;

        private readonly CinemaDbContext _context;

        public DashboardController(CinemaDbContext context)
        {
            _context = context;
        }

        private sealed class TicketRow
        {
            public decimal Price { get; set; }
            public string TicketType { get; set; } = "Jegy";
            public string SeatType { get; set; } = "Szék";
        }

        private sealed class BookingRow
        {
            public DateTime Time { get; set; }
            public bool Paid { get; set; }
            public bool Cancelled { get; set; }
            public decimal Total { get; set; }
            public string? ScreeningType { get; set; }
            public int? MovieId { get; set; }
            public string MovieTitle { get; set; } = "";
            public List<TicketRow> Tickets { get; set; } = new();
        }

        private sealed class MovieRow
        {
            public int Id { get; set; }
            public string Title { get; set; } = "";
            public decimal Revenue { get; set; }
            public int Tickets { get; set; }
        }

        private sealed class ScreeningRow
        {
            public int Id { get; set; }
            public DateTime StartTime { get; set; }
            public DateTime EndTime { get; set; }
            public int? RoomId { get; set; }
            public string MovieTitle { get; set; } = "";
            public string RoomName { get; set; } = "";
            public int Cleanup { get; set; }
            public int Capacity { get; set; }
            public int Sold { get; set; }
        }

        private static object Summarize(List<BookingRow> list)
        {
            var paid = list.Where(b => b.Paid).ToList();

            return new
            {
                Revenue = paid.Sum(b => b.Total),
                Tickets = paid.Sum(b => b.Tickets.Count),
                Bookings = paid.Count,
                Cancelled = list.Count(b => b.Cancelled)
            };
        }

        private async Task<(int Sold, int Capacity, int Screenings)> OccupancyAsync(DateTime from, DateTime to)
        {
            var screenings = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.IsPublished && s.StartTime >= from && s.StartTime < to)
                .Select(s => new
                {
                    Capacity = _context.Seats.Count(t => t.RoomId == s.RoomId && t.IsAvailable != false),
                    Sold = _context.Bookings
                        .Where(b => b.ScreeningId == s.Id && b.BookingStatus == "Paid")
                        .Sum(b => b.Tickets.Count())
                })
                .ToListAsync();

            return (screenings.Sum(s => s.Sold), screenings.Sum(s => s.Capacity), screenings.Count);
        }

        private static int Percent(int sold, int capacity) =>
            capacity > 0 ? (int)Math.Round(100.0 * sold / capacity) : 0;

        private static object ToLive(ScreeningRow s) => new
        {
            s.Id,
            s.StartTime,
            s.EndTime,
            s.MovieTitle,
            s.RoomName,
            s.Capacity,
            s.Sold
        };

        [HttpGet]
        public async Task<IActionResult> Get([FromQuery] string range = "7")
        {
            var now = DateTime.Now;
            var days = range == "today" ? 1 : range == "30" ? 30 : 7;
            var from = now.Date.AddDays(-(days - 1));
            var to = now.Date.AddDays(1);
            var prevFrom = from.AddDays(-days);

            var raw = await _context.Bookings
                .AsNoTracking()
                .Where(b => b.BookingTime >= prevFrom && b.BookingTime < to)
                .Select(b => new
                {
                    b.BookingTime,
                    b.BookingStatus,
                    b.TotalPrice,
                    ScreeningType = b.Screening!.ScreeningType.TypeName,
                    b.Screening.MovieId,
                    MovieTitle = b.Screening.Movie!.Title,
                    Tickets = b.Tickets.Select(t => new
                    {
                        t.FinalPrice,
                        TicketType = t.TicketType != null ? t.TicketType.Name : "Jegy",
                        SeatType = t.Seat != null ? t.Seat.SeatType.TypeName : "Szék"
                    }).ToList()
                })
                .ToListAsync();

            var rows = raw.Select(b => new BookingRow
            {
                Time = (DateTime)b.BookingTime,
                Paid = b.BookingStatus == "Paid",
                Cancelled = b.BookingStatus == "Cancelled",
                Total = (decimal)b.TotalPrice,
                ScreeningType = b.ScreeningType,
                MovieId = b.MovieId,
                MovieTitle = b.MovieTitle ?? "",
                Tickets = b.Tickets.Select(t => new TicketRow
                {
                    Price = (decimal)t.FinalPrice,
                    TicketType = t.TicketType ?? "Jegy",
                    SeatType = t.SeatType ?? "Szék"
                }).ToList()
            }).ToList();

            var current = rows.Where(r => r.Time >= from && r.Time < to).ToList();
            var previous = rows.Where(r => r.Time >= prevFrom && r.Time < from).ToList();
            var paidNow = current.Where(r => r.Paid).ToList();

            var series = new List<object>();
            if (days == 1)
            {
                for (var h = 0; h < 24; h++)
                {
                    var bucket = paidNow.Where(r => r.Time.Hour == h).ToList();
                    series.Add(new
                    {
                        Label = $"{h:00}:00",
                        Revenue = bucket.Sum(r => r.Total),
                        Tickets = bucket.Sum(r => r.Tickets.Count),
                        Bookings = bucket.Count
                    });
                }
            }
            else
            {
                for (var i = 0; i < days; i++)
                {
                    var day = from.AddDays(i);
                    var bucket = paidNow.Where(r => r.Time.Date == day).ToList();
                    series.Add(new
                    {
                        Label = day.ToString("MM.dd."),
                        Revenue = bucket.Sum(r => r.Total),
                        Tickets = bucket.Sum(r => r.Tickets.Count),
                        Bookings = bucket.Count
                    });
                }
            }

            var allTickets = paidNow.SelectMany(r => r.Tickets.Select(t => new { t, r.ScreeningType })).ToList();

            var ticketTypes = allTickets
                .GroupBy(x => x.t.TicketType)
                .Select(g => new { Name = g.Key, Count = g.Count(), Revenue = g.Sum(x => x.t.Price) })
                .OrderByDescending(g => g.Count).ToList();

            var seatCategories = allTickets
                .GroupBy(x => x.t.SeatType)
                .Select(g => new { Name = g.Key, Count = g.Count(), Revenue = g.Sum(x => x.t.Price) })
                .OrderByDescending(g => g.Count).ToList();

            var screeningTypes = allTickets
                .GroupBy(x => x.ScreeningType ?? "Ismeretlen")
                .Select(g => new { Name = g.Key, Count = g.Count(), Revenue = g.Sum(x => x.t.Price) })
                .OrderByDescending(g => g.Count).ToList();

            var movieRows = paidNow
                .Where(r => r.MovieId != null)
                .GroupBy(r => r.MovieId!.Value)
                .ToDictionary(g => g.Key, g => new MovieRow
                {
                    Id = g.Key,
                    Title = g.First().MovieTitle,
                    Revenue = g.Sum(r => r.Total),
                    Tickets = g.Sum(r => r.Tickets.Count)
                });

            var screenedMovies = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.IsPublished && s.StartTime >= from && s.StartTime < to && s.MovieId != null)
                .Select(s => new { MovieId = s.MovieId!.Value, s.Movie!.Title })
                .Distinct()
                .ToListAsync();

            foreach (var m in screenedMovies)
            {
                if (!movieRows.ContainsKey(m.MovieId))
                    movieRows[m.MovieId] = new MovieRow { Id = m.MovieId, Title = m.Title };
            }

            var movies = movieRows.Values
                .OrderByDescending(m => m.Revenue)
                .ThenByDescending(m => m.Tickets)
                .ThenBy(m => m.Title)
                .ToList();

            var occNow = await OccupancyAsync(from, to);
            var occPrev = await OccupancyAsync(prevFrom, from);

            var today = now.Date;
            var tomorrow = today.AddDays(1);
            var soonEnd = now.AddMinutes(SoonWindowMinutes);
            var liveFrom = now.AddDays(-1);
            var liveTo = soonEnd > tomorrow ? soonEnd : tomorrow;

            var liveRaw = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.IsPublished && s.StartTime >= liveFrom && s.StartTime < liveTo)
                .OrderBy(s => s.StartTime)
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    s.RoomId,
                    MovieTitle = s.Movie!.Title,
                    Duration = s.Movie.DurationMinutes,
                    RoomName = s.Room!.RoomName,
                    Cleanup = s.Room.DefaultCleanupTime,
                    Capacity = _context.Seats.Count(t => t.RoomId == s.RoomId && t.IsAvailable != false),
                    Sold = _context.Bookings
                        .Where(b => b.ScreeningId == s.Id && b.BookingStatus == "Paid")
                        .Sum(b => b.Tickets.Count())
                })
                .ToListAsync();

            var live = liveRaw.Select(s => new ScreeningRow
            {
                Id = s.Id,
                StartTime = s.StartTime,
                EndTime = s.StartTime.AddMinutes(s.Duration),
                RoomId = s.RoomId,
                MovieTitle = s.MovieTitle ?? "",
                RoomName = s.RoomName ?? "",
                Cleanup = s.Cleanup,
                Capacity = s.Capacity,
                Sold = s.Sold
            }).ToList();

            var running = live
                .Where(s => s.StartTime <= now && s.EndTime > now)
                .Select(ToLive)
                .ToList();

            var soon = live
                .Where(s => s.StartTime > now && s.StartTime <= soonEnd)
                .Select(ToLive)
                .ToList();

            var todayScreenings = live
                .Where(s => s.StartTime >= today && s.StartTime < tomorrow)
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    s.EndTime,
                    s.MovieTitle,
                    s.RoomName,
                    s.Capacity,
                    s.Sold,
                    Status = s.EndTime <= now ? "Finished" : s.StartTime <= now ? "Running" : "Upcoming"
                })
                .ToList();

            var roomList = await _context.Rooms
                .AsNoTracking()
                .OrderBy(r => r.RoomName)
                .Select(r => new { r.Id, r.RoomName, IsActive = r.IsActive ?? false })
                .ToListAsync();

            var nextStarts = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.IsPublished && s.StartTime > now && s.RoomId != null)
                .GroupBy(s => s.RoomId!.Value)
                .Select(g => new { RoomId = g.Key, Next = g.Min(s => s.StartTime) })
                .ToDictionaryAsync(x => x.RoomId, x => x.Next);

            var rooms = roomList.Select(r =>
            {
                var inUse = live.Any(s => s.RoomId == r.Id && s.StartTime <= now && s.EndTime > now);
                var cleaning = !inUse && live.Any(s => s.RoomId == r.Id
                    && s.EndTime <= now
                    && s.EndTime.AddMinutes(s.Cleanup) > now);

                return new
                {
                    r.Id,
                    r.RoomName,
                    r.IsActive,
                    State = inUse ? "InUse" : cleaning ? "Cleaning" : "Free",
                    NextStart = nextStarts.TryGetValue(r.Id, out var next) ? next : (DateTime?)null
                };
            }).ToList();

            return Ok(new
            {
                Days = days,
                Current = new
                {
                    Summary = Summarize(current),
                    Occupancy = Percent(occNow.Sold, occNow.Capacity),
                    Sold = occNow.Sold,
                    Capacity = occNow.Capacity,
                    Screenings = occNow.Screenings
                },
                Previous = new
                {
                    Summary = Summarize(previous),
                    Occupancy = Percent(occPrev.Sold, occPrev.Capacity)
                },
                Series = series,
                Movies = movies,
                TicketTypes = ticketTypes,
                SeatCategories = seatCategories,
                ScreeningTypes = screeningTypes,
                Running = running,
                Soon = soon,
                Today = todayScreenings,
                Rooms = rooms
            });
        }
    }
}