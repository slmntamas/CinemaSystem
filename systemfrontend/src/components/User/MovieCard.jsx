import { useMemo } from 'react';
import { Link } from 'react-router-dom';

const MovieCard = ({ movie, soon = false }) => {
    const isNew = useMemo(() => {
        const fourteenDaysAgo = new Date();
        fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
        return new Date(movie.releaseDate) > fourteenDaysAgo;
    }, [movie.releaseDate]);

    return (
        <Link
            to={`/film/${movie.id}`}
            className="group block bg-white rounded-[2rem] overflow-hidden border border-slate-100 shadow-sm hover:shadow-2xl hover:-translate-y-1 transition-all duration-500"
        >
            <div className="relative aspect-[2/3] overflow-hidden bg-slate-100">
                {movie.posterUrl ? (
                    <img
                        src={movie.posterUrl}
                        alt={movie.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300 font-bold text-xs uppercase tracking-widest">Nincs kép</div>
                )}

                <div className="absolute top-4 left-4 flex flex-col gap-2">
                    {isNew && !soon && (
                        <span className="bg-amber-400 text-slate-950 text-[8px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-lg">
                            Premier
                        </span>
                    )}
                    <span className="bg-white/90 backdrop-blur-md text-slate-900 text-[8px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-lg">
                        ⭐ {Number(movie.voteAverage || 0).toFixed(1)}
                    </span>
                </div>
            </div>

            <div className="p-5 space-y-2">
                <div className="flex justify-between items-start gap-2">
                    <h3 className="font-black text-slate-900 uppercase text-sm tracking-tighter leading-tight group-hover:text-blue-600 transition-colors">
                        {movie.title}
                    </h3>
                    <span className="text-[10px] font-bold text-red-600 border-2 border-red-600 w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0">
                        {movie.ageRating >= 0 ? movie.ageRating : '?'}
                    </span>
                </div>

                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">
                    {movie.genreNames?.join(' • ') || 'Műfaj ismeretlen'}
                </p>

                {soon ? (
                    <p className="pt-2 text-[9px] font-black uppercase tracking-widest text-amber-600">Hamarosan érkezik</p>
                ) : (
                    <>
                        <div className="pt-2 flex items-center gap-2 text-slate-400">
                            <span className="text-[10px] font-black uppercase">{movie.durationMinutes} perc</span>
                            <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                            <span className="text-[10px] font-black uppercase">{movie.releaseDate?.split('-')[0]}</span>
                        </div>

                        <p className={`text-[9px] font-black uppercase tracking-widest ${movie.upcomingScreeningCount > 0 ? 'text-emerald-600' : 'text-slate-300'}`}>
                            {movie.upcomingScreeningCount > 0 ? `${movie.upcomingScreeningCount} vetítés` : 'Nincs kiírt vetítés'}
                        </p>
                    </>
                )}
            </div>
        </Link>
    );
};

export default MovieCard;