import React, { useState } from 'react';
import movieService from '../../services/movieService';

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
        const value = mapCertification(cert.trim());
        if (value !== null) return value;
    }
    return '?';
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

    return (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto text-left">
            <div className="bg-white w-full max-w-5xl rounded-[3rem] shadow-2xl overflow-hidden my-auto border border-slate-200">

                {/* FEJLÉC */}
                <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <div>
                        <h2 className="font-black tracking-tighter text-3xl text-slate-900 uppercase leading-none">
                            {selectedMovie ? 'Adatok ellenőrzése' : 'Film Importálása'}
                        </h2>
                        {selectedMovie ? (
                            <div className="flex flex-wrap gap-4 mt-2">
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
                            </div>
                        ) : (
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2">
                                TMDB Adatbázis szinkronizáció
                            </p>
                        )}
                    </div>
                    <button onClick={handleClose} className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl">✕</button>
                </div>

                {/* HÁTTÉRKÉP BANNER */}
                {selectedMovie?.backdrop_path && !loading && (
                    <div className="relative h-48 overflow-hidden bg-slate-900">
                        <img src={`https://image.tmdb.org/t/p/w780${selectedMovie.backdrop_path}`} alt="" className="w-full h-full object-cover opacity-70" />
                        <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent"></div>
                    </div>
                )}

                <div className="p-10 space-y-12">

                    {/* 1. KERESÉS SÁV */}
                    {!selectedMovie && (
                        <section className="space-y-6">
                            <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4">
                                <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                    <button
                                        type="button"
                                        onClick={() => setSearchType('name')}
                                        className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${searchType === 'name' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}
                                    >Cím</button>
                                    <button
                                        type="button"
                                        onClick={() => setSearchType('id')}
                                        className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${searchType === 'id' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}
                                    >TMDB ID</button>
                                </div>
                                <div className="relative flex-1 group">
                                    <input
                                        type="text"
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 text-sm font-bold outline-none focus:border-blue-500 transition-all placeholder:text-slate-300"
                                        placeholder={searchType === 'name' ? "Melyik filmet keressük?" : "TMDB Azonosító (pl. 550)..."}
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                    />
                                    <button type="submit" className="absolute right-2 top-2 bottom-2 px-8 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 transition-all active:scale-95">
                                        {loading ? '...' : 'KERESÉS'}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    {/* 2. TARTALMI RÉSZ (LISTA VAGY RÉSZLETEK) */}
                    <div className="min-h-[300px]">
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
                            <div className="animate-in fade-in slide-in-from-bottom-6 duration-500">
                                <div className="flex flex-col lg:flex-row gap-12 text-left">

                                    {/* BAL OLDAL */}
                                    <div className="w-full lg:w-72 space-y-8 flex-shrink-0">
                                        <div className="relative">
                                            <img
                                                src={selectedMovie.poster_path ? `https://image.tmdb.org/t/p/w500${selectedMovie.poster_path}` : 'https://via.placeholder.com/500x750'}
                                                className="w-full rounded-[2.5rem] shadow-2xl border-4 border-white" alt=""
                                            />
                                        </div>

                                        <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100 space-y-5">
                                            <div>
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] block mb-1 ml-1">Magyar hang</label>
                                                <p className={`text-xs font-black ml-1 ${hasHungarianVoice ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                    {hasHungarianVoice ? '🎙️ Van' : '🚫 Nincs'}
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
                                        </section>

                                        {/* TECHNIKAI ADATOK */}
                                        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            <InfoCard label="Hossz">
                                                <div className="flex items-end gap-1">
                                                    <span className="font-black text-slate-800">{selectedMovie.runtime || 0}</span>
                                                    <span className="text-[10px] font-bold text-slate-400 mb-0.5">PERC</span>
                                                </div>
                                            </InfoCard>

                                            <InfoCard label="Kiadás éve">
                                                <p className="font-black text-slate-800">{selectedMovie.release_date?.split('-')[0] || 'N/A'}</p>
                                            </InfoCard>

                                            <InfoCard label="Értékelés">
                                                <span className="font-black text-amber-500">⭐ {Number(selectedMovie.vote_average || 0).toFixed(1)}</span>
                                            </InfoCard>

                                            <InfoCard label="Nyelv">
                                                <span className="font-black text-slate-800 uppercase text-sm">{selectedMovie.original_language || '?'}</span>
                                            </InfoCard>

                                            <InfoCard label="Korhatár">
                                                <div className="w-8 h-8 rounded-full border-2 border-red-600 flex items-center justify-center text-red-600 font-black text-xs">
                                                    {getAgeRating(selectedMovie)}
                                                </div>
                                            </InfoCard>

                                            <InfoCard label="Szavazatok">
                                                <p className="font-black text-slate-800">{(selectedMovie.vote_count ?? 0).toLocaleString('hu-HU')}</p>
                                            </InfoCard>

                                            <InfoCard label="Népszerűség">
                                                <p className="font-black text-slate-800">{Number(selectedMovie.popularity || 0).toFixed(1)}</p>
                                            </InfoCard>

                                            <InfoCard label="Stúdió">
                                                <p className="font-black text-slate-800 text-xs uppercase leading-tight">{selectedMovie.production_companies?.[0]?.name || 'N/A'}</p>
                                            </InfoCard>
                                        </section>

                                        {/* SZINOPSZIS */}
                                        <section className="space-y-4">
                                            <SectionTitle>Szinopszis / Leírás</SectionTitle>
                                            <p className="w-full text-sm font-medium leading-relaxed p-6 rounded-[2rem] bg-slate-50 text-slate-600">
                                                {selectedMovie.overview || <span className="text-slate-300 italic">Nincs leírás a TMDB rendszerében ezen a nyelven.</span>}
                                            </p>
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

                                        {/* STÁB (az import által mentett csoportok) */}
                                        <section className="space-y-4">
                                            <SectionTitle>Szereplők és stáb</SectionTitle>
                                            {previewGroups.length > 0 ? (
                                                <div className="grid md:grid-cols-2 gap-8">
                                                    {previewGroups.map(([occupation, people]) => (
                                                        <div key={occupation} className="space-y-3">
                                                            <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                                                {occupation} ({people.length})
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
                                    </div>
                                </div>
                            </div>
                        )}

                        {!loading && results.length === 0 && !selectedMovie && (
                            <div className="py-20 text-center">
                                <span className="text-4xl opacity-20 block mb-4">🎬</span>
                                <p className="text-slate-300 font-bold text-xs italic tracking-widest uppercase">
                                    Keress egy filmet a kezdéshez...
                                </p>
                            </div>
                        )}
                    </div>

                    {/* LÁBLÉC GOMBOK */}
                    <div className="pt-8 border-t border-slate-100 flex gap-4">
                        {selectedMovie && (
                            <button
                                onClick={() => setSelectedMovie(null)}
                                className="flex-1 bg-white border-2 border-slate-100 hover:border-slate-300 text-slate-400 font-black py-5 rounded-[2rem] transition-all uppercase tracking-[0.2em] text-[10px]"
                            >
                                ← Vissza
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={!selectedMovie || importing}
                            onClick={handleImport}
                            className={`flex-[2] font-black py-5 rounded-[2rem] shadow-2xl transition-all uppercase tracking-[0.3em] text-[10px] active:scale-95 ${selectedMovie && !importing
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20'
                                    : 'bg-slate-100 text-slate-300 cursor-not-allowed shadow-none'
                                }`}
                        >
                            {importing ? 'Rögzítés folyamatban...' : selectedMovie ? 'Adatok rögzítése a rendszerbe' : 'Válassz egy filmet'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default MovieImportModal;