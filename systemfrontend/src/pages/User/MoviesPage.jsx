import { useState, useEffect, useMemo } from 'react';
import movieService from '../../services/movieService';
import MovieGrid from '../../components/User/MovieGrid';

const AGE_OPTIONS = [
    { value: 'all', label: 'Bármely korhatár' },
    { value: '6', label: '6 éves korig' },
    { value: '12', label: '12 éves korig' },
    { value: '16', label: '16 éves korig' },
];

const selectClass = "bg-white/5 border-2 border-white/10 rounded-2xl py-3.5 px-5 text-xs font-bold uppercase outline-none focus:border-amber-400 transition-all text-slate-200 [&>option]:bg-slate-900 [&>option]:text-white";

function MoviesPage() {
    const [movies, setMovies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [genre, setGenre] = useState('all');
    const [maxAge, setMaxAge] = useState('all');

    useEffect(() => {
        const fetchMovies = async () => {
            try {
                const data = await movieService.getAllMovies();
                setMovies(data.filter(m => m.isActive && m.showStatus !== 'Draft'));
            } catch (err) {
                console.error("Hiba a filmek betöltésekor:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchMovies();
    }, []);

    const genres = useMemo(
        () => [...new Set(movies.flatMap(m => m.genreNames || []))].sort(),
        [movies]
    );

    const filtered = movies.filter(m => {
        const term = search.trim().toLowerCase();
        const matchesSearch = !term
            || m.title.toLowerCase().includes(term)
            || (m.originalTitle || '').toLowerCase().includes(term);
        const matchesGenre = genre === 'all' || (m.genreNames || []).includes(genre);
        const matchesAge = maxAge === 'all' || (m.ageRating >= 0 && m.ageRating <= Number(maxAge));
        return matchesSearch && matchesGenre && matchesAge;
    });

    return (
        <div className="bg-slate-950 text-white min-h-screen">
            <div className="max-w-7xl mx-auto px-8 py-14 space-y-10">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Filmek</h1>
                    </div>
                </header>

                <div className="flex flex-col md:flex-row md:items-center gap-4">
                    <input
                        type="text"
                        placeholder="KERESÉS CÍM ALAPJÁN..."
                        className="w-full md:w-80 bg-white/5 border-2 border-white/10 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-amber-400 transition-all uppercase placeholder:text-slate-500 text-white"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />

                    <select className={selectClass} value={genre} onChange={(e) => setGenre(e.target.value)}>
                        <option value="all">Minden műfaj</option>
                        {genres.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>

                    <select className={selectClass} value={maxAge} onChange={(e) => setMaxAge(e.target.value)}>
                        {AGE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                </div>

                <MovieGrid
                    movies={filtered}
                    loading={loading}
                    emptyText="Nincs a szűrésnek megfelelő film."
                />
            </div>
        </div>
    );
}

export default MoviesPage;