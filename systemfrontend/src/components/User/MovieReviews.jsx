import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import ratingService from '../../services/ratingService';
import RatingForm from '../Common/RatingForm';
import RatingCard from '../Common/RatingCard';

const PAGE_SIZE = 10;

const getErrorMessage = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

function MovieReviews({ movieId }) {
    const { user } = useAuth();
    const isCustomer = Boolean(user?.token) && user.role === 'Customer';

    const [items, setItems] = useState([]);
    const [total, setTotal] = useState(0);
    const [average, setAverage] = useState(null);
    const [page, setPage] = useState(1);
    const [loadingMore, setLoadingMore] = useState(false);

    const [mine, setMine] = useState(null);
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);

    const fetchPage = useCallback(async (pageToLoad) => {
        const data = await ratingService.getAll({ movieId, page: pageToLoad, pageSize: PAGE_SIZE });
        setTotal(data.total);
        setAverage(data.average);
        setPage(pageToLoad);
        setItems(prev => {
            if (pageToLoad === 1) return data.items;
            const seen = new Set(prev.map(r => r.id));
            return [...prev, ...data.items.filter(r => !seen.has(r.id))];
        });
    }, [movieId]);

    const fetchMine = useCallback(async () => {
        setMine(await ratingService.getMineForMovie(movieId));
    }, [movieId]);

    useEffect(() => {
        fetchPage(1).catch(err => console.error("Hiba a vélemények betöltésekor:", err));
        if (isCustomer) fetchMine().catch(err => console.error("Hiba a saját értékelés betöltésekor:", err));
    }, [fetchPage, fetchMine, isCustomer]);

    const reload = () => Promise.all([fetchPage(1), fetchMine()]);

    const handleSave = async (score, text) => {
        setBusy(true);
        setMessage(null);
        try {
            await ratingService.save(movieId, score, text);
            setEditing(false);
            await reload();
            setMessage({ type: 'ok', text: 'Az értékelés elmentve.' });
        } catch (err) {
            setMessage({ type: 'error', text: getErrorMessage(err, 'A mentés nem sikerült!') });
        } finally {
            setBusy(false);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm('Biztosan törlöd az értékelésedet?')) return;
        setBusy(true);
        setMessage(null);
        try {
            await ratingService.remove(movieId);
            setEditing(false);
            await reload();
            setMessage({ type: 'ok', text: 'Az értékelés törölve.' });
        } catch (err) {
            setMessage({ type: 'error', text: getErrorMessage(err, 'A törlés nem sikerült!') });
        } finally {
            setBusy(false);
        }
    };

    const handleLoadMore = async () => {
        setLoadingMore(true);
        try {
            await fetchPage(page + 1);
        } catch (err) {
            console.error("Hiba a további vélemények betöltésekor:", err);
        } finally {
            setLoadingMore(false);
        }
    };

    const own = mine?.rating;
    const showForm = isCustomer && mine && (editing || (!own && mine.canRate));

    return (
        <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="font-black text-xs uppercase tracking-[0.2em] text-amber-400">Látogatóink véleménye</h2>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    {average != null ? `${average.toFixed(1)} / 10` : 'Még nincs értékelés'} • {total} értékelés
                </p>
            </div>

            {isCustomer && mine && (
                <div className="rounded-[2rem] bg-white/5 border border-white/10 p-6 space-y-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        {own ? 'A te értékelésed' : mine.canRate ? 'Értékeld a filmet' : 'A filmet a megtekintése után értékelheted.'}
                    </p>

                    {showForm ? (
                        <RatingForm
                            key={own ? `edit-${own.updatedAt ?? own.createdAt}` : 'new'}
                            initialScore={own?.score ?? 0}
                            initialText={own?.reviewText ?? ''}
                            busy={busy}
                            onSave={handleSave}
                            onDelete={own ? handleDelete : undefined}
                            onCancel={own ? () => setEditing(false) : undefined}
                        />
                    ) : own && (
                        <>
                            <RatingCard rating={{ ...own, userName: user.userName }} />
                            <div className="flex justify-end">
                                <button type="button" onClick={() => { setMessage(null); setEditing(true); }}
                                    className="px-5 py-2.5 bg-transparent border-2 border-white/10 hover:border-amber-400 text-slate-400 hover:text-amber-400 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
                                    Szerkesztés
                                </button>
                            </div>
                        </>
                    )}

                    {message && (
                        <p className={`text-[10px] font-black uppercase tracking-widest ${message.type === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
                            {message.text}
                        </p>
                    )}
                </div>
            )}

            {items.length === 0 ? (
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest italic">Ehhez a filmhez még nem érkezett vélemény.</p>
            ) : (
                <div className="space-y-4">
                    {items.map(r => <RatingCard key={r.id} rating={r} />)}
                </div>
            )}

            {items.length < total && (
                <div className="flex justify-center">
                    <button type="button" disabled={loadingMore} onClick={handleLoadMore}
                        className="px-6 py-3 bg-transparent border-2 border-white/10 hover:border-amber-400 text-slate-300 hover:text-amber-400 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40">
                        {loadingMore ? 'Betöltés...' : 'Továbbiak betöltése'}
                    </button>
                </div>
            )}
        </section>
    );
}

export default MovieReviews;