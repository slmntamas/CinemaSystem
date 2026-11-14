import PosterCard from './PosterCard';

function MovieGrid({ movies, loading, emptyText, day = null }) {
    if (loading) {
        return (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} className="aspect-[2/3] bg-slate-800 rounded-[1.75rem] animate-pulse"></div>
                ))}
            </div>
        );
    }

    if (movies.length === 0) {
        return (
            <div className="py-24 text-center rounded-[2rem] border border-dashed border-white/15 bg-white/5">
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">{emptyText}</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-10 animate-in fade-in duration-500">
            {movies.map(movie => <PosterCard key={movie.id} movie={movie} showStatus day={day} />)}
        </div>
    );
}

export default MovieGrid;