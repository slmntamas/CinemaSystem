import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import movieService from '../../services/movieService';
import MovieGrid from '../../components/User/MovieGrid';
import MovieCarousel from '../../components/User/MovieCarousel';

function Home() {
    const [movies, setMovies] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchMovies = async () => {
            try {
                setMovies(await movieService.getAllMovies());
            } catch (err) {
                console.error("Hiba a filmek betöltésekor:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchMovies();
    }, []);

    const nowShowing = movies.filter(m => m.isActive && m.showStatus === 'NowShowing' && m.upcomingScreeningCount > 0);
    const comingSoon = movies
        .filter(m => m.isActive && m.showStatus === 'ComingSoon')
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    return (
        <div className="max-w-7xl mx-auto px-8 py-12 space-y-16">
            <section className="space-y-10">
                <header className="flex justify-between items-end">
                    <div>
                        <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Műsoron</h1>
                        <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3">
                            {loading ? 'Betöltés...' : `${nowShowing.length} film vetítésen`}
                        </p>
                    </div>
                    <Link to="/filmek" className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:underline">
                        Összes film →
                    </Link>
                </header>

                {nowShowing.length === 0 && !loading ? (
                    <MovieGrid movies={[]} loading={false} emptyText="Jelenleg nincs kiírt vetítés. Nézz vissza később!" />
                ) : (
                    <MovieCarousel movies={nowShowing} loading={loading} />
                )}
            </section>

            {!loading && comingSoon.length > 0 && (
                <section className="space-y-10">
                    <header>
                        <h2 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Hamarosan</h2>
                        <div className="h-1 w-20 bg-amber-400 mt-2"></div>
                    </header>

                    <MovieCarousel movies={comingSoon} loading={false} />
                </section>
            )}
        </div>
    );
}

export default Home;