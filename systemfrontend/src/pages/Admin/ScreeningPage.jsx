import { Fragment, useState, useEffect, useCallback, useMemo } from 'react';
import ScreeningModal from '../../components/Admin/ScreeningModal';
import ScreeningCalendar from '../../components/Admin/ScreeningCalendar';
import screeningService from '../../services/screeningService';
import ScreeningDetailsModal from '../../components/Admin/ScreeningDetailsModal';

const STATUS_BADGE = {
    inactive: ['Inaktív', 'text-slate-500'],
    Draft: ['Előkészítés', 'text-blue-600'],
    ComingSoon: ['Hamarosan', 'text-amber-600'],
    NowShowing: ['Műsoron', 'text-emerald-600'],
};

const btnBase = "px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed";
const dangerBtn = `${btnBase} bg-white border-2 border-slate-100 hover:border-red-500 text-slate-400 hover:text-red-500 disabled:hover:border-slate-100 disabled:hover:text-slate-400`;
const outlineBtn = `${btnBase} bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-400 hover:text-blue-600 disabled:hover:border-slate-100 disabled:hover:text-slate-400`;
const primaryBtn = `${btnBase} bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200 disabled:hover:bg-blue-600`;
const checkboxClass = "w-4 h-4 accent-blue-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";

const errorText = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

const formatTime = (date) =>
    date.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

const matchesSearch = (s, term) =>
    !term
    || String(s.id) === term.replace('#', '')
    || (s.movieTitle || '').toLowerCase().includes(term);

const matchesType = (s, typeFilter) =>
    typeFilter === 'all' || s.screeningTypeId === typeFilter;

const matchesRoom = (s, roomFilter) =>
    roomFilter === 'all' || String(s.roomId) === roomFilter;

// Kezdés, film vége, takarítás vége
const getTimes = (s) => {
    const start = new Date(s.startTime);
    const movieEnd = new Date(start.getTime() + (s.durationMinutes || 0) * 60000);
    const cleanEnd = new Date(movieEnd.getTime() + (s.cleanupMinutes || 0) * 60000);
    return { start, movieEnd, cleanEnd };
};

function ScreeningPage() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [viewMode, setViewMode] = useState('list');
    const [timeFilter, setTimeFilter] = useState('upcoming');
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [screeningTypes, setScreeningTypes] = useState([]);
    const [roomFilter, setRoomFilter] = useState('all');

    const [expanded, setExpanded] = useState(() => new Set());

    const [collapsedSections, setCollapsedSections] = useState(() => new Set());

    const [openSubSections, setOpenSubSections] = useState(() => new Set());

    const toggleSubSection = (key) => {
        setOpenSubSections(prev => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const [selection, setSelection] = useState(() => ({ movieId: null, ids: new Set() }));

    const clearSelection = () => setSelection({ movieId: null, ids: new Set() });

    const toggleSelect = (screening) => {
        setSelection(prev => {
            const ids = prev.movieId === screening.movieId ? new Set(prev.ids) : new Set();
            if (ids.has(screening.id)) ids.delete(screening.id); else ids.add(screening.id);
            return { movieId: ids.size > 0 ? screening.movieId : null, ids };
        });
    };

    const setSectionSelection = (movieId, sectionIds, select) => {
        setSelection(prev => {
            const ids = prev.movieId === movieId ? new Set(prev.ids) : new Set();
            sectionIds.forEach(id => { if (select) ids.add(id); else ids.delete(id); });
            return { movieId: ids.size > 0 ? movieId : null, ids };
        });
    };

    const toggleSection = (key) => {
        setCollapsedSections(prev => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const toggleGroup = (movieId) => {
        setExpanded(prev => {
            const next = new Set(prev);
            if (next.has(movieId)) next.delete(movieId);
            else next.add(movieId);
            return next;
        });
    };

    const [screenings, setScreenings] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchScreenings = useCallback(async () => {
        setLoading(true);
        try {
            const data = await screeningService.getAllScreenings();
            setScreenings(data);
            return data;
        } catch (err) {
            console.error("Hiba a vetítések lekérésekor:", err);
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchScreenings();
    }, [fetchScreenings]);

    useEffect(() => {
        screeningService.getScreeningTypes().then(setScreeningTypes);
    }, []);

    const rooms = useMemo(() => {
        const map = new Map();
        screenings.forEach(s => { if (s.roomId != null) map.set(s.roomId, s.roomName); });
        return [...map.entries()]
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'hu'));
    }, [screenings]);

    const groups = useMemo(() => {
        const now = new Date();
        const term = searchTerm.trim().toLowerCase();
        const map = new Map();

        screenings.forEach(s => {
            if (!matchesSearch(s, term) || !matchesType(s, typeFilter) || !matchesRoom(s, roomFilter)) return;
            if (!map.has(s.movieId)) {
                map.set(s.movieId, {
                    movieId: s.movieId,
                    title: s.movieTitle,
                    showStatus: s.showStatus,
                    movieActive: s.movieActive,
                    upcoming: 0,
                    newestId: 0,
                    paidUpcoming: 0,
                    publishedUpcoming: 0,
                    draftUpcoming: 0,
                    items: [],
                    firstStart: null,
                    lastStart: null
                });
            }
            const g = map.get(s.movieId);
            const t = new Date(s.startTime).getTime();
            if (g.firstStart === null || t < g.firstStart) g.firstStart = t;
            if (g.lastStart === null || t > g.lastStart) g.lastStart = t;
            g.newestId = Math.max(g.newestId, s.id);
            const isPast = new Date(s.startTime) <= now;
            if (!isPast) {
                g.upcoming++;
                g.paidUpcoming += s.paidBookings || 0;
                if (s.isPublished) g.publishedUpcoming++;
                else g.draftUpcoming++;
            }

            const visible = timeFilter === 'all' || (timeFilter === 'past' ? isPast : !isPast);
            if (visible) g.items.push({ ...s, isPast });
        });

        return [...map.values()]
            .filter(g => g.items.length > 0)
            .map(g => ({
                ...g,
                allPast: g.upcoming === 0,
                items: timeFilter === 'past' ? [...g.items].reverse() : g.items
            }))
            .sort((a, b) => (a.allPast - b.allPast) || (b.newestId - a.newestId));
    }, [screenings, timeFilter, searchTerm, typeFilter, roomFilter]);

    const filteredScreenings = useMemo(() => {
        const now = new Date();
        const term = searchTerm.trim().toLowerCase();
        return screenings.filter(s => {
            if (!matchesSearch(s, term) || !matchesType(s, typeFilter) || !matchesRoom(s, roomFilter)) return false;
            const isPast = new Date(s.startTime) <= now;
            return timeFilter === 'all' || (timeFilter === 'past' ? isPast : !isPast);
        });
    }, [screenings, timeFilter, searchTerm, typeFilter, roomFilter]);

    const runBulk = async (action, ids, fallback) => {
        try {
            await action(ids);
            clearSelection();
            await fetchScreenings();
        } catch (err) {
            console.error(fallback, err);
            alert(errorText(err, fallback));
        }
    };

    const handlePublishSelected = (group, ids) => {
        const statusNote = group.showStatus !== 'NowShowing' ? ' A film Műsoron állapotba kerül.' : '';
        if (!window.confirm(`${ids.length} vetítés láthatóvá és foglalhatóvá válik a vendégek számára.${statusNote} Folytatod?`)) return;
        runBulk(screeningService.publishScreenings, ids, "Nem sikerült a publikálás.");
    };

    const handleUnpublishSelected = (group, ids) => {
        const lastNote = ids.length >= group.publishedUpcoming
            ? ' Ezzel a film összes publikált vetítése visszavonásra kerül, ezért a film Előkészítés állapotba kerül.'
            : '';
        if (!window.confirm(`${ids.length} vetítés visszakerül a nem publikáltak közé, a vendégek nem látják.${lastNote} Folytatod?`)) return;
        runBulk(screeningService.unpublishScreenings, ids, "Nem sikerült a visszavonás.");
    };

    const handleDeleteSelected = (ids) => {
        if (!window.confirm(`Biztosan törlöd a kijelölt ${ids.length} vetítést? Ez nem vonható vissza.`)) return;
        runBulk(screeningService.deleteScreenings, ids, "Nem sikerült a törlés.");
    };

    const handleUnpublishOne = async (screening, group) => {
        const lastNote = group.publishedUpcoming === 1
            ? ' Ez a film utolsó publikált vetítése, ezért a film Előkészítés állapotba kerül.'
            : '';
        if (!window.confirm(`A vetítés visszakerül a nem publikáltak közé, a vendégek nem látják.${lastNote} Folytatod?`)) return;
        try {
            await screeningService.unpublishScreening(screening.id);
            clearSelection();
            await fetchScreenings();
        } catch (err) {
            console.error("Hiba a visszavonás során:", err);
            alert(errorText(err, "Nem sikerült a visszavonás."));
        }
    };

    const [detailsScreening, setDetailsScreening] = useState(null);

    const openDetails = async (id) => {
        try {
            setDetailsScreening(await screeningService.getDetails(id));
        } catch (err) {
            console.error("Hiba az adatlap betöltésekor:", err);
            alert("Nem sikerült betölteni a vetítés adatlapját.");
        }
    };

    const reloadDetails = async (id) => {
        await fetchScreenings();
        try {
            setDetailsScreening(await screeningService.getDetails(id));
        } catch (err) {
            console.error(err);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Biztosan törlöd ezt a vetítést? Ez a művelet nem vonható vissza.")) return;

        try {
            await screeningService.deleteScreening(id);
            clearSelection();
            await fetchScreenings();
        } catch (err) {
            console.error("Hiba a törlés során:", err);
            alert(errorText(err, "Nem sikerült törölni a vetítést."));
        }
    };

    const handleSaveScreening = async (data, startTimes) => {
        try {
            const payloads = startTimes.map(startTime => ({ ...data, startTime }));

            let saved = 0;
            const failures = [];

            for (const payload of payloads) {
                try {
                    await screeningService.createScreening(payload);
                    saved++;
                } catch (err) {
                    failures.push(typeof err.response?.data === 'string'
                        ? err.response.data
                        : `${payload.startTime}: ismeretlen hiba`);
                }
            }

            const failuresText = failures.length > 0
                ? `\n\n${failures.length} kimaradt:\n${failures.slice(0, 5).join('\n')}${failures.length > 5 ? `\n... és még ${failures.length - 5} további` : ''}`
                : '';

            if (saved > 0) setIsModalOpen(false);
            await fetchScreenings();

            const publishNote = saved > 0
                ? '\n\nAz új vetítések még nem publikusak. A listában a film lenyitásával publikálhatod őket.'
                : '';

            alert(`${saved} vetítés rögzítve.${failuresText}${publishNote}`);

        } catch (err) {
            console.error("Generálási hiba:", err);
            alert("Hiba történt a generálás során!");
        }
    };
    const innerHeaderClass = "px-5 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest";

    const renderColumnHeader = (key) => (
        <tr key={`${key}-columns`} className="bg-slate-50/50 border-t border-slate-100">
            <th className={innerHeaderClass}>ID</th>
            <th className={`${innerHeaderClass} text-center`}>Terem</th>
            <th className={`${innerHeaderClass} text-center`}>Időpont</th>
            <th className={`${innerHeaderClass} text-center`}>Jegyár (Alap)</th>
            <th className={`${innerHeaderClass} text-right`}>Műveletek</th>
        </tr>
    );

    const filmHeaderClass = "p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest";

    const renderFilmHeader = (key) => (
        <tr key={key} className="bg-slate-50/50">
            <th className={filmHeaderClass}>Film</th>
            <th className={`${filmHeaderClass} text-center`}>Státusz</th>
            <th className={`${filmHeaderClass} text-center`}>Közelgő vetítések</th>
            <th className={`${filmHeaderClass} text-center`}>Nem publikált</th>
        </tr>
    );

    const renderSubHeader = (key, title, count, checkbox, actions) => (
        <tr key={key} onClick={() => toggleSubSection(key)} className="border-t border-slate-100 bg-white cursor-pointer hover:bg-slate-50/50 transition-all">
            <td colSpan="5" className="px-5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        {checkbox}
                        <h6 className="font-black text-[10px] uppercase tracking-[0.2em] text-slate-900">{title}</h6>
                        <span className={`inline-block w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-slate-900 transition-transform ${openSubSections.has(key) ? 'rotate-90' : ''}`}></span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{count} vetítés</span>
                    </div>
                    {actions}
                </div>
            </td>
        </tr>
    );

    const renderRow = (screening, group) => {
        const { start, movieEnd } = getTimes(screening);
        const hasBooking = (screening.paidBookings || 0) > 0;
        const lockedByBooking = screening.isPublished && hasBooking;
        return (
            <tr key={screening.id} onClick={() => openDetails(screening.id)} className={`hover:bg-slate-50/50 transition-all border-t border-slate-50 cursor-pointer ${screening.isPast ? 'opacity-50' : ''}`}>
                <td className="p-5">
                    <div className="flex items-center gap-3">
                        {!screening.isPast && (
                            <input
                                type="checkbox"
                                className={checkboxClass}
                                disabled={lockedByBooking}
                                title={lockedByBooking ? 'Erre a vetítésre már érkezett foglalás' : ''}
                                checked={selection.ids.has(screening.id)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleSelect(screening)}
                            />
                        )}
                        <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest">
                            #{screening.id}
                        </p>
                    </div>
                </td>

                <td className="p-5 text-center">
                    <span className="text-sm font-black text-slate-900 uppercase">{screening.roomName}</span>
                </td>

                <td className="p-5 text-center">
                    <div className="flex flex-col items-center gap-1.5">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-slate-900">{formatTime(start)}</span>
                            <span className="text-slate-300">-</span>
                            <span className="text-sm font-black text-blue-600">{formatTime(movieEnd)}</span>
                        </div>
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">
                            {start.toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' })}
                        </span>
                    </div>
                </td>

                <td className="p-5 text-center">
                    <span className="text-sm font-black text-emerald-600">
                        {screening.basePrice.toLocaleString('hu-HU')} Ft
                    </span>
                </td>

                <td className="p-5 text-right">
                    {!screening.isPast && (screening.isPublished ? (
                        <button
                            type="button"
                            disabled={hasBooking}
                            title={hasBooking ? 'Erre a vetítésre már érkezett foglalás' : ''}
                            onClick={(e) => { e.stopPropagation(); handleUnpublishOne(screening, group); }}
                            className={outlineBtn}
                        >
                            Visszavonás
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleDelete(screening.id); }}
                            className={dangerBtn}
                        >
                            Törlés
                        </button>
                    ))}
                </td>
            </tr>
        );
    };

    const renderSections = (group) => {
        const drafts = group.items.filter(s => !s.isPublished);
        const published = group.items.filter(s => s.isPublished);
        const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
        const draftKey = `draft-${group.movieId}`;
        const publishedKey = `published-${group.movieId}`;

        const selectableDrafts = drafts.filter(s => !s.isPast).map(s => s.id);
        const selectablePublished = published.filter(s => !s.isPast && (s.paidBookings || 0) === 0).map(s => s.id);
        const pick = (ids) => selection.movieId === group.movieId ? ids.filter(id => selection.ids.has(id)) : [];
        const selectedDrafts = pick(selectableDrafts);
        const selectedPublished = pick(selectablePublished);

        const sectionCheckbox = (selectable, selected) => (
            <input
                type="checkbox"
                className={checkboxClass}
                title="Mind kijelölése"
                disabled={selectable.length === 0}
                checked={selectable.length > 0 && selected.length === selectable.length}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setSectionSelection(group.movieId, selectable, e.target.checked)}
            />
        );

        return (
            <>
                {drafts.length > 0 && renderSubHeader(draftKey, 'Nem publikált vetítések', drafts.length,
                    sectionCheckbox(selectableDrafts, selectedDrafts), (
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            disabled={selectedDrafts.length === 0}
                            onClick={stop(() => handleDeleteSelected(selectedDrafts))}
                            className={dangerBtn}
                        >
                            Kijelöltek törlése ({selectedDrafts.length})
                        </button>
                        <button
                            type="button"
                            disabled={!group.movieActive || selectedDrafts.length === 0}
                            title={!group.movieActive ? 'Előbb aktiváld a filmet' : ''}
                            onClick={stop(() => handlePublishSelected(group, selectedDrafts))}
                            className={primaryBtn}
                        >
                            Kijelöltek publikálása ({selectedDrafts.length})
                        </button>
                    </div>
                ))}
                {openSubSections.has(draftKey) && renderColumnHeader(draftKey)}
                {openSubSections.has(draftKey) && drafts.map(screening => renderRow(screening, group))}

                {published.length > 0 && renderSubHeader(publishedKey, 'Publikált vetítések', published.length,
                    sectionCheckbox(selectablePublished, selectedPublished), (
                    <button
                        type="button"
                        disabled={selectedPublished.length === 0}
                        onClick={stop(() => handleUnpublishSelected(group, selectedPublished))}
                        className={outlineBtn}
                    >
                        Kijelöltek visszavonása ({selectedPublished.length})
                    </button>
                ))}
                {openSubSections.has(publishedKey) && renderColumnHeader(publishedKey)}
                {openSubSections.has(publishedKey) && published.map(screening => renderRow(screening, group))}
            </>
        );
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Vetítések</h1>
                    <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black py-3 px-6 rounded-xl transition-all shadow-lg text-[10px] tracking-widest uppercase active:scale-95"
                >
                    + Új vetítés rögzítése
                </button>
            </header>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-8 border-b border-slate-50 bg-slate-50/30 space-y-6">
                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Nézet</label>
                            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                <button type="button"
                                    onClick={() => setViewMode('list')}
                                    className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${viewMode === 'list' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                    Lista nézet
                                </button>
                                <button type="button"
                                    onClick={() => setViewMode('calendar')}
                                    className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${viewMode === 'calendar' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                    Naptár nézet
                                </button>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1 md:ml-0 md:mr-1 md:text-right">Szűrés</label>
                            <div className="flex flex-wrap items-center gap-3 md:justify-end">
                                <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                    {[['all', 'Minden típus'], ...screeningTypes.map(t => [t.id, t.typeName])].map(([value, label]) => (
                                        <button key={value} type="button"
                                            onClick={() => { setTypeFilter(value); clearSelection(); }}
                                            className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${typeFilter === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                            {label}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                    {[['all', 'Összes'], ['upcoming', 'Aktuális'], ['past', 'Lejárt']].map(([value, label]) => (
                                        <button key={value} type="button"
                                            onClick={() => { setTimeFilter(value); clearSelection(); }}
                                            className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${timeFilter === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <div className="relative group flex-1 min-w-[16rem] max-w-md transition-all space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Keresés</label>
                            <input
                                type="text"
                                placeholder="ID, FILMCÍM"
                                className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                                value={searchTerm}
                                onChange={(e) => { setSearchTerm(e.target.value); clearSelection(); }}
                            />
                        </div>

                        <div className="w-64 space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1 md:ml-0 md:mr-1 md:text-right">Terem</label>
                            <select
                                className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase shadow-sm cursor-pointer"
                                value={roomFilter}
                                onChange={(e) => { setRoomFilter(e.target.value); clearSelection(); }}
                            >
                                <option value="all">Minden terem</option>
                                {rooms.map(r => <option key={r.id} value={String(r.id)}>{r.name}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                {viewMode === 'list' ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse table-fixed">
                            <colgroup>
                                <col />
                                <col className="w-48" />
                                <col className="w-48" />
                                <col className="w-44" />
                            </colgroup>
                            {timeFilter !== 'all' && (
                                <thead>
                                    {renderFilmHeader('films-header')}
                                </thead>
                            )}
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan="4" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                                            Adatok szinkronizálása...
                                        </td>
                                    </tr>
                                ) : groups.length > 0 ? (
                                    groups.map((group, index) => {
                                        const [badgeLabel, badgeColor] = STATUS_BADGE[group.movieActive ? group.showStatus : 'inactive'] || STATUS_BADGE.Draft;
                                        const isOpen = expanded.has(group.movieId);
                                        const pastOnly = timeFilter === 'past' || group.allPast;
                                        const showAll = timeFilter === 'all';
                                        const prev = groups[index - 1];
                                        const firstGroup = index === 0;
                                        const startsPast = showAll && group.allPast && (firstGroup || !prev.allPast);
                                        const startsActive = showAll && !group.allPast && firstGroup;
                                        const sectionKey = group.allPast ? 'past' : 'active';
                                        const sectionHidden = showAll && collapsedSections.has(sectionKey);
                                        return (
                                            <Fragment key={group.movieId}>
                                                {(startsActive || startsPast) && (
                                                    <tr>
                                                        <td colSpan="4" className="px-5 pt-6 pb-3 bg-white">
                                                            <button type="button" onClick={() => toggleSection(sectionKey)}
                                                                className="w-full flex items-center gap-4 text-left">
                                                                <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">
                                                                    {startsPast ? 'Lejárt vetítések' : 'Aktuális vetítések'}
                                                                </h3>
                                                                <span className={`inline-block w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-slate-900 transition-transform ${sectionHidden ? '' : 'rotate-90'}`}></span>
                                                                <div className="h-px flex-1 bg-slate-100"></div>
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )}
                                                {(startsActive || startsPast) && !sectionHidden && renderFilmHeader(`${sectionKey}-header`)}
                                                {!sectionHidden && (
                                                    <tr
                                                        onClick={() => toggleGroup(group.movieId)}
                                                        className="bg-slate-50/70 border-t border-slate-100 cursor-pointer hover:bg-slate-100/70 transition-all"
                                                    >
                                                        <td className="px-5 py-4">
                                                            <div className="flex items-center gap-3">
                                                                <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter">{group.title}</h5>
                                                                <span className={`shrink-0 inline-block w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-slate-900 transition-transform ${isOpen ? 'rotate-90' : ''}`}></span>
                                                            </div>
                                                        </td>

                                                        <td className="px-5 py-4 text-center">
                                                            <div className="flex flex-col items-center gap-1">
                                                                <span className={`text-[9px] font-black uppercase tracking-widest ${badgeColor}`}>
                                                                    {badgeLabel}
                                                                </span>
                                                                {!pastOnly && !group.movieActive && (
                                                                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Előbb aktiváld a filmet</span>
                                                                )}
                                                            </div>
                                                        </td>

                                                        <td className="px-5 py-4 text-center">
                                                            {!pastOnly && group.upcoming > 0 ? (
                                                                <span className="text-sm font-black text-slate-900">{group.upcoming}</span>
                                                            ) : (
                                                                <span className="text-sm font-black text-slate-300">–</span>
                                                            )}
                                                        </td>

                                                        <td className="px-5 py-4 text-center">
                                                            {!pastOnly && group.draftUpcoming > 0 ? (
                                                                <span className="text-sm font-black text-slate-900">{group.draftUpcoming}</span>
                                                            ) : (
                                                                <span className="text-sm font-black text-slate-300">–</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                )}

                                                {!sectionHidden && isOpen && (
                                                    <tr>
                                                        <td colSpan="4" className="p-0 pl-10 bg-white">
                                                            <table className="w-full text-left border-collapse table-fixed">
                                                                <colgroup>
                                                                    <col className="w-[12%]" />
                                                                    <col className="w-[14%]" />
                                                                    <col className="w-[22%]" />
                                                                    <col className="w-[16%]" />
                                                                    <col />
                                                                </colgroup>
                                                                <tbody>
                                                                    {pastOnly ? (
                                                                        <>
                                                                            {renderColumnHeader(`past-${group.movieId}`)}
                                                                            {group.items.map(screening => renderRow(screening, group))}
                                                                        </>
                                                                    ) : renderSections(group)}
                                                                </tbody>
                                                            </table>
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="4" className="py-20 text-center">
                                            <p className="text-slate-400 font-bold tracking-widest uppercase text-[10px] italic">
                                                {searchTerm.trim() ? 'Nincs a keresésnek megfelelő vetítés' : typeFilter !== 'all' || roomFilter !== 'all' ? 'Nincs a szűrésnek megfelelő vetítés' : timeFilter === 'upcoming' ? 'Nincs közelgő vetítés' : timeFilter === 'past' ? 'Nincs lejárt vetítés' : 'Nincs rögzített vetítés az adatbázisban'}
                                            </p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                ) : loading ? (
                    <div className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                        Adatok szinkronizálása...
                    </div>
                ) : (
                    <ScreeningCalendar screenings={filteredScreenings} hideRoomFilter onSelect={openDetails} />
                )}
            </div>

            {isModalOpen && (
                <ScreeningModal
                    isOpen={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    onSave={handleSaveScreening}
                    existingScreenings={screenings}
                />
            )}

            <ScreeningDetailsModal
                screening={detailsScreening}
                onClose={() => setDetailsScreening(null)}
                onReload={reloadDetails}
            />
        </div>
    );
}

export default ScreeningPage;