import HiddenNotice from './HiddenNotice';

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' }) : '';

function RatingCard({ rating, showMovie = false, own = false }) {
    return (
        <article className="flex gap-5 rounded-[2rem] bg-white/5 border border-white/10 p-6">
            {showMovie && (
                <div className="w-16 shrink-0">
                    {rating.posterUrl
                        ? <img src={rating.posterUrl} alt="" className="w-full rounded-xl object-cover" />
                        : <div className="w-full aspect-[2/3] rounded-xl bg-slate-800"></div>}
                </div>
            )}

            <div className="flex-1 min-w-0 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        {showMovie && (
                            <p className="text-base font-black text-white uppercase tracking-tighter truncate">{rating.movieTitle}</p>
                        )}
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            {rating.userName || 'Törölt felhasználó'} • {formatDate(rating.createdAt)}{rating.updatedAt ? ' • szerkesztve' : ''}
                        </p>
                    </div>
                    <span className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-sm font-black">{rating.score}/10</span>
                </div>

                {rating.isHidden && !own ? (
                    <p className="text-sm text-slate-500 italic">Az adminisztrátor eltávolította ezt a véleményt.</p>
                ) : rating.reviewText && (
                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line break-words">{rating.reviewText}</p>
                )}

                {rating.isHidden && own && <HiddenNotice />}
            </div>
        </article>
    );
}

export default RatingCard;