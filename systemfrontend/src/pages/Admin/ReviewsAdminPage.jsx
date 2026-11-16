import { Fragment, useState, useEffect, useCallback } from 'react';
import ratingAdminService from '../../services/ratingAdminService';
import userAdminService from '../../services/userAdminService';
import UserDetailsModal from '../../components/Admin/UserDetailsModal';
import ReviewDetailsModal from '../../components/Admin/ReviewDetailsModal';

const PAGE_SIZE = 20;

const STATUS_FILTERS = [['all', 'Összes'], ['visible', 'Látható'], ['hidden', 'Rejtett']];

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const userLabel = (r) => r.userName || (r.userId != null ? `Törölt felhasználó #${r.userId}` : 'Ismeretlen');

const SortArrow = ({ active, dir }) => (
    <span className={`inline-block w-0 h-0 border-x-[4px] border-x-transparent ml-1.5 align-middle transition-opacity ${dir === 'asc'
        ? 'border-b-[5px] border-b-slate-900'
        : 'border-t-[5px] border-t-slate-900'} ${active ? 'opacity-100' : 'opacity-0'}`}></span>
);

const SortHeader = ({ sortKey, sort, onSort, children, hint, className = '' }) => (
    <th className={`p-5 ${className}`}>
        <button type="button" onClick={() => onSort(sortKey)}
            className={`text-[10px] font-black uppercase tracking-widest transition-colors ${sort.key === sortKey ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'}`}>
            {children}
            {hint && <span className="text-blue-600 ml-2">{hint}</span>}
            <SortArrow active={sort.key === sortKey} dir={sort.dir} />
        </button>
    </th>
);

const thClass = "p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest";
const pagerClass = "px-4 py-2 rounded-xl border-2 border-slate-200 text-[9px] font-black uppercase tracking-widest text-slate-500 hover:border-blue-600 hover:text-blue-600 transition-all active:scale-95 disabled:opacity-40";

function ReviewsAdminPage() {
    const [data, setData] = useState({ total: 0, stats: null, items: [] });
    const [loading, setLoading] = useState(true);
    const [selectedRating, setSelectedRating] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);
    const [expanded, setExpanded] = useState(() => new Set());
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [sort, setSort] = useState({ key: 'created', dir: 'desc' });
    const [page, setPage] = useState(1);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchRatings = useCallback(async () => {
        setLoading(true);
        try {
            setData(await ratingAdminService.getAll({ search, status, sort: sort.key, dir: sort.dir, page, pageSize: PAGE_SIZE }));
        } catch (err) {
            console.error("Hiba a vélemények betöltésekor:", err);
        } finally {
            setLoading(false);
        }
    }, [search, status, sort, page]);

    useEffect(() => {
        fetchRatings();
    }, [fetchRatings]);

    const handleSort = (key) => {
        setSort(prev => prev.key === key
            ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
            : { key, dir: 'desc' });
        setPage(1);
    };

    const handleStatus = (value) => {
        setStatus(value);
        setPage(1);
    };

    const toggleExpanded = (id) => {
        setExpanded(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const allExpanded = data.items.length > 0 && data.items.every(r => expanded.has(r.id));

    const toggleAll = () => {
        setExpanded(prev => {
            const next = new Set(prev);
            for (const r of data.items) {
                if (allExpanded) next.delete(r.id); else next.add(r.id);
            }
            return next;
        });
    };

    const handleChanged = async (id, result) => {
        setSelectedRating(prev => prev && prev.id === id ? { ...prev, ...result } : prev);
        await fetchRatings();
    };

    const openUser = async (userId) => {
        try {
            setSelectedUser(await userAdminService.getById(userId));
        } catch (err) {
            console.error("Hiba a felhasználó betöltésekor:", err);
            alert("Nem sikerült betölteni a felhasználó adatait.");
        }
    };

    const reloadUser = async (id) => {
        try {
            setSelectedUser(await userAdminService.getById(id));
        } catch (err) {
            console.error("Hiba az adatok újratöltésekor:", err);
        }
    };

    const stats = data.stats;
    const pageCount = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="mb-4">
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Vélemények</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
            </header>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                {stats && (
                    <div className="px-8 py-4 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {[
                            [stats.total, 'értékelés'],
                            [stats.withText, 'szöveges'],
                            [stats.scoreOnly, 'csak pontszám'],
                            [stats.hidden, 'rejtett'],
                        ].map(([count, label], i) => (
                            <Fragment key={label}>
                                {i > 0 && <span className="text-slate-300 font-black">•</span>}
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                    <span className="text-slate-900">{count}</span> {label}
                                </span>
                            </Fragment>
                        ))}
                    </div>
                )}

                <div className="p-8 border-b border-slate-50 bg-slate-50/30">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div className="flex-1 max-w-md space-y-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Keresés</p>
                            <input
                                type="text"
                                placeholder="ID, FILMCÍM, FELHASZNÁLÓNÉV"
                                className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] md:text-right">Szűrés</p>
                            <div className="flex flex-wrap items-center gap-3 md:justify-end">
                                <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                    <button type="button" onClick={toggleAll} disabled={loading || data.items.length === 0}
                                        className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all disabled:opacity-40 ${allExpanded ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                        {allExpanded ? 'Összes becsukása' : 'Összes lenyitása'}
                                    </button>
                                </div>

                                <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                    {STATUS_FILTERS.map(([value, label]) => (
                                        <button key={value} type="button"
                                            onClick={() => handleStatus(value)}
                                            className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${status === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/50">
                            <tr>
                                <SortHeader sortKey="id" sort={sort} onSort={handleSort}>ID</SortHeader>
                                <th className={thClass}>Film</th>
                                <th className={thClass}>Felhasználó</th>
                                <SortHeader sortKey="score" sort={sort} onSort={handleSort} className="text-center">Pont</SortHeader>
                                <SortHeader sortKey="created" sort={sort} onSort={handleSort} hint="Megjelenés">Idővonal</SortHeader>
                                <th className={thClass}>Állapot</th>
                                <th className={`${thClass} text-right`}>Műveletek</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">Adatok szinkronizálása...</td>
                                </tr>
                            ) : data.items.length > 0 ? (
                                data.items.map(r => (
                                <Fragment key={r.id}>
                                    <tr onClick={() => toggleExpanded(r.id)}
                                        className="cursor-pointer hover:bg-slate-50/50 transition-all">
                                        <td className="p-5">
                                            <div className="flex items-center gap-3 whitespace-nowrap">
                                                <span className={`inline-block w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-slate-900 transition-transform ${expanded.has(r.id) ? 'rotate-90' : ''}`}></span>
                                                <h5 className="font-black text-blue-600 text-sm tracking-tighter">ID: #{r.id}</h5>
                                            </div>
                                        </td>

                                        <td className="p-5">
                                            <span className="block max-w-[14rem] font-black text-slate-900 text-xs uppercase tracking-tighter leading-tight line-clamp-2">{r.movieTitle}</span>
                                        </td>

                                        <td className="p-5">
                                            {r.userId != null ? (
                                                <button type="button" onClick={(e) => { e.stopPropagation(); openUser(r.userId); }}
                                                    className="text-[11px] font-black text-blue-600 hover:underline tracking-wide text-left">
                                                    {userLabel(r)}
                                                </button>
                                            ) : (
                                                <span className="text-[11px] font-bold text-slate-400">{userLabel(r)}</span>
                                            )}
                                        </td>

                                        <td className="p-5 text-center">
                                            <span className="text-sm font-black text-slate-900">{r.score}</span>
                                            <span className="text-[10px] font-bold text-slate-400">/10</span>
                                        </td>

                                        <td className="p-5">
                                            <div className="space-y-1 flex flex-col">
                                                {[
                                                    ['Megjelenés:', r.createdAt],
                                                    ['Módosítva:', r.updatedAt],
                                                    ['Kezelve:', r.moderatedAt],
                                                ].filter(([, value]) => value).map(([label, value]) => (
                                                    <div key={label} className="flex items-center gap-3 text-[10px] whitespace-nowrap">
                                                        <span className="text-slate-400 font-bold uppercase tracking-wider min-w-[75px]">{label}</span>
                                                        <span className="text-slate-700 font-black">{formatDateTime(value)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </td>

                                        <td className="p-5">
                                            <span className={`text-[9px] font-black uppercase tracking-widest ${r.isHidden ? 'text-red-600' : 'text-emerald-600'}`}>
                                                {r.isHidden ? 'Rejtett' : 'Látható'}
                                            </span>
                                        </td>

                                        <td className="p-5 text-right">
                                            <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedRating(r); }}
                                                className="px-4 py-2 rounded-xl border-2 border-slate-200 text-[9px] font-black uppercase tracking-widest text-slate-500 hover:border-blue-600 hover:text-blue-600 transition-all active:scale-95">
                                                Szerkesztés
                                            </button>
                                        </td>
                                    </tr>
                                    {expanded.has(r.id) && (
                                        <tr className="bg-slate-50/30">
                                            <td colSpan="7" className="px-5 pb-5">
                                                {r.reviewText ? (
                                                    <p className="p-5 rounded-2xl border border-slate-100 bg-white text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
                                                        {r.reviewText}
                                                    </p>
                                                ) : (
                                                    <p className="p-5 text-[10px] font-bold text-slate-400 uppercase italic tracking-widest">Szöveg nélküli értékelés</p>
                                                )}
                                            </td>
                                        </tr>
                                    )}
                                    </Fragment>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7" className="py-20 text-center text-slate-400 font-bold text-xs italic tracking-widest uppercase">
                                        Nincs találat.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {data.total > PAGE_SIZE && (
                    <div className="px-8 py-5 border-t border-slate-100 flex items-center justify-between">
                        <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)} className={pagerClass}>
                            Előző
                        </button>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            <span className="text-slate-900">{page}</span> / {pageCount} oldal • {data.total} találat
                        </span>
                        <button type="button" disabled={page >= pageCount || loading} onClick={() => setPage(p => p + 1)} className={pagerClass}>
                            Következő
                        </button>
                    </div>
                )}
            </div>

            <ReviewDetailsModal
                key={selectedRating?.id || 'empty'}
                rating={selectedRating}
                isOpen={!!selectedRating}
                onClose={() => setSelectedRating(null)}
                onChanged={handleChanged}
                onOpenUser={openUser}
            />

            <UserDetailsModal
                key={selectedUser?.id || 'empty-user'}
                user={selectedUser}
                isOpen={!!selectedUser}
                onClose={() => setSelectedUser(null)}
                onReload={reloadUser}
            />
        </div>
    );
}

export default ReviewsAdminPage;