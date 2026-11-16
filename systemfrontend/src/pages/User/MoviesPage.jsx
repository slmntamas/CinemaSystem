import { useState, useEffect, useMemo } from 'react';
import movieService from '../../services/movieService';
import screeningService from '../../services/screeningService';
import MovieGrid from '../../components/User/MovieGrid';

const AGE_OPTIONS = [
    { value: 'all', label: 'Bármely korhatár' },
    { value: '0', label: 'Korhatár nélkül' },
    { value: '6', label: '6 éves korig' },
    { value: '12', label: '12 éves korig' },
    { value: '16', label: '16 éves korig' },
    { value: '18', label: '18 éves korig' },
    { value: 'X', label: 'Csak X' },
];

const DAY_PARTS = [
    { value: 'all', label: 'Bármikor', hint: null, match: () => true },
    { value: 'morning', label: 'Délelőtt', hint: '12:00-ig', match: (h) => h < 12 },
    { value: 'afternoon', label: 'Délután', hint: '12:00–17:00', match: (h) => h >= 12 && h < 17 },
    { value: 'evening', label: 'Este', hint: '17:00-tól', match: (h) => h >= 17 },
];

const DAY_COUNT = 7;

const selectClass = "bg-white/5 border-2 border-white/10 rounded-2xl py-3.5 px-5 text-xs font-bold uppercase outline-none focus:border-amber-400 transition-all text-slate-200 [&>option]:bg-slate-900 [&>option]:text-white";
const labelClass = "text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]";

const chipClass = (active) =>
    `px-4 py-2 rounded-full border-2 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 ${active
        ? 'bg-amber-400 border-amber-400 text-slate-950'
        : 'bg-transparent border-white/10 text-slate-300 hover:border-amber-400/60'}`;

const dayKeyOf = (value) => new Date(value).toLocaleDateString('sv-SE');

const dayLabel = (key, index) => {
    if (index === 0) return 'Ma';
    if (index === 1) return 'Holnap';
    const d = new Date(`${key}T00:00:00`);
    return `${d.toLocaleDateString('hu-HU', { weekday: 'short' })} ${d.getDate()}.`;
};

function MoviesPage() {
    const [movies, setMovies] = useState([]);
    const [screenings, setScreenings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [today] = useState(() => new Date());

    const [search, setSearch] = useState('');
    const [selectedGenres, setSelectedGenres] = useState(() => new Set());
    const [maxAge, setMaxAge] = useState('all');
    const [day, setDay] = useState('all');
    const [dayPart, setDayPart] = useState('all');
    const [language, setLanguage] = useState('all');
    const [room, setRoom] = useState('all');
    const [screeningType, setScreeningType] = useState('all');

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [movieData, screeningData] = await Promise.all([
                    movieService.getAllMovies(),
                    screeningService.getUpcoming().catch(err => {
                        console.error("Hiba a vetítések betöltésekor:", err);
                        return [];
                    })
                ]);
                setMovies(movieData.filter(m => m.isActive
                    && (m.showStatus === 'ComingSoon' || (m.showStatus === 'NowShowing' && m.upcomingScreeningCount > 0))));
                setScreenings(screeningData);
            } catch (err) {
                console.error("Hiba a filmek betöltésekor:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const genres = useMemo(
        () => [...new Set(movies.flatMap(m => m.genreNames || []))].sort(),
        [movies]
    );

    const languages = useMemo(
        () => [...new Set(screenings.map(s => s.audioLanguage).filter(Boolean))].sort(),
        [screenings]
    );

    const rooms = useMemo(
        () => [...new Set(screenings.map(s => s.roomName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu')),
        [screenings]
    );

    const screeningTypes = useMemo(
        () => [...new Set(screenings.map(s => s.screeningType).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu')),
        [screenings]
    );

    const dayKeys = useMemo(() => Array.from({ length: DAY_COUNT }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        return d.toLocaleDateString('sv-SE');
    }), [today]);

    const screeningsByMovie = useMemo(() => {
        const map = new Map();
        for (const s of screenings) {
            const list = map.get(s.movieId) ?? [];
            list.push({ ...s, dayKey: dayKeyOf(s.startTime), hour: new Date(s.startTime).getHours() });
            map.set(s.movieId, list);
        }
        return map;
    }, [screenings]);

    const daysWithScreening = useMemo(
        () => new Set(screenings.map(s => dayKeyOf(s.startTime))),
        [screenings]
    );

    const toggleGenre = (g) => {
        setSelectedGenres(prev => {
            const next = new Set(prev);
            if (next.has(g)) next.delete(g); else next.add(g);
            return next;
        });
    };

    const screeningFilterActive = day !== 'all' || dayPart !== 'all' || language !== 'all' || room !== 'all' || screeningType !== 'all';
    const anyFilterActive = screeningFilterActive || search.trim() !== '' || selectedGenres.size > 0 || maxAge !== 'all';

    const clearFilters = () => {
        setSearch('');
        setSelectedGenres(new Set());
        setMaxAge('all');
        setDay('all');
        setDayPart('all');
        setLanguage('all');
        setRoom('all');
        setScreeningType('all');
    };

    const partMatch = DAY_PARTS.find(p => p.value === dayPart).match;

    const matchesScreening = (s) =>
        (day === 'all' || s.dayKey === day)
        && partMatch(s.hour)
        && (language === 'all' || s.audioLanguage === language)
        && (room === 'all' || s.roomName === room)
        && (screeningType === 'all' || s.screeningType === screeningType);

    const filtered = movies.filter(m => {
        const term = search.trim().toLowerCase();
        const matchesSearch = !term
            || m.title.toLowerCase().includes(term)
            || (m.originalTitle || '').toLowerCase().includes(term);
        const matchesGenre = selectedGenres.size === 0 || (m.genreNames || []).some(g => selectedGenres.has(g));
        const matchesAge = maxAge === 'all'
            || (maxAge === 'X'
                ? m.isAdultOnly
                : !m.isAdultOnly && m.ageRating >= 0 && m.ageRating <= Number(maxAge));
        const matchesTime = !screeningFilterActive || (screeningsByMovie.get(m.id) ?? []).some(matchesScreening);
        return matchesSearch && matchesGenre && matchesAge && matchesTime;
    });

    return (
        <div className="bg-slate-950 text-white min-h-screen">
            <div className="max-w-7xl mx-auto px-8 py-14 space-y-10">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Filmek</h1>
                    </div>
                </header>

                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-4">
                        <input
                            type="text"
                            placeholder="KERESÉS CÍM ALAPJÁN..."
                            className="w-full md:w-80 bg-white/5 border-2 border-white/10 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-amber-400 transition-all uppercase placeholder:text-slate-500 text-white"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />

                        <select className={selectClass} value={maxAge} onChange={(e) => setMaxAge(e.target.value)}>
                            {AGE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>

                        <select className={selectClass} value={language} onChange={(e) => setLanguage(e.target.value)}>
                            <option value="all">Bármely nyelv</option>
                            {languages.map(l => <option key={l} value={l}>{l}</option>)}
                        </select>

                        <select className={selectClass} value={room} onChange={(e) => setRoom(e.target.value)}>
                            <option value="all">Bármely terem</option>
                            {rooms.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>

                        <select className={selectClass} value={screeningType} onChange={(e) => setScreeningType(e.target.value)}>
                            <option value="all">Bármely típus</option>
                            {screeningTypes.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>

                        {anyFilterActive && (
                            <button type="button" onClick={clearFilters}
                                className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-amber-400 transition-colors">
                                Szűrők törlése
                            </button>
                        )}
                    </div>

                    <div className="space-y-3">
                        <p className={labelClass}>Műfaj</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => setSelectedGenres(new Set())} className={chipClass(selectedGenres.size === 0)}>
                                Mind
                            </button>
                            {genres.map(g => (
                                <button key={g} type="button" onClick={() => toggleGenre(g)} className={chipClass(selectedGenres.has(g))}>
                                    {g}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <p className={labelClass}>Időpont</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => setDay('all')} className={chipClass(day === 'all')}>
                                Bármelyik nap
                            </button>
                            {dayKeys.map((key, i) => (
                                <button key={key} type="button"
                                    disabled={!daysWithScreening.has(key)}
                                    onClick={() => setDay(key)}
                                    className={`${chipClass(day === key)} disabled:opacity-30 disabled:cursor-default disabled:hover:border-white/10`}>
                                    {dayLabel(key, i)}
                                </button>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {DAY_PARTS.map(p => (
                                <button key={p.value} type="button" onClick={() => setDayPart(p.value)} className={chipClass(dayPart === p.value)}>
                                    {p.label}
                                    {p.hint && <span className="ml-1.5 font-bold normal-case tracking-normal opacity-70">{p.hint}</span>}
                                </button>
                            ))}
                        </div>
                        {screeningFilterActive && (
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                Időpont, nyelv, terem vagy típus szerinti szűrésnél csak a műsoron lévő filmek jelennek meg.
                            </p>
                        )}
                    </div>
                </div>

                <MovieGrid
                    movies={filtered}
                    loading={loading}
                    emptyText="Nincs a szűrésnek megfelelő film."
                    day={day !== 'all' ? day : null}
                />
            </div>
        </div>
    );
}

export default MoviesPage;