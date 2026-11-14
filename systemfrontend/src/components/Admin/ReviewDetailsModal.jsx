import { useState } from 'react';
import ratingAdminService from '../../services/ratingAdminService';

const SectionTitle = ({ children }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
    </div>
);

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const getErrorMessage = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

const actionClass = "px-5 py-2.5 bg-white border-2 border-slate-100 text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed";

function ReviewDetailsModal({ rating, isOpen, onClose, onChanged, onOpenUser }) {
    const [busy, setBusy] = useState(false);

    if (!isOpen || !rating) return null;

    const runAction = async (action, confirmText) => {
        if (!window.confirm(confirmText)) return;
        setBusy(true);
        try {
            const result = await action(rating.id);
            await onChanged(rating.id, result);
        } catch (err) {
            alert(getErrorMessage(err, 'A művelet nem sikerült!'));
        } finally {
            setBusy(false);
        }
    };

    const userLabel = rating.userName || (rating.userId != null ? `Törölt felhasználó #${rating.userId}` : 'Ismeretlen felhasználó');

    return (
        <div className="fixed inset-0 z-[140] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={onClose}></div>
            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <div className="relative bg-white w-full max-w-3xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200">

                    <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                            {rating.posterUrl
                                ? <img src={rating.posterUrl} alt="" className="w-12 rounded-xl object-cover shrink-0" />
                                : <div className="w-12 aspect-[2/3] rounded-xl bg-slate-200 shrink-0"></div>}
                            <div className="min-w-0">
                                <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase truncate">{rating.movieTitle}</h2>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ID: {rating.id}</span>
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${rating.isHidden ? 'text-red-600' : 'text-emerald-600'}`}>
                                        {rating.isHidden ? 'Rejtett' : 'Látható'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={onClose}
                            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl"
                        >
                            ✕
                        </button>
                    </div>

                    <div className="p-8 space-y-10">
                        <section className="space-y-4">
                            <SectionTitle>Adatok</SectionTitle>
                            <div className="rounded-[2rem] border border-slate-100 bg-slate-50/60 grid grid-cols-2 md:grid-cols-4 divide-x divide-slate-200 py-5 gap-y-4">
                                <div className="px-6">
                                    {rating.userId != null ? (
                                        <button type="button" onClick={() => onOpenUser(rating.userId)}
                                            className="text-sm font-black text-blue-600 hover:underline leading-tight break-words text-left">
                                            {userLabel}
                                        </button>
                                    ) : (
                                        <p className="text-sm font-black text-slate-900 leading-tight">{userLabel}</p>
                                    )}
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Felhasználó</p>
                                </div>
                                {[
                                    ['Pontszám', `${rating.score}/10`],
                                    ['Megjelenés', formatDateTime(rating.createdAt)],
                                    ['Módosítva', formatDateTime(rating.updatedAt)],
                                ].map(([label, value]) => (
                                    <div key={label} className="px-6">
                                        <p className="text-sm font-black text-slate-900 leading-tight break-words">{value}</p>
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">{label}</p>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="space-y-4">
                            <SectionTitle>Vélemény</SectionTitle>
                            {rating.reviewText ? (
                                <p className="p-6 rounded-[2rem] border border-slate-100 bg-slate-50/60 text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
                                    {rating.reviewText}
                                </p>
                            ) : (
                                <p className="text-[10px] font-bold text-slate-300 uppercase italic tracking-widest">Szöveg nélküli értékelés</p>
                            )}
                        </section>

                        <section className="space-y-4">
                            <SectionTitle>Moderálás</SectionTitle>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Utoljára kezelve: <span className="text-slate-700 font-black">{formatDateTime(rating.moderatedAt)}</span>
                            </p>

                            {!rating.isHidden && !rating.reviewText && (
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Szöveg nélküli értékelésen nincs mit moderálni.</p>
                            )}

                            <div className="flex flex-wrap gap-3">
                                {!rating.isHidden && rating.reviewText && (
                                    <button type="button" disabled={busy}
                                        onClick={() => runAction(ratingAdminService.hide, 'Biztosan elrejted ezt a véleményt? A felhasználó ezután nem tudja módosítani az értékelését.')}
                                        className={`${actionClass} hover:border-red-500 hover:text-red-500`}>
                                        Elrejtés
                                    </button>
                                )}
                                {rating.isHidden && (
                                    <>
                                        <button type="button" disabled={busy}
                                            onClick={() => runAction(ratingAdminService.unhide, 'Visszaállítod a véleményt? A szöveg újra mindenki számára látható lesz.')}
                                            className={`${actionClass} hover:border-blue-600 hover:text-blue-600`}>
                                            Visszaállítás
                                        </button>
                                        <button type="button" disabled={busy}
                                            onClick={() => runAction(ratingAdminService.clearText, 'Biztosan törlöd a vélemény szövegét? Ez nem vonható vissza. A pontszám megmarad, és a felhasználó újra szerkesztheti az értékelését.')}
                                            className={`${actionClass} hover:border-red-500 hover:text-red-500`}>
                                            Szöveg törlése és feloldás
                                        </button>
                                    </>
                                )}
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ReviewDetailsModal;