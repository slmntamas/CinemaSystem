using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.Services;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class DashboardController : ControllerBase
    {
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
            public decimal Multiplier { get; set; }
            public List<TicketRow> Tickets { get; set; } = new();
        }

        private static object Summarize(List<BookingRow> list)
        {
            var paid = list.Where(b => b.Paid).ToList();
            var revenue = paid.Sum(b => b.Total);
            var tickets = paid.Sum(b => b.Tickets.Count);

            return new
            {
                Revenue = revenue,
                Tickets = tickets,
                Bookings = paid.Count,
                Cancelled = list.Count(b => b.Cancelled),
                AvgTicket = tickets > 0 ? Math.Round(revenue / tickets, 0) : 0m
            };
        }

        private async Task<(int Sold, int Capacity, int Screenings)> OccupancyAsync(DateTime from, DateTime to)
        {
            var screenings = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.StartTime >= from && s.StartTime < to)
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

        // GET: api/Dashboard?range=today|7|30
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
                    Multiplier = b.Screening!.PriceMultiplier,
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
                Multiplier = (decimal)b.Multiplier,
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

            var allTickets = paidNow.SelectMany(r => r.Tickets.Select(t => new { t, r.Multiplier })).ToList();

            var ticketTypes = allTickets
                .GroupBy(x => x.t.TicketType)
                .Select(g => new { Name = g.Key, Count = g.Count(), Revenue = g.Sum(x => x.t.Price) })
                .OrderByDescending(g => g.Count).ToList();

            var seatCategories = allTickets
                .GroupBy(x => x.t.SeatType)
                .Select(g => new { Name = g.Key, Count = g.Count(), Revenue = g.Sum(x => x.t.Price) })
                .OrderByDescending(g => g.Count).ToList();

            var seatTypes = await _context.SeatTypes.AsNoTracking().ToListAsync();
            string TypeName(decimal m) =>
                seatTypes.FirstOrDefault(t => t.Multiplier == m)?.TypeName ?? $"{m:0.##}x";

            var screeningTypes = allTickets
                .GroupBy(x => TypeName(x.Multiplier))
                .Select(g => new { Name = g.Key, Count = g.Count(), Revenue = g.Sum(x => x.t.Price) })
                .OrderByDescending(g => g.Count).ToList();

            var occNow = await OccupancyAsync(from, to);
            var occPrev = await OccupancyAsync(prevFrom, from);

            var runningRaw = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.StartTime <= now && s.StartTime > now.AddHours(-6))
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    MovieTitle = s.Movie.Title,
                    Duration = s.Movie.DurationMinutes,
                    RoomName = s.Room.RoomName,
                    Capacity = _context.Seats.Count(t => t.RoomId == s.RoomId && t.IsAvailable != false),
                    Sold = _context.Bookings
                        .Where(b => b.ScreeningId == s.Id && b.BookingStatus == "Paid")
                        .Sum(b => b.Tickets.Count())
                })
                .ToListAsync();

            var running = runningRaw
                .Where(s => s.StartTime.AddMinutes(s.Duration) > now)
                .OrderBy(s => s.StartTime)
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    s.MovieTitle,
                    s.RoomName,
                    s.Capacity,
                    s.Sold,
                    EndTime = s.StartTime.AddMinutes(s.Duration)
                })
                .ToList();

            var upcomingRaw = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.StartTime > now)
                .OrderBy(s => s.StartTime)
                .Take(8)
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    MovieTitle = s.Movie.Title,
                    MovieActive = s.Movie.IsActive,
                    ShowStatus = s.Movie.ShowStatus,
                    s.IsPublished,
                    RoomName = s.Room.RoomName,
                    Capacity = _context.Seats.Count(t => t.RoomId == s.RoomId && t.IsAvailable != false),
                    Sold = _context.Bookings
                        .Where(b => b.ScreeningId == s.Id && b.BookingStatus == "Paid")
                        .Sum(b => b.Tickets.Count())
                })
                .ToListAsync();

            var upcoming = upcomingRaw.Select(s => new
            {
                s.Id,
                s.StartTime,
                s.MovieTitle,
                s.RoomName,
                s.Capacity,
                s.Sold,
                Published = s.IsPublished
                    && s.MovieActive == true
                    && s.ShowStatus == MovieShowStatus.NowShowing
            });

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
                TicketTypes = ticketTypes,
                SeatCategories = seatCategories,
                ScreeningTypes = screeningTypes,
                Upcoming = upcoming,
                Running = running
            });
        }
    }
}