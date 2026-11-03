import { Fragment, useState, useEffect, useCallback, useMemo } from 'react';
import ScreeningModal from '../../components/Admin/ScreeningModal';
import ScreeningCalendar from '../../components/Admin/ScreeningCalendar';
import screeningService from '../../services/screeningService';
import movieService from '../../services/movieService';
import ScreeningDetailsModal from '../../components/Admin/ScreeningDetailsModal';

const STATUS_BADGE = {
    inactive: ['Inaktív', 'bg-slate-100 text-slate-500 border-slate-200'],
    Draft: ['Előkészítés', 'bg-blue-50 text-blue-600 border-blue-100'],
    ComingSoon: ['Hamarosan', 'bg-amber-50 text-amber-600 border-amber-100'],
    NowShowing: ['Műsoron', 'bg-emerald-50 text-emerald-600 border-emerald-100'],
};

const formatTime = (date) =>
    date.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

const formatDay = (ms) =>
    new Date(ms).toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' });

const formatRange = (from, to) =>
    formatDay(from) === formatDay(to) ? formatDay(from) : `${formatDay(from)} – ${formatDay(to)}`;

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

    const [expanded, setExpanded] = useState(() => new Set());

    const [collapsedSections, setCollapsedSections] = useState(() => new Set());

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

    const groups = useMemo(() => {
        const now = new Date();
        const term = searchTerm.trim().toLowerCase();
        const map = new Map();

        screenings.forEach(s => {
            if (term && !(s.movieTitle || '').toLowerCase().includes(term)) return;
            if (!map.has(s.movieId)) {
                map.set(s.movieId, {
                    movieId: s.movieId,
                    title: s.movieTitle,
                    showStatus: s.showStatus,
                    movieActive: s.movieActive,
                    upcoming: 0,
                    newestId: 0,
                    paidUpcoming: 0,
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
    }, [screenings, timeFilter, searchTerm]);

    const filteredScreenings = useMemo(() => {
        const now = new Date();
        const term = searchTerm.trim().toLowerCase();
        return screenings.filter(s => {
            if (term && !(s.movieTitle || '').toLowerCase().includes(term)) return false;
            const isPast = new Date(s.startTime) <= now;
            return timeFilter === 'all' || (timeFilter === 'past' ? isPast : !isPast);
        });
    }, [screenings, timeFilter, searchTerm]);

    const handlePublish = async (group) => {
        if (!window.confirm(`A(z) ${group.title} film ${group.upcoming} jövőbeli vetítése láthatóvá és foglalhatóvá válik a vendégek számára. Folytatod?`)) return;
        try {
            await movieService.setMovieStatus(group.movieId, true, 'NowShowing');
            await fetchScreenings();
        } catch (err) {
            console.error("Hiba a publikálás során:", err);
            alert("Nem sikerült a publikálás.");
        }
    };

    const handleUnpublish = async (group) => {
        if (!window.confirm(`A(z) ${group.title} film visszakerül Előkészítésbe: a vendégek nem látják a vetítéseket, új foglalás nem indulhat. A meglévő jegyek érvényesek maradnak. Folytatod?`)) return;
        try {
            await movieService.setMovieStatus(group.movieId, true, 'Draft');
            await fetchScreenings();
        } catch (err) {
            console.error("Hiba a visszavonás során:", err);
            alert("Nem sikerült a visszavonás.");
        }
    };

    const handleDeleteAll = async (group) => {
        if (!window.confirm(`Biztosan törlöd a(z) ${group.title} film összes vetítését? Ez nem vonható vissza.`)) return;
        try {
            const result = await screeningService.deleteByMovie(group.movieId);
            await fetchScreenings();
            if (result.skipped > 0) alert(`${result.deleted} vetítés törölve, ${result.skipped} foglalás miatt megmaradt.`);
        } catch (err) {
            alert(typeof err.response?.data === 'string' ? err.response.data : "Nem sikerült a törlés.");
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
            await fetchScreenings();
        } catch (err) {
            console.error("Hiba a törlés során:", err);
            alert("Nem sikerült törölni a vetítést.");
        }
    };

    const handleSaveScreening = async (data) => {
        try {
            const payloads = [];

            const toLocalISOString = (date) => {
                const pad = (num) => String(num).padStart(2, '0');
                return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
            };

            if (data.mode === 'single') {
                payloads.push({ ...data, startTime: data.singleDateTime });
            }
            else if (data.mode === 'series') {
                const start = new Date(data.startDate);
                const end = new Date(data.endDate);
                let current = new Date(start);

                while (current <= end) {
                    if (data.selectedDays.includes(current.getDay())) {
                        data.times.forEach(timeStr => {
                            const [h, m] = timeStr.split(':');
                            const d = new Date(current);
                            d.setHours(parseInt(h), parseInt(m), 0);
                            payloads.push({ ...data, startTime: toLocalISOString(d) });
                        });
                    }
                    current.setDate(current.getDate() + 1);
                }
            }
            else if (data.mode === 'special') {
                const start = new Date(data.startDate);
                const end = new Date(data.endDate);
                let current = new Date(start);

                while (current <= end) {
                    const dayIdx = current.getDay();
                    const timesForThisDay = data.daySpecificTimes[dayIdx] || [];

                    timesForThisDay.forEach(timeStr => {
                        const [h, m] = timeStr.split(':');
                        const d = new Date(current);
                        d.setHours(parseInt(h), parseInt(m), 0);
                        payloads.push({ ...data, startTime: toLocalISOString(d) });
                    });
                    current.setDate(current.getDate() + 1);
                }
            }

            if (payloads.length === 0) return alert("Nincs generálható vetítés!");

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
            const updated = await fetchScreenings();

            const status = updated.find(s => s.movieId === Number(payloads[0].movieId))?.showStatus;
            const publishNote = saved > 0 && status !== 'NowShowing'
                ? '\n\nA film még nem Műsoron állapotú, ezért a vetítések nem publikusak. Publikáld a listában.'
                : '';

            alert(`${saved} vetítés rögzítve.${failuresText}${publishNote}`);

        } catch (err) {
            console.error("Generálási hiba:", err);
            alert("Hiba történt a generálás során!");
        }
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
                <div className="p-6 border-b border-slate-50 bg-slate-50/50 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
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

                        <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                            {[['all', 'Összes'], ['upcoming', 'Aktuális'], ['past', 'Lejárt']].map(([value, label]) => (
                                <button key={value} type="button"
                                    onClick={() => setTimeFilter(value)}
                                    className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${timeFilter === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="relative group max-w-md transition-all">
                        <input
                            type="text"
                            placeholder="KERESÉS FILMCÍM ALAPJÁN..."
                            className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                {viewMode === 'list' ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50/50">
                                <tr>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Vetítés</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Terem</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Időpont</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Jegyár (Alap)</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Műveletek</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan="5" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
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
                                                        <td colSpan="5" className="px-5 pt-6 pb-3 bg-white">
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
                                                {!sectionHidden && (
                                                    <>
                                                        <tr
                                                            onClick={() => toggleGroup(group.movieId)}
                                                            className="bg-slate-50/70 border-t border-slate-100 cursor-pointer hover:bg-slate-100/70 transition-all"
                                                        >
                                                            <td colSpan="5" className="px-5 py-4">
                                                                <div className="flex flex-wrap items-center justify-between gap-4">
                                                                    <div className="flex flex-wrap items-center gap-3">
                                                                        <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter">{group.title}</h5>
                                                                        <span className={`inline-block w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-slate-900 transition-transform ${isOpen ? 'rotate-90' : ''}`}></span>
                                                                        <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${badgeColor}`}>
                                                                            {badgeLabel}
                                                                        </span>
                                                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                                                                            {group.items.length} vetítés
                                                                            {pastOnly
                                                                                ? ` • ${formatRange(group.firstStart, group.lastStart)}`
                                                                                : ` • ${group.upcoming} közelgő`}
                                                                        </span>
                                                                        {!pastOnly && group.movieActive && group.showStatus !== 'NowShowing' && (
                                                                            <span className="text-[9px] font-bold text-amber-500 uppercase tracking-wider">Nem publikus</span>
                                                                        )}
                                                                    </div>

                                                                    {!pastOnly && (
                                                                        !group.movieActive ? (
                                                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Előbb aktiváld a filmet</span>
                                                                        ) : (
                                                                            <div className="flex items-center gap-3">
                                                                                <button
                                                                                    type="button"
                                                                                    disabled={group.showStatus === 'NowShowing'}
                                                                                    title={group.showStatus === 'NowShowing' ? 'Publikált film vetítései nem törölhetők' : 'A film összes vetítésének törlése'}
                                                                                    onClick={(e) => { e.stopPropagation(); handleDeleteAll(group); }}
                                                                                    className="bg-white border-2 border-slate-100 hover:border-red-500 text-slate-400 hover:text-red-500 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-slate-100 disabled:hover:text-slate-400"
                                                                                >
                                                                                    Összes törlése
                                                                                </button>

                                                                                {group.showStatus === 'NowShowing' ? (
                                                                                    <button
                                                                                        type="button"
                                                                                        disabled={group.paidUpcoming > 0}
                                                                                        title={group.paidUpcoming > 0 ? 'Már érkezett foglalás, nem vonható vissza' : ''}
                                                                                        onClick={(e) => { e.stopPropagation(); handleUnpublish(group); }}
                                                                                        className="bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-400 hover:text-blue-600 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-slate-100 disabled:hover:text-slate-400"
                                                                                    >
                                                                                        Visszavonás
                                                                                    </button>
                                                                                ) : (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={(e) => { e.stopPropagation(); handlePublish(group); }}
                                                                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-lg shadow-blue-200 active:scale-95"
                                                                                    >
                                                                                        Publikálás
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        )
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    </>
                                                )}


                                                {!sectionHidden && isOpen && group.items.map(screening => {
                                                    const { start, movieEnd, } = getTimes(screening);
                                                    return (
                                                        <tr key={screening.id} onClick={() => openDetails(screening.id)} className={`hover:bg-slate-50/50 transition-all border-t border-slate-50 cursor-pointer ${screening.isPast ? 'opacity-50' : ''}`}>
                                                            <td className="p-5">
                                                                <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest">
                                                                    VETÍTÉS ID: #{screening.id}
                                                                </p>
                                                            </td>

                                                            <td className="p-5 text-center">
                                                                <div className="inline-flex items-center bg-slate-100 px-3 py-1.5 rounded-xl">
                                                                    <span className="text-[10px] font-black text-slate-700 uppercase">{screening.roomName}</span>
                                                                </div>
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
                                                                {!screening.isPast && (
                                                                    <button
                                                                        disabled={group.showStatus === 'NowShowing'}
                                                                        title={group.showStatus === 'NowShowing' ? 'Publikált film vetítése nem törölhető' : ''}
                                                                        onClick={(e) => { e.stopPropagation(); handleDelete(screening.id); }}
                                                                        className="bg-white border-2 border-slate-100 hover:border-red-500 text-slate-400 hover:text-red-500 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-slate-100 disabled:hover:text-slate-400"
                                                                    >
                                                                        Törlés
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </Fragment>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="5" className="py-20 text-center">
                                            <p className="text-slate-400 font-bold tracking-widest uppercase text-[10px] italic">
                                                {searchTerm.trim() ? 'Nincs a keresésnek megfelelő vetítés' : timeFilter === 'upcoming' ? 'Nincs közelgő vetítés' : timeFilter === 'past' ? 'Nincs lejárt vetítés' : 'Nincs rögzített vetítés az adatbázisban'}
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
                    <ScreeningCalendar screenings={filteredScreenings} onSelect={openDetails} />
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