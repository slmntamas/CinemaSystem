import { useState, useEffect, useMemo } from 'react';
import movieService from '../../services/movieService';
import MovieGrid from '../../components/User/MovieGrid';

const AGE_OPTIONS = [
    { value: 'all', label: 'Bármely korhatár' },
    { value: '6', label: '6 éves korig' },
    { value: '12', label: '12 éves korig' },
    { value: '16', label: '16 éves korig' },
];

const selectClass = "bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold uppercase outline-none focus:border-blue-600 transition-all shadow-sm text-slate-700";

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
        <div className="max-w-7xl mx-auto px-8 py-12 space-y-10">
            <header>
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Filmek</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
            </header>

            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1 group">
                    <input
                        type="text"
                        placeholder="KERESÉS CÍM ALAPJÁN..."
                        className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-blue-600 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    <div className="absolute right-4 top-3.5 text-sm opacity-20 group-focus-within:opacity-100 transition-all">🔍</div>
                </div>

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
    );
}

export default MoviesPage;