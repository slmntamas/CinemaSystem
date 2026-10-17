import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import movieService from '../../services/movieService';
import MovieGrid from '../../components/User/MovieGrid';

function Home() {
    const [movies, setMovies] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchMovies = async () => {
            try {
                const data = await movieService.getAllMovies();
                setMovies(data.filter(m => m.isActive && m.upcomingScreeningCount > 0));
            } catch (err) {
                console.error("Hiba a filmek betöltésekor:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchMovies();
    }, []);

    return (
        <div className="max-w-7xl mx-auto px-8 py-12 space-y-10">
            <header className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Műsoron</h1>
                    <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3">
                        {loading ? 'Betöltés...' : `${movies.length} film vetítésen`}
                    </p>
                </div>
                <Link to="/filmek" className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:underline">
                    Összes film →
                </Link>
            </header>

            <MovieGrid
                movies={movies}
                loading={loading}
                emptyText="Jelenleg nincs kiírt vetítés. Nézz vissza később!"
            />
        </div>
    );
}

export default Home;