import MovieCard from './MovieCard';

function MovieGrid({ movies, loading, emptyText }) {
    if (loading) {
        return (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} className="aspect-[2/3] bg-slate-200 rounded-[2rem] animate-pulse"></div>
                ))}
            </div>
        );
    }

    if (movies.length === 0) {
        return (
            <div className="py-24 text-center bg-white rounded-[2.5rem] border border-dashed border-slate-200">
                <span className="text-4xl opacity-20 block mb-4">🍿</span>
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">{emptyText}</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6 animate-in fade-in duration-500">
            {movies.map(movie => <MovieCard key={movie.id} movie={movie} soon={movie.showStatus === 'ComingSoon'} />)}
        </div>
    );
}

export default MovieGrid;