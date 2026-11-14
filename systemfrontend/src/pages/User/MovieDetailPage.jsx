import { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import movieService from '../../services/movieService';
import screeningService from '../../services/screeningService';
import MovieReviews from '../../components/User/MovieReviews';

const formatTime = (value) =>
    new Date(value).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

const dayParts = (dayKey) => {
    const d = new Date(`${dayKey}T00:00:00`);
    return {
        weekday: d.toLocaleDateString('hu-HU', { weekday: 'short' }),
        day: d.getDate(),
        month: d.toLocaleDateString('hu-HU', { month: 'short' }),
        full: d.toLocaleDateString('hu-HU', { weekday: 'long', month: 'long', day: 'numeric' }),
    };
};

function MovieDetailPage() {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const [movie, setMovie] = useState(null);
    const [screenings, setScreenings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [selectedDay, setSelectedDay] = useState(() => searchParams.get('nap'));
    const [today] = useState(() => new Date());

    useEffect(() => {
        let isMounted = true;

        const load = async () => {
            try {
                const [movieData, screeningData] = await Promise.all([
                    movieService.getMovieById(id),
                    screeningService.getByMovie(id)
                ]);
                if (!isMounted) return;
                setMovie(movieData);
                setScreenings(screeningData);
            } catch {
                if (isMounted) setNotFound(true);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        load();
        return () => { isMounted = false; };
    }, [id]);

    if (loading) {
        return (
            <div className="bg-slate-950 py-40 text-center font-bold text-slate-500 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                Adatok betöltése...
            </div>
        );
    }

    if (notFound || !movie || !movie.isActive || movie.showStatus === 'Draft') {
        return (
            <div className="bg-slate-950 py-40 text-center space-y-4">
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">A film nem található.</p>
                <Link to="/filmek" className="text-[10px] font-black uppercase tracking-widest text-amber-400 hover:underline">← Vissza a filmekhez</Link>
            </div>
        );
    }

    const peopleOf = (title) => (movie.credits || [])
        .filter(c => c.occupation?.title === title)
        .map(c => c.personal?.fullName)
        .filter(Boolean);
    const directors = peopleOf('Rendező');
    const actors = peopleOf('Színész');

    const days = screenings.reduce((acc, s) => {
        const key = s.startTime.split('T')[0];
        (acc[key] = acc[key] || []).push(s);
        return acc;
    }, {});
    const dayKeys = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        return d.toLocaleDateString('sv-SE');
    });
    const hasAny = dayKeys.some(k => days[k]);
    const activeDay = dayKeys.includes(selectedDay) && days[selectedDay]
        ? selectedDay
        : (dayKeys.find(k => days[k]) ?? dayKeys[0]);
    const soon = movie.showStatus === 'ComingSoon';
    const releaseDateText = movie.releaseDate
        ? new Date(`${movie.releaseDate.split('T')[0]}T00:00:00`).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' })
        : null;
    const ageClass = movie.ageRating === 18
        ? 'border-red-500 text-red-500'
        : 'border-amber-400 text-amber-400';
    const titleSize = movie.title.length > 28 ? 'text-2xl' : movie.title.length > 18 ? 'text-3xl' : 'text-4xl md:text-5xl';

    return (
        <div className="bg-slate-950 text-white min-h-screen">

            {/* HERO */}
            <section className="relative w-full min-h-[420px] flex items-end overflow-hidden">
                <div className="absolute inset-0 bg-cover bg-center"
                    style={{ backgroundImage: `url(${movie.backdropUrl || movie.posterUrl})` }}></div>

                <div className="relative w-fit max-w-full bg-slate-950 p-6 space-y-3">

                    <div className="flex flex-wrap items-center gap-3">
                        {soon && <span className="text-violet-400 text-[10px] font-black uppercase tracking-widest">Hamarosan</span>}
                        <span className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-[10px] font-black ${ageClass}`}>
                            {movie.ageRating >= 0 ? movie.ageRating : '?'}
                        </span>
                        <span className="text-xs font-black text-amber-400">{Number(movie.voteAverage || 0).toFixed(1)}</span>
                        <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">
                            {movie.durationMinutes} perc
                        </span>
                    </div>

                    <div>
                        <h1 className={`${titleSize} whitespace-nowrap font-black tracking-tighter text-white uppercase`}>{movie.title}</h1>
                        {movie.originalTitle && movie.originalTitle !== movie.title && (
                            <p className="text-sm font-bold text-slate-400 mt-1">{movie.originalTitle}</p>
                        )}
                    </div>

                    {movie.genres?.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {movie.genres.map(g => (
                                <span key={g.id} className="px-3 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200 text-[10px] font-black uppercase tracking-wider">{g.type}</span>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            <div className="max-w-6xl mx-auto px-8 py-14 grid grid-cols-1 lg:grid-cols-5 gap-12">

                {/* LEÍRÁS ÉS STÁB */}
                <div className="lg:col-span-2 space-y-8">
                    <div className="w-full max-w-[16rem]">
                        {movie.posterUrl ? (
                            <img src={movie.posterUrl} alt={movie.title}
                                className="w-full rounded-[2rem] shadow-2xl shadow-black/60 ring-2 ring-amber-400/40" />
                        ) : (
                            <div className="aspect-[2/3] bg-slate-800 rounded-[2rem] flex items-center justify-center text-slate-500 font-bold">Nincs kép</div>
                        )}

                        {releaseDateText && (
                            <div className="mt-5 space-y-1">
                                <h2 className="text-xs font-black uppercase tracking-[0.2em] text-amber-400">Megjelenés</h2>
                                <p className="text-sm font-medium text-slate-300">{releaseDateText}</p>
                            </div>
                        )}
                        {movie.studio?.name && (
                            <div className="mt-5 space-y-1">
                                <h2 className="text-xs font-black uppercase tracking-[0.2em] text-amber-400">Stúdió</h2>
                                <p className="text-sm font-medium text-slate-300">{movie.studio.name}</p>
                            </div>
                        )}
                    </div>
                    <div className="space-y-3">
                        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-amber-400">Történet</h2>
                        <p className="text-sm font-medium leading-relaxed text-slate-300">
                            {movie.movieDescription || <span className="text-slate-500 italic">Nincs leírás.</span>}
                        </p>
                    </div>

                    {directors.length > 0 && (
                        <div className="space-y-2">
                            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-amber-400">Rendező</h2>
                            <p className="text-sm font-medium leading-relaxed text-slate-300">{directors.join(', ')}</p>
                        </div>
                    )}

                    {actors.length > 0 && (
                        <div className="space-y-2">
                            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-amber-400">Szereplők</h2>
                            <p className="text-sm font-medium leading-relaxed text-slate-300">{actors.join(', ')}</p>
                        </div>
                    )}
                </div>

                {/* VETÍTÉSEK */}
                <div className="lg:col-span-3 space-y-6">
                    <h2 className="text-2xl font-black tracking-tighter text-white uppercase">Vetítések</h2>

                    {!hasAny ? (
                        <div className="py-16 text-center rounded-[2rem] border border-dashed border-white/15 bg-white/5">
                            <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">
                                {soon ? 'Hamarosan érkezik a moziba.' : 'Jelenleg nincs kiírt vetítés erre a filmre.'}
                            </p>
                        </div>
                    ) : (
                        <div className="rounded-[2rem] bg-white/5 border border-white/10 overflow-hidden">

                            {/* NAP FÜLEK */}
                            <div className="flex gap-2 overflow-x-auto p-4 border-b border-white/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                {dayKeys.map(key => {
                                    const p = dayParts(key);
                                    const active = key === activeDay;
                                    return (
                                        <button key={key} type="button" disabled={!days[key]} onClick={() => setSelectedDay(key)}
                                            className={`shrink-0 w-20 py-3 rounded-2xl text-center border-2 transition-all ${!days[key]
                                                ? 'bg-transparent border-white/5 text-slate-600 cursor-default'
                                                : active
                                                    ? 'bg-amber-400 border-amber-400 text-slate-950 active:scale-95'
                                                    : 'bg-transparent border-white/10 text-slate-300 hover:border-amber-400/60 active:scale-95'}`}>
                                            <span className="block text-[9px] font-black uppercase tracking-widest opacity-80">{p.weekday}</span>
                                            <span className="block text-xl font-black leading-tight">{p.day}</span>
                                            <span className="block text-[9px] font-black uppercase tracking-widest opacity-80">{p.month}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* IDŐPONTOK */}
                            <div className="p-6 space-y-4">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{dayParts(activeDay).full}</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {days[activeDay].map(s => (
                                        <Link key={s.id} to={`/foglalas/${s.id}`}
                                            className="group flex items-center justify-between gap-4 rounded-2xl bg-slate-900 border-2 border-white/10 hover:border-amber-400 px-5 py-4 transition-all active:scale-95">
                                            <div className="min-w-0">
                                                <span className="block text-2xl font-black text-white group-hover:text-amber-400 transition-colors leading-none">{formatTime(s.startTime)}</span>
                                                <span className="block text-[9px] font-black text-slate-300 uppercase tracking-widest mt-2">{s.roomName}</span>
                                                {s.format && (
                                                    <span className="inline-block self-start mt-1.5 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[8px] font-black uppercase tracking-widest">{s.format}</span>
                                                )}
                                                <span className="block text-[9px] font-bold text-slate-500 uppercase mt-0.5 truncate">
                                                    {s.audioLanguage}{s.subtitleLanguage ? ` • Felirat: ${s.subtitleLanguage}` : ''}
                                                </span>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <span className="block text-sm font-black text-amber-400">{Math.round(s.price).toLocaleString('hu-HU')} Ft</span>
                                                <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">-tól</span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
            <div className="max-w-6xl mx-auto px-8 pb-14">
                <MovieReviews movieId={movie.id} />
            </div>
        </div>
    );
}

export default MovieDetailPage;