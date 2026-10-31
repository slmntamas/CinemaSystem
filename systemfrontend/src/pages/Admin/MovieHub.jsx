import { Fragment, useState, useEffect } from 'react';
import movieService from '../../services/movieService';
import MovieImportModal from '../../components/Admin/MovieImportModal';
import MovieDetailsModal from '../../components/Admin/MovieDetailsModal';


const getStatus = (m) => {
    if (!m.isActive) return 'inactive';
    if (m.showStatus === 'Draft') return 'draft';
    if (m.showStatus === 'ComingSoon') return 'soon';
    return 'showing';
};

const STATUS_FILTERS = [
    ['all', 'Összes', 'text-blue-600'],
    ['showing', 'Műsoron', 'text-emerald-600'],
    ['soon', 'Hamarosan', 'text-amber-600'],
    ['draft', 'Előkészítés', 'text-blue-600'],
    ['inactive', 'Inaktív', 'text-red-500'],
];

const formatDate = (value) => value ? new Date(value).toLocaleDateString('hu-HU') : '—';

const SortArrow = ({ active, dir }) => (
    <span className={`inline-block w-0 h-0 border-x-[4px] border-x-transparent ml-1.5 align-middle transition-opacity ${dir === 'asc'
        ? 'border-b-[5px] border-b-slate-900'
        : 'border-t-[5px] border-t-slate-900'} ${active ? 'opacity-100' : 'opacity-0'}`}></span>
);

function MovieHub() {
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [movies, setMovies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchType, setSearchType] = useState('title');
    const [filterStatus, setFilterStatus] = useState('all');
    const [filterQuality, setFilterQuality] = useState('all');
    const [sort, setSort] = useState({ key: 'title', dir: 'asc' });
    const [selectedMovieForDetails, setSelectedMovieForDetails] = useState(null);

    const handleSort = (key) => {
        setSort(prev => prev.key === key
            ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
            : { key, dir: key === 'title' ? 'asc' : 'desc' });
    };

    const fetchMovies = async () => {
        setLoading(true);
        try {
            const data = await movieService.getAllMovies();
            setMovies(data);
        } catch (err) {
            console.error("Hiba a filmek betöltésekor:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMovies();
    }, []);

    const filteredMovies = movies
        .filter(m => {
            if (m.id === selectedMovieForDetails?.id) return true;

            const matchesStatus = filterStatus === 'all' ? true : getStatus(m) === filterStatus;
            if (!matchesStatus) return false;

            const isIncomplete = (m.missingFields?.length || 0) > 0;
            if (filterQuality === 'complete' && isIncomplete) return false;
            if (filterQuality === 'incomplete' && !isIncomplete) return false;

            if (searchType === 'id') {
                return m.tmdbId?.toString().includes(searchTerm) || m.id.toString().includes(searchTerm);
            }
            const term = searchTerm.toLowerCase();
            return (m.title || '').toLowerCase().includes(term) ||
                (m.originalTitle || '').toLowerCase().includes(term);
        })
        .sort((a, b) => {
            let result;
            if (sort.key === 'imported') result = new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
            else if (sort.key === 'modified') result = new Date(a.updatedAt || 0) - new Date(b.updatedAt || 0);
            else result = (a.title || '').localeCompare(b.title || '', 'hu');
            return sort.dir === 'asc' ? result : -result;
        });

    const handleRowClick = async (movie) => {
        try {
            const fullMovieData = await movieService.getMovieById(movie.id);
            setSelectedMovieForDetails(fullMovieData);
        } catch (err) {
            console.error("Hiba a részletes adatok betöltésekor:", err);
            setSelectedMovieForDetails(movie);
        }
    };

    const handleReload = async (id) => {
        await fetchMovies();
        try {
            setSelectedMovieForDetails(await movieService.getMovieById(id));
        } catch (err) {
            console.error("Hiba a film újratöltésekor:", err);
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">

            {/* 1. FEJLÉC */}
            <header className="flex justify-between items-end mb-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">
                        Filmek Kezelése
                    </h1>
                    <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                </div>

                <button
                    onClick={() => setIsImportModalOpen(true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black py-3 px-6 rounded-xl transition-all shadow-lg text-[10px] tracking-widest uppercase active:scale-95"
                >
                    + TMDB IMPORT
                </button>
            </header>

            {/* 2. STATISZTIKA KÁRTYÁK */}
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">

                {/* STATISZTIKA SÁV */}
                <div className="px-8 py-4 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {[
                        [movies.length, 'film'],
                        [movies.filter(m => getStatus(m) === 'showing').length, 'műsoron'],
                        [movies.filter(m => getStatus(m) === 'soon').length, 'hamarosan'],
                        [movies.filter(m => getStatus(m) === 'draft').length, 'előkészítés'],
                        [movies.filter(m => getStatus(m) === 'inactive').length, 'inaktív'],
                        [movies.filter(m => (m.missingFields?.length || 0) > 0).length, 'hiányos'],
                    ].map(([count, label], i) => (
                        <Fragment key={label}>
                            {i > 0 && <span className="text-slate-300 font-black">•</span>}
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                <span className="text-slate-900">{count}</span> {label}
                            </span>
                        </Fragment>
                    ))}
                </div>

                {/* SZŰRŐ SÁV */}
                <div className="p-8 border-b border-slate-50 bg-slate-50/30 space-y-6">

                    {/* 1. SOR: MINDKÉT VÁLTÓGOMB */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">

                        {/* BAL OLDAL: KERESÉSI MÓD */}
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Keresési mód</label>
                            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                <button type="button"
                                    onClick={() => { setSearchType('title'); setSearchTerm(''); }}
                                    className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${searchType === 'title' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                    Cím
                                </button>
                                <button type="button"
                                    onClick={() => { setSearchType('id'); setSearchTerm(''); }}
                                    className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${searchType === 'id' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                    TMDB ID
                                </button>
                            </div>
                        </div>

                        {/* ADATMINŐSÉG */}
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Adatminőség</label>
                            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                {[['all', 'Összes'], ['complete', 'Teljes'], ['incomplete', 'Hiányos']].map(([value, label]) => (
                                    <button key={value} type="button"
                                        onClick={() => setFilterQuality(value)}
                                        className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${filterQuality === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* JOBB OLDAL: STÁTUSZ SZŰRŐ */}
                        <div className="space-y-3 md:text-right">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block mr-1">Állapot</label>
                            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner md:ml-auto">
                                {STATUS_FILTERS.map(([value, label, color]) => (
                                    <button key={value} type="button"
                                        onClick={() => setFilterStatus(value)}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${filterStatus === value ? `bg-white shadow-sm ${color}` : 'text-slate-500 hover:text-slate-700'}`}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* 2. SOR: KERESŐSÁV */}
                    <div className="relative group max-w-md transition-all">
                        <input
                            type="text"
                            placeholder={searchType === 'title' ? "KERESÉS CÍM ALAPJÁN..." : "ID KERESÉSE..."}
                            className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <div className="absolute right-4 top-3.5 text-sm opacity-20 group-focus-within:opacity-100 group-focus-within:text-blue-600 transition-all">
                            {searchType === 'title' ? '🔍' : '🆔'}
                        </div>
                    </div>
                </div>

                {/* Táblázat */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/50">
                            <tr>
                                <th className="p-5">
                                    <button type="button" onClick={() => handleSort('title')}
                                        className={`text-[10px] font-black uppercase tracking-widest transition-colors ${sort.key === 'title' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'}`}>
                                        Film / TMDB ID
                                        <SortArrow active={sort.key === 'title'} dir={sort.dir} />
                                    </button>
                                </th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Állapot</th>
                                <th className="p-5">
                                    <button type="button"
                                        onClick={() => handleSort(sort.key === 'imported' ? 'modified' : 'imported')}
                                        title="Kattints a váltáshoz: Importálva / Módosítva"
                                        className={`text-[10px] font-black uppercase tracking-widest transition-colors ${sort.key === 'imported' || sort.key === 'modified' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'}`}>
                                        Idővonal
                                        <span className="text-blue-600 ml-2">
                                            {sort.key === 'modified' ? 'Módosítva' : 'Importálva'}
                                        </span>
                                        <SortArrow active={sort.key === 'imported' || sort.key === 'modified'} dir={sort.dir} />
                                    </button>
                                </th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Adatminőség</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="4" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">Adatok szinkronizálása...</td>
                                </tr>
                            ) : filteredMovies.length > 0 ? (
                                filteredMovies.map(movie => (
                                    <tr key={movie.id}
                                        onClick={() => handleRowClick(movie)}
                                        className="hover:bg-slate-50/50 transition-all group cursor-pointer active:scale-[0.99]">
                                        {/* FILM ÉS AZONOSÍTÓ */}
                                        <td className="p-5">
                                            <div className="flex items-center gap-4">
                                                <img src={movie.posterUrl} className="w-10 h-14 object-cover rounded-lg shadow-sm" alt="" />
                                                <div>
                                                    <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{movie.title}</h5>
                                                    <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest mt-0.5">ID: {movie.tmdbId}</p>
                                                </div>
                                            </div>
                                        </td>

                                        {/* ÁLLAPOT BADGE */}
                                        <td className="p-5">
                                            {!movie.isActive ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Inaktív</span>
                                                </div>
                                            ) : movie.showStatus === 'Draft' ? (
                                                <div className="flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-blue-300"></span>
                                                        <span className="text-[10px] font-black text-blue-500 uppercase tracking-tighter">Előkészítés</span>
                                                    </div>
                                                    {movie.upcomingScreeningCount > 0 && (
                                                        <span className="text-[9px] font-bold text-amber-500 uppercase tracking-wider">Van vetítés, nem publikus</span>
                                                    )}
                                                </div>
                                            ) : movie.showStatus === 'ComingSoon' ? (
                                                <div className="flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                                                        <span className="text-[10px] font-black text-amber-600 uppercase tracking-tighter">Hamarosan</span>
                                                    </div>
                                                    {movie.upcomingScreeningCount > 0 && (
                                                        <span className="text-[9px] font-bold text-amber-500 uppercase tracking-wider">Van vetítés, nem publikus</span>
                                                    )}
                                                </div>
                                            ) : movie.upcomingScreeningCount > 0 ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-tighter">Műsoron</span>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-red-400"></span>
                                                        <span className="text-[10px] font-black text-red-500 uppercase tracking-tighter">Műsoron</span>
                                                    </div>
                                                    <span className="text-[9px] font-bold text-red-400 uppercase tracking-wider">Nincs vetítés</span>
                                                </div>
                                            )}
                                        </td>

                                        {/* IDŐVONAL ADATOK */}
                                        <td className="p-5">
                                            <div className="space-y-1.5 flex flex-col">
                                                <div className="flex items-center gap-3 text-[10px]">
                                                    <span className="text-slate-400 font-bold uppercase tracking-wider min-w-[75px]">Importálva:</span>
                                                    <span className="text-slate-700 font-black">{formatDate(movie.createdAt)}</span>
                                                </div>
                                                <div className="flex items-center gap-3 text-[10px]">
                                                    <span className="text-slate-400 font-bold uppercase tracking-wider min-w-[75px]">Módosítva:</span>
                                                    <span className="text-slate-600 font-bold">{formatDate(movie.updatedAt)}</span>
                                                </div>
                                            </div>
                                        </td>

                                        {/* ADATMINŐSÉG ELLENŐRZŐ */}
                                        <td className="p-5 text-center">
                                            {movie.missingFields?.length > 0 ? (
                                                <span
                                                    title={`Hiányzik: ${movie.missingFields.join(', ')}`}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-50 text-red-600 text-[9px] font-black uppercase tracking-widest border border-red-100 cursor-help"
                                                >
                                                    Hiányos ({movie.missingFields.length})
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-3 py-1 rounded-lg bg-slate-100 text-slate-500 text-[9px] font-black uppercase tracking-widest">
                                                    Teljes
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="4" className="py-20 text-center text-slate-400 font-bold text-xs italic tracking-widest uppercase">
                                        Nincs találat az adatbázisban.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <MovieDetailsModal
                key={selectedMovieForDetails?.id || 'empty'} 
                movie={selectedMovieForDetails}
                isOpen={!!selectedMovieForDetails}
                onClose={() => setSelectedMovieForDetails(null)}
                onUpdate={fetchMovies}
                onReload={handleReload}
            />

            {/* IMPORT MODAL */}
            <MovieImportModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                onImportSuccess={fetchMovies}
            />
        </div>
    );
}

export default MovieHub;