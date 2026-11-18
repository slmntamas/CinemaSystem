import React, { useState } from 'react';
import movieService from '../../services/movieService';
import SyncPreviewModal from './SyncPreviewModal';
import AgeBadge from '../Common/AgeBadge';

const SectionTitle = ({ children }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
    </div>
);

const InfoCard = ({ label, children }) => (
    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
        <span className="text-[9px] font-black text-slate-400 uppercase block mb-1">{label}</span>
        {children}
    </div>
);

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const formatReleaseDate = (value) => {
    if (!value) return 'N/A';
    const parts = String(value).split('-');
    if (parts.length < 3) return parts[0];
    return new Date(`${value}T00:00:00`).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
};

const GROUP_ORDER = ['Rendező', 'Színész', 'Producer'];

const MAX_TITLE_LENGTH = 255;

const AGE_OPTIONS = [
    ['0', 'KN'],
    ['6', '6'],
    ['12', '12'],
    ['16', '16'],
    ['18', '18'],
    ['X', 'X'],
];

const toAgeValue = (movie) => {
    if (movie.isAdultOnly) return 'X';
    return movie.ageRating >= 0 ? String(movie.ageRating) : '';
};

const labelClass = "text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block";
const inputClass = "w-full bg-white border-2 border-slate-100 rounded-2xl p-3 text-sm font-bold text-slate-900 outline-none focus:border-blue-600 transition-all";

function MovieDetailsModal({ movie, isOpen, onClose, onUpdate, onReload }) {
    const [localIsActive, setLocalIsActive] = useState(movie?.isActive ?? false);
    const [localShowStatus, setLocalShowStatus] = useState(movie?.showStatus ?? 'Draft');
    const [submitting, setSubmitting] = useState(false);
    const [showSync, setShowSync] = useState(false);
    const [syncResult, setSyncResult] = useState(null);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState(null);
    const [saving, setSaving] = useState(false);
    const [editError, setEditError] = useState(null);

    if (!isOpen || !movie) return null;

    const hasChanges = localIsActive !== movie.isActive || localShowStatus !== movie.showStatus;
    const scheduledCount = movie.scheduledScreeningCount
        ?? ((movie.upcomingScreeningCount ?? 0) + (movie.unpublishedScreeningCount ?? 0));
    const canEdit = scheduledCount === 0;

    const startEdit = () => {
        setForm({
            title: movie.title || '',
            durationMinutes: movie.durationMinutes > 0 ? String(movie.durationMinutes) : '',
            age: toAgeValue(movie),
            movieDescription: movie.movieDescription || '',
        });
        setEditError(null);
        setEditing(true);
    };

    const handleSaveEdit = async () => {
        const title = form.title.trim();
        const movieDescription = form.movieDescription.trim();
        const durationMinutes = Number(form.durationMinutes);

        if (!title) return setEditError('A cím megadása kötelező.');
        if (title.length > MAX_TITLE_LENGTH) return setEditError(`A cím legfeljebb ${MAX_TITLE_LENGTH} karakter lehet.`);
        if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) return setEditError('A film hosszának pozitív egész számnak kell lennie.');
        if (!form.age) return setEditError('Válassz korhatárt.');
        if (!movieDescription) return setEditError('A leírás megadása kötelező.');

        setSaving(true);
        setEditError(null);
        try {
            await movieService.updateMovie(movie.id, {
                title,
                movieDescription,
                durationMinutes,
                ageRating: form.age === 'X' ? 18 : Number(form.age),
                isAdultOnly: form.age === 'X',
            });
            setEditing(false);
            await onReload(movie.id);
        } catch (error) {
            setEditError(typeof error.response?.data === 'string' ? error.response.data : 'Hiba történt a mentéskor!');
        } finally {
            setSaving(false);
        }
    };

    const activate = () => {
        setLocalIsActive(true);
        setLocalShowStatus(movie.isActive ? movie.showStatus : 'Draft');
    };

    const deactivate = () => {
        setLocalIsActive(false);
        setLocalShowStatus('Draft');
    };

    const handleSaveStatus = async () => {
        setSubmitting(true);
        try {
            await movieService.setMovieStatus(movie.id, localIsActive, localShowStatus);
            onUpdate();
            onClose();
        } catch (error) {
            console.error("Hiba az állapot mentésekor:", error);
            alert(typeof error.response?.data === 'string' ? error.response.data : "Hiba történt a mentéskor!");
        } finally {
            setSubmitting(false);
        }
    };

    const handleApplied = async (result) => {
        setShowSync(false);
        setSyncResult(result);
        await onReload(movie.id);
    };

    const creditGroups = (movie.credits || []).reduce((acc, credit) => {
        const title = credit.occupation?.title || 'Egyéb';
        (acc[title] = acc[title] || []).push(credit);
        return acc;
    }, {});

    const sortedCreditGroups = Object.entries(creditGroups).sort(([a], [b]) => {
        const ia = GROUP_ORDER.indexOf(a), ib = GROUP_ORDER.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    return (
        <div className="fixed inset-0 z-[120] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={onClose}></div>
            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <div className="relative bg-white w-full max-w-4xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200">

                {/* FEJLÉC */}
                <div className="bg-slate-50/50 border-b border-slate-100">

                    <div className="px-8 pt-6 pb-4 flex justify-between items-start gap-4">
                        <div className="min-w-0">
                            <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Adatlap</h2>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">DB-ID: {movie.id}</p>
                                <a href={`https://www.themoviedb.org/movie/${movie.tmdbId}`} target="_blank" rel="noreferrer"
                                    className="text-[10px] font-bold text-blue-500 uppercase tracking-widest hover:underline">
                                    TMDB-ID: {movie.tmdbId}
                                </a>
                                {movie.imdbId && (
                                    <a href={`https://www.imdb.com/title/${movie.imdbId}`} target="_blank" rel="noreferrer"
                                        className="text-[10px] font-bold text-amber-500 uppercase tracking-widest hover:underline">
                                        IMDb: {movie.imdbId}
                                    </a>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <button
                                disabled={submitting || !hasChanges}
                                onClick={handleSaveStatus}
                                className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {submitting ? "Mentés..." : "Mentés"}
                            </button>

                            <button
                                onClick={onClose}
                                className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    <div className="px-8 pb-5 flex flex-wrap items-center justify-between gap-4">

                        {/* Állapot + Mentés */}
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="bg-slate-200/70 p-1 rounded-2xl flex items-center shadow-inner">
                                <button
                                    type="button"
                                    onClick={activate}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${localIsActive
                                        ? 'bg-white text-emerald-600 shadow-md'
                                        : 'text-slate-500 hover:text-slate-900'}`}
                                >
                                    Aktív
                                </button>
                                <button
                                    type="button"
                                    onClick={deactivate}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${!localIsActive
                                        ? 'bg-white text-red-600 shadow-md'
                                        : 'text-slate-500 hover:text-slate-900'}`}
                                >
                                    Inaktív
                                </button>
                            </div>

                            <div className={`bg-slate-200/70 p-1 rounded-2xl flex items-center shadow-inner ${!localIsActive ? 'opacity-40 pointer-events-none' : ''}`}>
                                {[
                                    ['Draft', 'Előkészítés', 'text-blue-600'],
                                    ['ComingSoon', 'Hamarosan', 'text-amber-600'],
                                    ['NowShowing', 'Műsoron', 'text-emerald-600']
                                ].map(([value, label, color]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setLocalShowStatus(value)}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${localShowStatus === value
                                            ? `bg-white ${color} shadow-md`
                                            : 'text-slate-500 hover:text-slate-900'}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                        </div>

                        {/* Adatkezelés */}
                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={startEdit}
                                disabled={!canEdit || editing}
                                className="px-5 py-3 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-500 hover:text-blue-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-slate-100 disabled:hover:text-slate-500"
                            >
                                Szerkesztés
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowSync(true)}
                                className="px-5 py-3 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-500 hover:text-blue-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95"
                            >
                                TMDB szinkronizálás
                            </button>
                        </div>
                    </div>

                    {!canEdit && (
                        <p className="px-8 pb-4 text-[10px] font-bold text-slate-400">
                            A filmnek {scheduledCount} jövőbeli vetítése van (publikált vagy terv), ezért az adatai nem szerkeszthetők. Előbb vond vissza és töröld a vetítéseket.
                        </p>
                    )}
                </div>

                {syncResult && (
                    <div className="px-8 py-4 bg-slate-50 border-b border-slate-100 space-y-1">
                        {syncResult.error ? (
                            <p className="text-[10px] font-black text-red-500 uppercase tracking-wider">{syncResult.error}</p>
                        ) : (
                            <>
                                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">
                                    {syncResult.filled.length > 0 ? `Frissítve: ${syncResult.filled.join(', ')}` : 'Nem történt módosítás.'}
                                </p>
                                {syncResult.unavailable.length > 0 && (
                                    <p className="text-[10px] font-black text-amber-600 uppercase tracking-wider">
                                        A TMDB-n nincs adat: {syncResult.unavailable.join(', ')}
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                )}

                {editing && form && (
                    <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 space-y-5">
                        <SectionTitle>Adatok szerkesztése</SectionTitle>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="md:col-span-2">
                                <label className={labelClass}>Cím</label>
                                <input type="text" maxLength={MAX_TITLE_LENGTH} className={inputClass}
                                    value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                            </div>
                            <div>
                                <label className={labelClass}>Hossz (perc)</label>
                                <input type="number" min="1" step="1" className={inputClass}
                                    value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
                            </div>
                            <div>
                                <label className={labelClass}>Korhatár</label>
                                <select className={inputClass}
                                    value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })}>
                                    <option value="">Válassz...</option>
                                    {AGE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                            </div>
                            <div className="md:col-span-4">
                                <label className={labelClass}>Leírás</label>
                                <textarea rows={6} className={`${inputClass} resize-y font-medium`}
                                    value={form.movieDescription} onChange={(e) => setForm({ ...form, movieDescription: e.target.value })} />
                            </div>
                        </div>

                        {editError && (
                            <p className="text-[10px] font-black text-red-500 uppercase tracking-wider">{editError}</p>
                        )}

                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setEditing(false)}
                                disabled={saving}
                                className="px-6 py-2.5 bg-white border-2 border-slate-200 text-slate-500 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:border-slate-400 transition-all active:scale-95 disabled:opacity-50"
                            >
                                Mégse
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveEdit}
                                disabled={saving}
                                className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95 disabled:opacity-50"
                            >
                                {saving ? 'Mentés...' : 'Adatok mentése'}
                            </button>
                        </div>
                    </div>
                )}

                {/* HÁTTÉRKÉP BANNER */}
                {movie.backdropUrl && (
                    <div className="h-48 overflow-hidden bg-slate-900">
                        <img src={movie.backdropUrl} alt="" className="w-full h-full object-cover" />
                    </div>
                )}

                {/* TARTALOM */}
                <div className="p-10 space-y-12">
                    <div className="flex flex-col lg:flex-row gap-12">

                        {/* BAL OLDAL */}
                        <div className="w-full lg:w-72 space-y-8 flex-shrink-0">
                            <div className="relative group">
                                <img src={movie.posterUrl} className="w-full rounded-[2.5rem] shadow-2xl border-4 border-white transition-transform group-hover:scale-[1.02]" alt="" />
                                {!movie.posterUrl && <div className="absolute inset-0 bg-slate-100 rounded-[2.5rem] flex items-center justify-center text-slate-300 font-bold">Nincs kép</div>}
                            </div>

                            {/* RENDSZERADATOK */}
                            <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100 space-y-5">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] block mb-1 ml-1">Importálva</label>
                                    <p className="text-xs font-black text-slate-700 ml-1">{formatDateTime(movie.createdAt)}</p>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] block mb-1 ml-1">Utoljára módosítva</label>
                                    <p className="text-xs font-black text-slate-700 ml-1">{formatDateTime(movie.updatedAt)}</p>
                                </div>
                            </div>
                        </div>

                        {/* JOBB OLDAL */}
                        <div className="flex-1 space-y-10">

                            {/* CÍMEK */}
                            <section className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Magyar megjelenítendő cím</label>
                                    <h3 className="text-4xl font-black tracking-tighter uppercase text-slate-900 leading-tight">{movie.title}</h3>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Eredeti (TMDB) cím</label>
                                    <p className="text-lg font-bold text-slate-400">{movie.originalTitle || '—'}</p>
                                    </div>
                                    <p className="text-xs">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-3">Stúdió</span>
                                        <span className="font-black text-slate-700 uppercase">{movie.studio?.name || 'N/A'}</span>
                                    </p>
                                    <p className="text-xs">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-3">Megjelenés</span>
                                        <span className="font-black text-slate-700 uppercase">{formatReleaseDate(movie.releaseDate)}</span>
                                    </p>
                            </section>

                            {/* SZINOPSZIS */}
                            <section className="space-y-4">
                                <SectionTitle>Szinopszis / Leírás</SectionTitle>
                                <p className="w-full text-sm font-medium leading-relaxed p-6 rounded-[2rem] bg-slate-50 text-slate-600">
                                    {movie.movieDescription || <span className="text-slate-300 italic">Nincs magyar leírás feltöltve...</span>}
                                </p>
                            </section>

                            {/* STÁB (munkakör szerint csoportosítva) */}
                            <section className="space-y-4">
                                <SectionTitle>Szereplők és stáb</SectionTitle>
                                {sortedCreditGroups.length > 0 ? (
                                    <div className="grid md:grid-cols-2 gap-8">
                                        {sortedCreditGroups.map(([occupation, credits]) => (
                                            <div key={occupation} className="space-y-3">
                                                <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                                    {occupation} – {credits.length}
                                                </p>
                                                <div className="flex flex-wrap gap-x-4 gap-y-2">
                                                    {credits.map(credit => (
                                                        <span key={`${credit.personalId}-${credit.occupationId}`} className="text-[11px] font-black text-slate-700 uppercase leading-none">
                                                            {credit.personal?.fullName || "Ismeretlen"}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-[10px] font-bold text-slate-300 uppercase italic">Nincs betöltve szereplőgárda</p>
                                )}
                            </section>

                                {/* TECHNIKAI ADATOK */}
                                <section className="rounded-[2rem] border border-slate-100 bg-slate-50/60 overflow-hidden">

                                    {/* Statisztika */}
                                    <div className="px-6 pt-5 pb-2">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Statisztika (TMDB)</p>
                                    </div>
                                    <div className="grid grid-cols-3 divide-x divide-slate-200 pb-5">
                                        {[
                                            ['Értékelés', Number(movie.voteAverage || 0).toFixed(1)],
                                            ['Szavazatok', (movie.voteCount ?? 0).toLocaleString('hu-HU')],
                                            ['Népszerűség', Number(movie.popularity || 0).toFixed(1)],
                                        ].map(([label, value]) => (
                                            <div key={label} className="px-6">
                                                <p className="text-2xl font-black tracking-tighter text-slate-900">{value}</p>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">{label}</p>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Alapadatok */}
                                    <div className="px-6 pt-5 pb-2 border-t border-slate-200">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Alapadatok</p>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-3 divide-x divide-slate-200 pb-5 gap-y-4">
                                        <div className="px-6">
                                            <p className="text-lg font-black text-slate-900">{movie.durationMinutes || 0} <span className="text-[10px] text-slate-400">PERC</span></p>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Hossz</p>
                                        </div>
                                        <div className="px-6">
                                            <p className="text-lg font-black text-slate-900 uppercase">{movie.originalLanguage?.isoCode || '?'}</p>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Nyelv</p>
                                        </div>
                                        <div className="px-6">
                                            <AgeBadge rating={movie.ageRating} isAdultOnly={movie.isAdultOnly} />
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">Korhatár</p>
                                        </div>
                                    </div>
                                </section>

                            

                            {/* MŰFAJOK */}
                            <section className="space-y-4">
                                <SectionTitle>Műfajok</SectionTitle>
                                <div className="flex flex-wrap gap-2">
                                    {movie.genres?.length > 0 ? (
                                        movie.genres.map(g => (
                                            <span key={g.id} className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-black uppercase tracking-tighter border border-slate-200">
                                                {g.type}
                                            </span>
                                        ))
                                    ) : (
                                        <p className="text-[10px] font-bold text-slate-300 uppercase italic">Nincs megadva műfaj</p>
                                    )}
                                </div>
                            </section>

                            
                        </div>
                    </div>
                </div>
            </div>
            {showSync && (
                <SyncPreviewModal
                    movieId={movie.id}
                    movieTitle={movie.title}
                    onClose={() => setShowSync(false)}
                    onApplied={handleApplied}
                />
            )}
            </div>
        </div>
    );
}

export default MovieDetailsModal;