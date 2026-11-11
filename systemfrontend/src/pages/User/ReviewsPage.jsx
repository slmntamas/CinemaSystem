import { useState, useEffect, useCallback } from 'react';
import ratingService from '../../services/ratingService';
import RatingCard from '../../components/Common/RatingCard';

const PAGE_SIZE = 20;

function ReviewsPage() {
    const [items, setItems] = useState([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [activeSearch, setActiveSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [loadError, setLoadError] = useState(false);

    const fetchPage = useCallback(async (term, pageToLoad) => {
        const data = await ratingService.getAll({ search: term, page: pageToLoad, pageSize: PAGE_SIZE });
        setTotal(data.total);
        setPage(pageToLoad);
        setItems(prev => {
            if (pageToLoad === 1) return data.items;
            const seen = new Set(prev.map(r => r.id));
            return [...prev, ...data.items.filter(r => !seen.has(r.id))];
        });
    }, []);

    useEffect(() => {
        fetchPage('', 1)
            .catch(err => {
                console.error("Hiba a vélemények betöltésekor:", err);
                setLoadError(true);
            })
            .finally(() => setLoading(false));
    }, [fetchPage]);

    const runSearch = async (term) => {
        setLoading(true);
        setLoadError(false);
        try {
            await fetchPage(term, 1);
            setActiveSearch(term);
        } catch (err) {
            console.error("Hiba a keresés során:", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        runSearch(search.trim());
    };

    const handleLoadMore = async () => {
        setLoadingMore(true);
        try {
            await fetchPage(activeSearch, page + 1);
        } catch (err) {
            console.error("Hiba a további vélemények betöltésekor:", err);
        } finally {
            setLoadingMore(false);
        }
    };

    return (
        <div className="bg-slate-950 text-white min-h-screen">
            <div className="max-w-3xl mx-auto px-8 py-14 space-y-8">
                <header className="space-y-2">
                    <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Vélemények</h1>
                    {!loading && !loadError && (
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            {activeSearch ? `${total} találat erre: „${activeSearch}”` : `${total} vélemény`}
                        </p>
                    )}
                </header>

                <form onSubmit={handleSubmit} className="flex gap-3">
                    <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                        placeholder="KERESÉS FILMCÍMRE VAGY FELHASZNÁLÓRA..."
                        className="flex-1 min-w-0 bg-white/5 border-2 border-white/10 rounded-2xl py-3 px-5 text-xs font-bold text-white outline-none focus:border-amber-400 transition-all uppercase placeholder:text-slate-500" />
                    <button type="submit"
                        className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
                        Keresés
                    </button>
                </form>

                {loading ? (
                    <p className="py-20 text-center font-bold text-slate-500 animate-pulse uppercase text-[10px] tracking-[0.3em]">Vélemények betöltése...</p>
                ) : loadError ? (
                    <p className="py-20 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">A vélemények jelenleg nem tölthetők be.</p>
                ) : items.length === 0 ? (
                    <p className="py-20 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">
                        {activeSearch ? 'Nincs a keresésnek megfelelő vélemény.' : 'Még nem érkezett vélemény.'}
                    </p>
                ) : (
                    <div className="space-y-4">
                        {items.map(r => <RatingCard key={r.id} rating={r} showMovie />)}
                    </div>
                )}

                {!loading && !loadError && items.length < total && (
                    <div className="flex justify-center">
                        <button type="button" disabled={loadingMore} onClick={handleLoadMore}
                            className="px-6 py-3 bg-transparent border-2 border-white/10 hover:border-amber-400 text-slate-300 hover:text-amber-400 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40">
                            {loadingMore ? 'Betöltés...' : 'Továbbiak betöltése'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default ReviewsPage;