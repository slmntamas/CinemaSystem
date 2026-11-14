import { Link } from 'react-router-dom';

function PosterCard({ movie, showStatus = false, showReason = false, day = null }) {
    const age = movie.ageRating >= 0 ? movie.ageRating : '?';
    const ageClass = movie.ageRating === 18
        ? 'border-red-500 text-red-500'
        : 'border-amber-400 text-amber-400';

    return (
        <Link to={day ? `/film/${movie.id}?nap=${day}` : `/film/${movie.id}`} className="group block">
            <div className="aspect-[2/3] rounded-2xl overflow-hidden bg-slate-800 border border-white/10 group-hover:border-amber-400/50 transition-colors">
                {movie.posterUrl && (
                    <img src={movie.posterUrl} alt={movie.title} className="w-full h-full object-cover" />
                )}
            </div>
            <div className="mt-3 flex items-start justify-between gap-2">
                <h3 className="text-sm font-black text-white uppercase tracking-tighter leading-tight">{movie.title}</h3>
                <span className={`w-7 h-7 shrink-0 rounded-full border-2 flex items-center justify-center text-[10px] font-black ${ageClass}`}>{age}</span>
            </div>
            {showStatus && (
                <p className={`mt-1.5 text-[9px] font-black uppercase tracking-widest ${movie.showStatus === 'ComingSoon' ? 'text-violet-400' : 'text-amber-400'}`}>
                    {movie.showStatus === 'ComingSoon' ? 'Hamarosan' : 'Műsoron'}
                </p>
            )}
            {showReason && movie.reason && (
                <p className="mt-1 text-[10px] font-bold text-slate-400 leading-tight">{movie.reason}</p>
            )}
        </Link>
    );
}

export default PosterCard;