import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import movieService from '../../services/movieService';
import MovieCarousel from '../../components/User/MovieCarousel';
import recommendationService from '../../services/recommendationService';
import { useAuth } from '../../context/AuthContext';

const SectionHead = ({ title }) => (
    <h2 className="text-2xl font-black tracking-tighter text-white uppercase mb-6">{title}</h2>
);

function Hero({ movies }) {
    const [index, setIndex] = useState(0);

    if (movies.length === 0) return null;

    const m = movies[index];
    const go = (dir) => setIndex(i => (i + dir + movies.length) % movies.length);
    const soon = m.showStatus === 'ComingSoon';
    const titleSize = m.title.length > 28 ? 'text-2xl' : m.title.length > 18 ? 'text-3xl' : 'text-4xl md:text-5xl';

    return (
        <section className="relative w-full min-h-[460px] flex items-end overflow-hidden">
            <div className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${m.backdropUrl || m.posterUrl})` }}></div>

            <div className="relative w-fit max-w-full bg-slate-950 p-6 space-y-3">
                <div className="flex items-center gap-3">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${soon ? 'text-violet-400' : 'text-amber-400'}`}>
                        {soon ? 'Hamarosan' : 'Műsoron'}
                    </span>
                    <span className="text-xs font-black text-amber-400">{Number(m.voteAverage || 0).toFixed(1)}</span>
                </div>

                <h1 className={`${titleSize} whitespace-nowrap font-black tracking-tighter text-white uppercase`}>{m.title}</h1>

                <Link to={`/film/${m.id}`}
                    className="inline-block px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all">
                    {soon ? 'Részletek' : 'Jegyvásárlás'}
                </Link>
            </div>

            {movies.length > 1 && (
                <>
                    <button type="button" onClick={() => go(-1)} aria-label="Előző"
                        className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-950 border border-white/10 hover:border-amber-400 flex items-center justify-center transition-all">
                        <span className="inline-block w-0 h-0 border-y-[6px] border-y-transparent border-r-[9px] border-r-amber-400"></span>
                    </button>
                    <button type="button" onClick={() => go(1)} aria-label="Következő"
                        className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-950 border border-white/10 hover:border-amber-400 flex items-center justify-center transition-all">
                        <span className="inline-block w-0 h-0 border-l-[9px] border-l-amber-400 border-y-[6px] border-y-transparent"></span>
                    </button>

                    <div className="absolute bottom-6 inset-x-0 flex justify-center gap-2">
                        {movies.map((x, i) => (
                            <button key={x.id} type="button" onClick={() => setIndex(i)} aria-label={x.title}
                                className={`w-2.5 h-2.5 rounded-full transition-colors ${i === index ? 'bg-amber-400' : 'bg-white/30 hover:bg-white/60'}`}></button>
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}

function Home() {
    const [movies, setMovies] = useState([]);
    const [hero, setHero] = useState([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const isCustomer = user?.role === 'Customer';
    const [recommended, setRecommended] = useState([]);

    useEffect(() => {
        let alive = true;

        const load = async () => {
            try {
                const list = await movieService.getAllMovies();
                if (!alive) return;
                setMovies(list);

                const top = list
                    .filter(m => m.isActive
                        && ((m.showStatus === 'NowShowing' && m.upcomingScreeningCount > 0) || m.showStatus === 'ComingSoon'))
                    .sort((a, b) => b.voteAverage - a.voteAverage)
                    .slice(0, 10);

                const full = await Promise.all(top.map(m => movieService.getMovieById(m.id).catch(() => m)));
                if (alive) setHero(full);
            } catch (err) {
                console.error("Hiba a filmek betöltésekor:", err);
            } finally {
                if (alive) setLoading(false);
            }
        };

        load();
        return () => { alive = false; };
    }, []);

    useEffect(() => {
        if (!isCustomer) return;

        let alive = true;
        recommendationService.getRecommendations(5).then(list => {
            if (alive) setRecommended(list);
        });
        return () => { alive = false; };
    }, [isCustomer]);

    const myPicks = isCustomer ? recommended : [];

    const nowShowing = useMemo(() => movies
        .filter(m => m.isActive && m.showStatus === 'NowShowing' && m.upcomingScreeningCount > 0)
        .sort((a, b) => b.voteAverage - a.voteAverage), [movies]);

    const comingSoon = useMemo(() => movies
        .filter(m => m.isActive && m.showStatus === 'ComingSoon')
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)), [movies]);

    return (
        <div className="bg-slate-950 text-white">
            <Hero movies={hero} />

            <div className="max-w-7xl mx-auto px-8 py-16 space-y-20">
                {myPicks.length > 0 && (
                    <section>
                        <SectionHead title="Neked ajánlott" />
                        <MovieCarousel movies={myPicks} loading={false} showStatus showReason />
                    </section>
                )}

                <section>
                    <SectionHead title="Műsoron" accent="bg-amber-400" sub="Most látható a moziban" />
                    {!loading && nowShowing.length === 0 ? (
                        <p className="py-16 text-center text-[11px] font-bold text-slate-500 uppercase tracking-widest italic">
                            Jelenleg nincs kiírt vetítés. Nézz vissza később!
                        </p>
                    ) : (
                        <MovieCarousel movies={nowShowing} loading={loading} />
                    )}
                </section>

                {comingSoon.length > 0 && (
                    <section>
                        <SectionHead title="Hamarosan" accent="bg-violet-500" sub="Ezekre érdemes figyelni" />
                        <MovieCarousel movies={comingSoon} loading={false} />
                    </section>
                )}
            </div>
        </div>
    );
}

export default Home;