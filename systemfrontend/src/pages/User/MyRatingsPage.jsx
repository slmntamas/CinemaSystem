import { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import ratingService from '../../services/ratingService';
import RatingForm from '../../components/Common/RatingForm';

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' }) : '';

const getErrorMessage = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

const outlineClass = "px-5 py-2.5 bg-transparent border-2 border-white/10 hover:border-amber-400 text-slate-400 hover:text-amber-400 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95";

const Section = ({ title, children }) => (
    <section className="space-y-4">
        <div className="flex items-center gap-4">
            <h2 className="font-black text-xs uppercase tracking-[0.2em] text-amber-400">{title}</h2>
            <div className="h-px flex-1 bg-white/10"></div>
        </div>
        {children}
    </section>
);

const Poster = ({ url }) => (
    <div className="w-20 shrink-0">
        {url
            ? <img src={url} alt="" className="w-full rounded-xl object-cover" />
            : <div className="w-full aspect-[2/3] rounded-xl bg-slate-800"></div>}
    </div>
);

function MyRatingsPage() {
    const location = useLocation();
    const requestedId = location.state?.movieId ?? null;

    const [data, setData] = useState({ pending: [], rated: [] });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [editingId, setEditingId] = useState(requestedId);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);

    const load = useCallback(async () => {
        try {
            setData(await ratingService.getMine());
            setLoadError(false);
        } catch (err) {
            console.error("Hiba az értékelések betöltésekor:", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const startEdit = (movieId) => {
        setMessage(null);
        setEditingId(movieId);
    };

    const handleSave = async (movieId, score, text) => {
        setBusy(true);
        setMessage(null);
        try {
            await ratingService.save(movieId, score, text);
            setEditingId(null);
            await load();
            setMessage({ type: 'ok', text: 'Az értékelés elmentve.' });
        } catch (err) {
            setMessage({ type: 'error', text: getErrorMessage(err, 'A mentés nem sikerült!') });
        } finally {
            setBusy(false);
        }
    };

    const handleDelete = async (rating) => {
        if (!window.confirm(`Biztosan törlöd a(z) ${rating.movieTitle} értékelésedet?`)) return;
        setBusy(true);
        setMessage(null);
        try {
            await ratingService.remove(rating.movieId);
            setEditingId(null);
            await load();
            setMessage({ type: 'ok', text: 'Az értékelés törölve.' });
        } catch (err) {
            setMessage({ type: 'error', text: getErrorMessage(err, 'A törlés nem sikerült!') });
        } finally {
            setBusy(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-slate-950 min-h-screen py-40 text-center font-bold text-slate-500 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                Adatok betöltése...
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="bg-slate-950 min-h-screen py-40 text-center">
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">Az értékeléseid jelenleg nem tölthetők be.</p>
            </div>
        );
    }

    const requestedMissing = requestedId != null
        && !data.pending.some(p => p.movieId === requestedId)
        && !data.rated.some(r => r.movieId === requestedId);

    return (
        <div className="bg-slate-950 text-white min-h-screen">
            <div className="max-w-3xl mx-auto px-8 py-14 space-y-10">
                <header>
                    <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Értékeléseim</h1>
                </header>

                {requestedMissing && (
                    <p className="p-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 text-[10px] font-black text-amber-400 uppercase tracking-widest text-center">
                        Ezt a filmet a vetítés vége után tudod értékelni.
                    </p>
                )}

                {message && (
                    <p className={`p-4 rounded-2xl border text-[10px] font-black uppercase tracking-widest text-center ${message.type === 'ok'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-red-500/10 text-red-400 border-red-500/30'}`}>
                        {message.text}
                    </p>
                )}

                <Section title={`Értékelésre vár (${data.pending.length})`}>
                    {data.pending.length === 0 ? (
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest italic">Nincs értékelésre váró film.</p>
                    ) : data.pending.map(p => (
                        <div key={p.movieId} className="flex gap-5 rounded-[2rem] bg-white/5 border border-white/10 p-6">
                            <Poster url={p.posterUrl} />
                            <div className="flex-1 min-w-0 space-y-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-base font-black text-white uppercase tracking-tighter">{p.movieTitle}</p>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Megnézted: {formatDate(p.lastWatched)}</p>
                                    </div>
                                    {editingId !== p.movieId && (
                                        <button type="button" onClick={() => startEdit(p.movieId)} className={outlineClass}>Értékelem</button>
                                    )}
                                </div>
                                {editingId === p.movieId && (
                                    <RatingForm
                                        key={`new-${p.movieId}`}
                                        busy={busy}
                                        onSave={(score, text) => handleSave(p.movieId, score, text)}
                                        onCancel={() => setEditingId(null)}
                                    />
                                )}
                            </div>
                        </div>
                    ))}
                </Section>

                <Section title={`Értékeléseim (${data.rated.length})`}>
                    {data.rated.length === 0 ? (
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest italic">Még nem értékeltél filmet.</p>
                    ) : data.rated.map(r => (
                        <div key={r.id} className="flex gap-5 rounded-[2rem] bg-white/5 border border-white/10 p-6">
                            <Poster url={r.posterUrl} />
                            <div className="flex-1 min-w-0 space-y-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-base font-black text-white uppercase tracking-tighter">{r.movieTitle}</p>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                            {formatDate(r.createdAt)}{r.updatedAt ? ` • szerkesztve: ${formatDate(r.updatedAt)}` : ''}
                                        </p>
                                    </div>
                                    {editingId !== r.movieId && (
                                        <span className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-sm font-black">{r.score}/10</span>
                                    )}
                                </div>

                                {editingId === r.movieId ? (
                                    <RatingForm
                                        key={`edit-${r.id}-${r.updatedAt ?? r.createdAt}`}
                                        initialScore={r.score}
                                        initialText={r.reviewText ?? ''}
                                        busy={busy}
                                        onSave={(score, text) => handleSave(r.movieId, score, text)}
                                        onDelete={() => handleDelete(r)}
                                        onCancel={() => setEditingId(null)}
                                    />
                                ) : (
                                    <>
                                        {r.reviewText && (
                                            <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line break-words">{r.reviewText}</p>
                                        )}
                                        <div className="flex justify-end">
                                            <button type="button" onClick={() => startEdit(r.movieId)} className={outlineClass}>Szerkesztés</button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </Section>
            </div>
        </div>
    );
}

export default MyRatingsPage;