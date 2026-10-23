import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import movieService from '../../services/movieService';
import screeningService from '../../services/screeningService';

const formatTime = (value) =>
    new Date(value).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

const formatDay = (dayKey) =>
    new Date(`${dayKey}T00:00:00`).toLocaleDateString('hu-HU', { weekday: 'long', month: 'long', day: 'numeric' });

function MovieDetailPage() {
    const { id } = useParams();
    const [movie, setMovie] = useState(null);
    const [screenings, setScreenings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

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
            <div className="py-40 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                Adatok betöltése...
            </div>
        );
    }

    if (notFound || !movie || !movie.isActive || movie.showStatus === 'Draft') {
        return (
            <div className="py-40 text-center space-y-4">
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">A film nem található.</p>
                <Link to="/filmek" className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:underline">← Vissza a filmekhez</Link>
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

    return (
        <div className="max-w-6xl mx-auto px-8 py-12 space-y-12">
            <Link to="/filmek" className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-blue-600 transition-colors">
                ← Vissza a filmekhez
            </Link>

            <div className="flex flex-col md:flex-row gap-12">
                {/* POSZTER */}
                <div className="w-full md:w-72 flex-shrink-0">
                    {movie.posterUrl ? (
                        <img src={movie.posterUrl} alt={movie.title} className="w-full rounded-[2.5rem] shadow-2xl border-4 border-white" />
                    ) : (
                        <div className="aspect-[2/3] bg-slate-100 rounded-[2.5rem] flex items-center justify-center text-slate-300 font-bold">Nincs kép</div>
                    )}
                </div>

                {/* ADATOK */}
                <div className="flex-1 space-y-8">
                    <div>
                        <h1 className="text-4xl font-black tracking-tighter text-slate-900 uppercase leading-tight">{movie.title}</h1>
                        {movie.originalTitle && movie.originalTitle !== movie.title && (
                            <p className="text-lg font-bold text-slate-400 mt-1">{movie.originalTitle}</p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[10px] font-bold text-red-600 border-2 border-red-600 w-8 h-8 flex items-center justify-center rounded-full">{movie.ageRating >= 0 ? movie.ageRating : '?'}</span>
                        <span className="px-3 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-slate-700 uppercase">{movie.durationMinutes} perc</span>
                        <span className="px-3 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-slate-700 uppercase">{movie.releaseDate?.split('-')[0]}</span>
                        <span className="px-3 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-amber-500 uppercase">⭐ {Number(movie.voteAverage || 0).toFixed(1)}</span>
                    </div>

                    {movie.genres?.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {movie.genres.map(g => (
                                <span key={g.id} className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-black uppercase tracking-tighter border border-slate-200">{g.type}</span>
                            ))}
                        </div>
                    )}

                    <p className="text-sm font-medium leading-relaxed text-slate-600">
                        {movie.movieDescription || <span className="text-slate-300 italic">Nincs leírás.</span>}
                    </p>

                    {(directors.length > 0 || actors.length > 0) && (
                        <div className="space-y-3">
                            {directors.length > 0 && (
                                <p className="text-xs">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-3">Rendező</span>
                                    <span className="font-black text-slate-700 uppercase">{directors.join(', ')}</span>
                                </p>
                            )}
                            {actors.length > 0 && (
                                <p className="text-xs">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-3">Szereplők</span>
                                    <span className="font-black text-slate-700 uppercase">{actors.join(', ')}</span>
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* VETÍTÉSEK */}
            <section className="space-y-6">
                <div className="flex items-center gap-4">
                    <h2 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">Vetítések</h2>
                    <div className="h-px flex-1 bg-slate-100"></div>
                </div>

                {Object.keys(days).length === 0 ? (
                    <div className="py-16 text-center bg-white rounded-[2.5rem] border border-dashed border-slate-200">
                        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">
                            {movie.showStatus === 'ComingSoon' ? 'Hamarosan érkezik.' : 'Jelenleg nincs kiírt vetítés erre a filmre.'}
                        </p>
                    </div>
                ) : (
                    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm divide-y divide-slate-50 overflow-hidden">
                        {Object.entries(days).map(([dayKey, list]) => (
                            <div key={dayKey} className="p-6 flex flex-col md:flex-row md:items-start gap-6">
                                <p className="md:w-48 shrink-0 text-xs font-black text-slate-900 uppercase tracking-tighter pt-3">{formatDay(dayKey)}</p>
                                <div className="flex flex-wrap gap-3">
                                    {list.map(s => (
                                        <Link
                                            key={s.id}
                                            to={`/foglalas/${s.id}`}
                                            className="group flex flex-col gap-1 bg-slate-50 border-2 border-slate-100 hover:border-blue-600 hover:bg-white rounded-2xl px-5 py-4 min-w-[160px] transition-all active:scale-95"
                                        >
                                            <span className="text-xl font-black text-slate-900 group-hover:text-blue-600 transition-colors">{formatTime(s.startTime)}</span>
                                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{s.roomName}</span>
                                            <span className="text-[9px] font-bold text-slate-400 uppercase">
                                                Hang: {s.audioLanguage}{s.subtitleLanguage ? ` • Felirat: ${s.subtitleLanguage}` : ''}
                                            </span>
                                            <span className="text-[10px] font-black text-emerald-600">{Math.round(s.price).toLocaleString('hu-HU')} Ft-tól</span>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default MovieDetailPage;