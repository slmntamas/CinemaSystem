import React, { useState } from 'react';
import movieService from '../../services/movieService';
import AgeBadge from '../Common/AgeBadge';

const SectionTitle = ({ children }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
    </div>
);

const CERT_MAP = { KN: 0, G: 0, U: 0, TP: 0, ALL: 0, PG: 6, 'PG-13': 12, '12A': 12, R: 16, 'NC-17': 18 };

const mapCertification = (cert) => {
    const upper = cert.toUpperCase();
    if (upper in CERT_MAP) return CERT_MAP[upper];
    const digits = cert.replace(/\D/g, '');
    if (digits === '') return null;
    const n = parseInt(digits);
    if (n <= 0) return 0;
    if (n <= 6) return 6;
    if (n <= 12) return 12;
    if (n <= 16) return 16;
    return 18;
};

const getAgeRating = (movie) => {
    const results = movie.release_dates?.results || [];
    for (const country of ['HU', 'US']) {
        const entry = results.find(r => r.iso_3166_1 === country);
        const cert = entry?.release_dates?.map(d => d.certification).find(c => c && c.trim() !== '');
        if (!cert) continue;
        const trimmed = cert.trim();
        if (trimmed.toUpperCase() === 'X') return { rating: 18, isAdultOnly: true };
        const value = mapCertification(trimmed);
        if (value !== null) return { rating: value, isAdultOnly: false };
    }
    return { rating: -1, isAdultOnly: false };
};

const formatReleaseDate = (value) => {
    if (!value) return 'N/A';
    const parts = String(value).split('-');
    if (parts.length < 3) return parts[0];
    return new Date(`${value}T00:00:00`).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
};

const uniqueById = (list) => [...new Map(list.map(p => [p.id, p])).values()];

function MovieImportModal({ isOpen, onClose, onImportSuccess }) {
    const [query, setQuery] = useState('');
    const [searchType, setSearchType] = useState('name');
    const [results, setResults] = useState([]);
    const [selectedMovie, setSelectedMovie] = useState(null);
    const [loading, setLoading] = useState(false);
    const [importing, setImporting] = useState(false);

    const resetModal = () => {
        setQuery('');
        setResults([]);
        setSelectedMovie(null);
        setLoading(false);
    };

    const handleClose = () => {
        resetModal();
        onClose();
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!query) return;
        setLoading(true);
        setSelectedMovie(null);

        try {
            if (searchType === 'id') {
                const data = await movieService.getTmdbDetails(query);
                setSelectedMovie(data);
            } else {
                const data = await movieService.searchTmdb(query);
                setResults(data.results || []);
            }
        } catch (err) {
            console.error("Keresési hiba:", err);
            alert("Hiba a keresés során!");
        } finally {
            setLoading(false);
        }
    };

    const fetchDetails = async (tmdbId) => {
        setLoading(true);
        try {
            const data = await movieService.getTmdbDetails(tmdbId);
            setSelectedMovie(data);
        } catch (err) {
            console.error("Részletek hiba:", err);
            alert("Nem sikerült lekérni a részleteket.");
        } finally {
            setLoading(false);
        }
    };

    const handleImport = async () => {
        if (!selectedMovie) return;
        setImporting(true);
        try {
            await movieService.importMovie(selectedMovie.id);
            alert(`Sikeresen importálva: ${selectedMovie.title}`);
            onImportSuccess();
            handleClose();
        } catch (err) {
            console.error("Import hiba:", err);
            alert("Hiba az importálás során.");
        } finally {
            setImporting(false);
        }
    };

    if (!isOpen) return null;

    const crew = selectedMovie?.credits?.crew || [];
    const previewGroups = selectedMovie ? [
        ['Rendező', uniqueById(crew.filter(c => c.job === 'Director'))],
        ['Színész', (selectedMovie.credits?.cast || []).slice(0, 10)],
        ['Producer', uniqueById(crew.filter(c => c.job === 'Producer'))],
    ].filter(([, people]) => people.length > 0) : [];

    const imdbId = selectedMovie?.external_ids?.imdb_id;
    const hasHungarianVoice = selectedMovie?.spoken_languages?.some(l => l.iso_639_1 === 'hu');
    const selectedAge = selectedMovie ? getAgeRating(selectedMovie) : null;

    return (
        <div className="fixed inset-0 z-[120] leading-relaxed text-left">
            {/* Háttér: mindig a teljes képernyőt fedi */}
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={handleClose}></div>

            {/* Görgethető réteg */}
            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <div className="relative bg-white w-full max-w-4xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200">

                    {/* FEJLÉC */}
                    <div className="bg-slate-50/50 border-b border-slate-100">

                        {/* 1. sor: azonosítás */}
                        <div className="px-8 pt-6 pb-4 flex justify-between items-start gap-4">
                            <div className="min-w-0">
                                <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">
                                    {selectedMovie ? 'Adatok ellenőrzése' : 'Film importálása'}
                                </h2>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                    {selectedMovie ? (
                                        <>
                                            <a href={`https://www.themoviedb.org/movie/${selectedMovie.id}`} target="_blank" rel="noreferrer"
                                                className="text-[10px] font-bold text-blue-500 uppercase tracking-widest hover:underline">
                                                TMDB-ID: {selectedMovie.id}
                                            </a>
                                            {imdbId && (
                                                <a href={`https://www.imdb.com/title/${imdbId}`} target="_blank" rel="noreferrer"
                                                    className="text-[10px] font-bold text-amber-500 uppercase tracking-widest hover:underline">
                                                    IMDb: {imdbId}
                                                </a>
                                            )}
                                        </>
                                    ) : (
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">TMDB adatbázis</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                                {selectedMovie && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedMovie(null)}
                                            className="px-5 py-2.5 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-500 hover:text-blue-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95"
                                        >
                                            Vissza
                                        </button>

                                        <button
                                            type="button"
                                            disabled={importing}
                                            onClick={handleImport}
                                            className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {importing ? 'Importálás...' : 'Importálás'}
                                        </button>
                                    </>
                                )}

                                <button
                                    onClick={handleClose}
                                    className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl"
                                >
                                    ✕
                                </button>
                            </div>
                        </div>

                        {/* 2. sor: vezérlősáv */}
                        {!selectedMovie && (
                            <div className="px-8 pb-5">
                                <form onSubmit={handleSearch} className="flex flex-col md:flex-row md:items-center gap-3">
                                    <div className="bg-slate-200/70 p-1 rounded-2xl flex items-center shadow-inner w-fit">
                                        <button
                                            type="button"
                                            onClick={() => setSearchType('name')}
                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${searchType === 'name'
                                                ? 'bg-white text-blue-600 shadow-md'
                                                : 'text-slate-500 hover:text-slate-900'}`}
                                        >
                                            Cím
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSearchType('id')}
                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${searchType === 'id'
                                                ? 'bg-white text-blue-600 shadow-md'
                                                : 'text-slate-500 hover:text-slate-900'}`}
                                        >
                                            TMDB ID
                                        </button>
                                    </div>

                                    <div className="relative flex-1">
                                        <input
                                            type="text"
                                            className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 transition-all placeholder:text-slate-300"
                                            placeholder={searchType === 'name' ? "Film címe" : "TMDB azonosító"}
                                            value={query}
                                            onChange={(e) => setQuery(e.target.value)}
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        className="px-6 py-3 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 transition-all active:scale-95"
                                    >
                                        {loading ? '...' : 'Keresés'}
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>

                    {/* HÁTTÉRKÉP BANNER */}
                    {selectedMovie?.backdrop_path && !loading && (
                        <div className="relative h-48 overflow-hidden bg-slate-900">
                            <img src={`https://image.tmdb.org/t/p/w780${selectedMovie.backdrop_path}`} alt="" className="w-full h-full object-cover opacity-70" />
                            <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent"></div>
                        </div>
                    )}

                    {/* TARTALOM */}
                    <div className="p-10 space-y-12 min-h-[300px]">

                        {loading && (
                            <div className="py-20 text-center space-y-4">
                                <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                                <p className="font-black text-slate-300 uppercase text-[10px] tracking-[0.3em]">Lekérés folyamatban...</p>
                            </div>
                        )}

                        {/* LISTA */}
                        {!selectedMovie && !loading && results.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {results.map(movie => (
                                    <div key={movie.id} onClick={() => fetchDetails(movie.id)}
                                        className="group flex items-center gap-4 p-4 bg-slate-50 rounded-[1.5rem] border border-slate-100 hover:border-blue-500 hover:bg-white hover:shadow-2xl transition-all cursor-pointer">
                                        <img
                                            src={movie.poster_path ? `https://image.tmdb.org/t/p/w92${movie.poster_path}` : 'https://via.placeholder.com/92x138'}
                                            className="w-14 h-20 object-cover rounded-xl shadow-md" alt=""
                                        />
                                        <div className="flex-1 overflow-hidden text-left">
                                            <h4 className="font-black text-slate-900 leading-tight uppercase text-xs truncate">{movie.title}</h4>
                                            <p className="text-[9px] text-slate-400 font-bold uppercase mt-1 italic">
                                                {movie.release_date?.split('-')[0] || 'Ismeretlen év'} • TMDB: {movie.id}
                                            </p>
                                        </div>
                                        <span className="text-blue-500 opacity-0 group-hover:opacity-100 transition-all mr-2">→</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* RÉSZLETES ELŐNÉZET */}
                        {selectedMovie && !loading && (
                            <div className="flex flex-col lg:flex-row gap-12">

                                {/* BAL OLDAL */}
                                <div className="w-full lg:w-72 space-y-8 flex-shrink-0">
                                    <img
                                        src={selectedMovie.poster_path ? `https://image.tmdb.org/t/p/w500${selectedMovie.poster_path}` : 'https://via.placeholder.com/500x750'}
                                        className="w-full rounded-[2.5rem] shadow-2xl border-4 border-white" alt=""
                                    />

                                    <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100 space-y-5">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] block mb-1 ml-1">Magyar hang</label>
                                            <p className={`text-xs font-black ml-1 ${hasHungarianVoice ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                {hasHungarianVoice ? 'Van' : 'Nincs'}
                                            </p>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] block mb-1 ml-1">TMDB státusz</label>
                                            <p className="text-xs font-black text-slate-700 ml-1">{selectedMovie.status || '—'}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* JOBB OLDAL */}
                                <div className="flex-1 space-y-10">

                                    {/* CÍMEK */}
                                    <section className="space-y-4">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Magyar megjelenítendő cím</label>
                                            <h3 className="text-4xl font-black tracking-tighter uppercase text-slate-900 leading-tight">{selectedMovie.title}</h3>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Eredeti (TMDB) cím</label>
                                            <p className="text-lg font-bold text-slate-400">{selectedMovie.original_title || '—'}</p>
                                        </div>
                                        <p className="text-xs">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-3">Stúdió</span>
                                            <span className="font-black text-slate-700 uppercase">{selectedMovie.production_companies?.[0]?.name || 'N/A'}</span>
                                        </p>
                                        <p className="text-xs">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-3">Megjelenés</span>
                                            <span className="font-black text-slate-700 uppercase">{formatReleaseDate(selectedMovie.release_date)}</span>
                                        </p>
                                    </section>

                                    {/* SZINOPSZIS */}
                                    <section className="space-y-4">
                                        <SectionTitle>Szinopszis / Leírás</SectionTitle>
                                        <p className="w-full text-sm font-medium leading-relaxed p-6 rounded-[2rem] bg-slate-50 text-slate-600">
                                            {selectedMovie.overview || <span className="text-slate-300 italic">Nincs leírás a TMDB rendszerében ezen a nyelven.</span>}
                                        </p>
                                    </section>

                                    {/* STÁB */}
                                    <section className="space-y-4">
                                        <SectionTitle>Szereplők és stáb</SectionTitle>
                                        {previewGroups.length > 0 ? (
                                            <div className="grid md:grid-cols-2 gap-8">
                                                {previewGroups.map(([occupation, people]) => (
                                                    <div key={occupation} className="space-y-3">
                                                        <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                                            {occupation} – {people.length}
                                                        </p>
                                                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                                                            {people.map(person => (
                                                                <span key={`${occupation}-${person.id}`} className="text-[11px] font-black text-slate-700 uppercase leading-none">
                                                                    {person.name}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-[10px] font-bold text-slate-300 uppercase italic">Nincs szereplőgárda a TMDB-ben</p>
                                        )}
                                        <p className="text-[9px] font-bold text-slate-300 uppercase tracking-wider">
                                            Az import az első 10 színészt, a rendezőket és a producereket menti.
                                        </p>
                                    </section>

                                    {/* TECHNIKAI ADATOK */}
                                    <section className="rounded-[2rem] border border-slate-100 bg-slate-50/60 overflow-hidden">

                                        <div className="px-6 pt-5 pb-2">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Statisztika (TMDB)</p>
                                        </div>
                                        <div className="grid grid-cols-3 divide-x divide-slate-200 pb-5">
                                            {[
                                                ['Értékelés', Number(selectedMovie.vote_average || 0).toFixed(1)],
                                                ['Szavazatok', (selectedMovie.vote_count ?? 0).toLocaleString('hu-HU')],
                                                ['Népszerűség', Number(selectedMovie.popularity || 0).toFixed(1)],
                                            ].map(([label, value]) => (
                                                <div key={label} className="px-6">
                                                    <p className="text-2xl font-black tracking-tighter text-slate-900">{value}</p>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">{label}</p>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="px-6 pt-5 pb-2 border-t border-slate-200">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Alapadatok</p>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-3 divide-x divide-slate-200 pb-5 gap-y-4">
                                            <div className="px-6">
                                                <p className="text-lg font-black text-slate-900">{selectedMovie.runtime || 0} <span className="text-[10px] text-slate-400">PERC</span></p>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Hossz</p>
                                            </div>
                                            <div className="px-6">
                                                <p className="text-lg font-black text-slate-900 uppercase">{selectedMovie.original_language || '?'}</p>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Nyelv</p>
                                            </div>
                                            <div className="px-6">
                                                <AgeBadge rating={selectedAge.rating} isAdultOnly={selectedAge.isAdultOnly} />
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">Korhatár</p>
                                            </div>
                                        </div>
                                    </section>

                                    {/* MŰFAJOK */}
                                    <section className="space-y-4">
                                        <SectionTitle>Műfajok</SectionTitle>
                                        <div className="flex flex-wrap gap-2">
                                            {selectedMovie.genres?.length > 0 ? (
                                                selectedMovie.genres.map(g => (
                                                    <span key={g.id} className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-black uppercase tracking-tighter border border-slate-200">
                                                        {g.name}
                                                    </span>
                                                ))
                                            ) : (
                                                <p className="text-[10px] font-bold text-slate-300 uppercase italic">Nincs megadva műfaj</p>
                                            )}
                                        </div>
                                    </section>
                                </div>
                            </div>
                        )}

                        {!loading && results.length === 0 && !selectedMovie && (
                            <div className="py-20 text-center">
                                <p className="text-slate-300 font-bold text-xs italic tracking-widest uppercase">
                                    Keress egy filmet a kezdéshez...
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default MovieImportModal;