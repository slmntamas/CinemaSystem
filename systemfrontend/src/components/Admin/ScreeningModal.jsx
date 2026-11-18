import { useState, useEffect, useMemo, useRef } from 'react';
import movieService from '../../services/movieService';
import roomService from '../../services/roomService';
import screeningService from '../../services/screeningService';
import ScreeningCalendar from './ScreeningCalendar';

const MAX_PREVIEW = 300;

const getInitialFormData = () => ({
    movieId: '',
    roomId: '',
    basePrice: '',
    screeningTypeId: '',
    audioLanguageId: '',
    subtitleLanguageId: '',
    mode: 'single',
    singleDateTime: '',
    startDate: '',
    endDate: '',
    selectedDays: [],
    times: ['18:00'],
    daySpecificTimes: {
        0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: []
    }
});

const Triangle = ({ open }) => (
    <span className={`inline-block w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-slate-900 transition-transform ${open ? 'rotate-90' : ''}`}></span>
);

// A megadott mód szerint az összes generált kezdési időpont
const buildStarts = (data, limit = MAX_PREVIEW) => {
    const starts = [];
    const parseDay = (s) => {
        const [y, m, d] = s.split('-').map(Number);
        return new Date(y, m - 1, d);
    };
    const at = (day, timeStr) => {
        const [h, m] = timeStr.split(':').map(Number);
        const d = new Date(day);
        d.setHours(h, m, 0, 0);
        return d;
    };

    if (data.mode === 'single') {
        if (data.singleDateTime) {
            const d = new Date(data.singleDateTime);
            if (!isNaN(d.getTime())) starts.push(d);
        }
        return starts;
    }

    if (!data.startDate || !data.endDate) return starts;
    const end = parseDay(data.endDate);
    const current = parseDay(data.startDate);

    while (current <= end && starts.length < limit) {
        const times = data.mode === 'series'
            ? (data.selectedDays.includes(current.getDay()) ? data.times : [])
            : (data.daySpecificTimes[current.getDay()] || []);
        times.filter(Boolean).forEach(t => starts.push(at(current, t)));
        current.setDate(current.getDate() + 1);
    }
    return starts;
};
const toLocalISOString = (date) => {
    const pad = (num) => String(num).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
};

function ScreeningModal({ isOpen, onClose, onSave, existingScreenings = [] }) {
    const [movies, setMovies] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [screeningTypes, setScreeningTypes] = useState([]);
    const [languages, setLanguages] = useState([]);
    const [detailsOpen, setDetailsOpen] = useState(true);
    const [calendarOpen, setCalendarOpen] = useState(false);

    const [formData, setFormData] = useState(getInitialFormData);
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);

    useEffect(() => {
        if (isOpen) {
            const fetchData = async () => {
                try {
                    const [movieList, roomList, typesList, langsList, defaultBasePrice] = await Promise.all([
                        movieService.getAllMovies(),
                        roomService.getAllRooms(),
                        screeningService.getScreeningTypes(),
                        screeningService.getLanguages(),
                        screeningService.getDefaultBasePrice()
                    ]);
                    setMovies(movieList.filter(m => m.isActive));
                    setRooms(roomList.filter(r => r.isActive));
                    setScreeningTypes(typesList);
                    setLanguages(langsList);

                    if (typesList.length > 0) {
                        setFormData(prev => ({ ...prev, screeningTypeId: typesList[0].id }));
                    }

                    if (langsList.length > 0) {
                        setFormData(prev => ({ ...prev, audioLanguageId: langsList[0].id }));
                    }
                    if (defaultBasePrice !== null) {
                        setFormData(prev => ({ ...prev, basePrice: defaultBasePrice }));
                    }
                } catch (err) {
                    console.error("Hiba az adatok betöltésekor:", err);
                }
            };
            fetchData();
        }
    }, [isOpen]);

    const selectedMovie = movies.find(m => String(m.id) === String(formData.movieId));
    const schedulableMovies = movies.filter(m => (m.missingRequiredFields?.length || 0) === 0);
    const selectedRoom = rooms.find(r => String(r.id) === String(formData.roomId));

    // Az új vetítések előnézete és az ütközések (tájékoztató, a szerver a döntő)
    const preview = useMemo(() => {
        if (!selectedMovie || !selectedRoom) return [];

        const duration = selectedMovie.durationMinutes || 0;
        const cleanup = selectedRoom.defaultCleanupTime
            ?? selectedRoom.cleanupMinutes
            ?? existingScreenings.find(s => s.roomId === selectedRoom.id)?.cleanupMinutes
            ?? 0;

        const existing = existingScreenings
            .filter(s => s.roomId === selectedRoom.id)
            .map(s => {
                const start = new Date(s.startTime).getTime();
                return { start, end: start + ((s.durationMinutes || 0) + (s.cleanupMinutes || 0)) * 60000 };
            });

        const items = buildStarts(formData).map((d, i) => {
            const start = d.getTime();
            const movieEnd = start + duration * 60000;
            const cleanEnd = movieEnd + cleanup * 60000;
            return {
                id: `new-${i}`,
                title: selectedMovie.title,
                roomName: selectedRoom.roomName,
                start, movieEnd, cleanEnd,
                conflict: existing.some(e => start < e.end && cleanEnd > e.start)
            };
        });

        // Az előnézeti vetítések egymással is ütközhetnek
        items.forEach((a, i) => {
            if (items.some((b, j) => i !== j && a.start < b.cleanEnd && a.cleanEnd > b.start)) a.conflict = true;
        });

        return items;
    }, [selectedMovie, selectedRoom, formData, existingScreenings]);

    const conflictCount = preview.filter(p => p.conflict).length;
    const focusDate = formData.mode === 'single'
        ? formData.singleDateTime?.slice(0, 10)
        : formData.startDate;

    const handleRoomChange = (roomId) => {
        setFormData({ ...formData, roomId });
    };

    const addTime = () => setFormData({ ...formData, times: [...formData.times, '20:00'] });
    const removeTime = (index) => setFormData({ ...formData, times: formData.times.filter((_, i) => i !== index) });
    const updateTime = (index, val) => {
        const newTimes = [...formData.times];
        newTimes[index] = val;
        setFormData({ ...formData, times: newTimes });
    };

    const addTimeSpecial = (dayIdx) => {
        const newDayTimes = { ...formData.daySpecificTimes };
        newDayTimes[dayIdx] = [...newDayTimes[dayIdx], '18:00'];
        setFormData({ ...formData, daySpecificTimes: newDayTimes });
    };

    const removeTimeSpecial = (dayIdx, timeIdx) => {
        const newDayTimes = { ...formData.daySpecificTimes };
        newDayTimes[dayIdx] = newDayTimes[dayIdx].filter((_, i) => i !== timeIdx);
        setFormData({ ...formData, daySpecificTimes: newDayTimes });
    };

    const updateTimeSpecial = (dayIdx, timeIdx, val) => {
        const newDayTimes = { ...formData.daySpecificTimes };
        newDayTimes[dayIdx][timeIdx] = val;
        setFormData({ ...formData, daySpecificTimes: newDayTimes });
    };

    const handleClose = () => {
        if (!savingRef.current) onClose();
    };

    const handleSubmit = async () => {
        if (savingRef.current) return;

        if (formData.basePrice === '' || Number(formData.basePrice) < 0) {
            alert('Add meg a vetítés alapárát.');
            return;
        }
        const starts = buildStarts(formData, MAX_PREVIEW + 1);
        if (starts.length === 0) {
            alert('Nincs generálható vetítés!');
            return;
        }
        if (starts.length > MAX_PREVIEW) {
            alert(`Egyszerre legfeljebb ${MAX_PREVIEW} vetítés generálható. Szűkítsd az intervallumot!`);
            return;
        }
        const now = new Date();
        const pastCount = starts.filter(d => d <= now).length;
        if (pastCount > 0) {
            alert(`${pastCount} időpont a múltban van, ezért most egyik sem kerül rögzítésre.\n\nMódosítsd az időpontokat, majd próbáld újra.`);
            return;
        }
        if (conflictCount > 0) {
            const lines = preview
                .filter(p => p.conflict)
                .slice(0, 8)
                .map(p => `• ${new Date(p.start).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`)
                .join('\n');
            const more = conflictCount > 8 ? `\n... és még ${conflictCount - 8} további` : '';

            alert(`${conflictCount} vetítés ütközik, ezért most egyik sem kerül rögzítésre.\n\nÜtköző időpontok:\n${lines}${more}\n\nMódosítsd az időpontokat, majd próbáld újra.`);

            setCalendarOpen(true);
            return;
        }

        savingRef.current = true;
        setSaving(true);
        try {
            await onSave(formData, starts.map(toLocalISOString));
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[120] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={handleClose}></div>

            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <div className="relative bg-white w-full max-w-4xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200">

                    {/* FEJLÉC */}
                    <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center gap-4">
                        <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Vetítés ütemezése</h2>
                        <button onClick={handleClose}
                            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl">✕</button>
                    </div>

                    {/* NAPTÁR (lenyitható) */}
                    <div className="border-b border-slate-100">
                        <button type="button" onClick={() => setCalendarOpen(o => !o)}
                            className="w-full flex flex-wrap items-center gap-4 px-8 py-4 hover:bg-slate-50/60 transition-all text-left">
                            <span className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">Naptár megtekintése</span>
                            <Triangle open={calendarOpen} />
                            {preview.length > 0 && (
                                <span className={`text-[10px] font-black uppercase tracking-wider ${conflictCount > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                                    {preview.length} új vetítés{conflictCount > 0 ? `, ebből ${conflictCount} ütközik` : ', nincs ütközés'}
                                </span>
                            )}
                        </button>

                        {calendarOpen && (
                            <ScreeningCalendar
                                compact
                                screenings={existingScreenings}
                                room={selectedRoom?.roomName}
                                focusDate={focusDate}
                                previewItems={preview}
                            />
                        )}
                    </div>

                    <div className="p-8 space-y-8">

                        {/* VETÍTÉS ADATAI */}
                        <section className="space-y-6">
                            <button type="button" onClick={() => setDetailsOpen(o => !o)}
                                className="w-full flex items-center gap-4 text-left">
                                <h3 className="font-black text-xs uppercase tracking-widest text-slate-400">Vetítés adatai</h3>
                                <Triangle open={detailsOpen} />
                                {!detailsOpen && (
                                    <span className="text-[10px] font-black text-slate-700 uppercase tracking-wider truncate">
                                        {selectedMovie?.title || 'Nincs film'} • {selectedRoom?.roomName || 'Nincs terem'} • {Number(formData.basePrice || 0).toLocaleString('hu-HU')} Ft
                                    </span>
                                )}
                                <div className="h-px flex-1 bg-slate-100"></div>
                            </button>

                            {detailsOpen && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="md:col-span-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Film</label>
                                        <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 transition-all text-slate-900"
                                            value={formData.movieId} onChange={(e) => setFormData({ ...formData, movieId: e.target.value })}>
                                            <option value="">Válassz filmet...</option>
                                            {schedulableMovies.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                                        </select>
                                        {movies.length > schedulableMovies.length && (
                                            <p className="text-[10px] font-bold text-slate-400 mt-2">
                                                {movies.length - schedulableMovies.length} aktív film hiányos adatai miatt nem választható. A hiányzó adatokat a filmek listájában látod.
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Terem</label>
                                        <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900"
                                            value={formData.roomId} onChange={(e) => handleRoomChange(e.target.value)}>
                                            <option value="">Válassz termet...</option>
                                            {rooms.map(r => <option key={r.id} value={r.id}>{r.roomName}</option>)}
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Alapár (Ft)</label>
                                            <input type="number" className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold text-slate-900"
                                                value={formData.basePrice} onChange={(e) => setFormData({ ...formData, basePrice: e.target.value })} />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Vetítés típusa</label>
                                            <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900 uppercase"
                                                value={formData.screeningTypeId} onChange={(e) => setFormData({ ...formData, screeningTypeId: parseInt(e.target.value) })}>
                                                {screeningTypes.map(st => (
                                                    <option key={st.id} value={st.id}>
                                                        {st.typeName} – {st.multiplier}x
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Hang nyelve</label>
                                        <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900"
                                            value={formData.audioLanguageId} onChange={(e) => setFormData({ ...formData, audioLanguageId: e.target.value })}>
                                            {languages.map(l => <option key={l.id} value={l.id}>{l.name} – {l.isoCode}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Felirat</label>
                                        <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900"
                                            value={formData.subtitleLanguageId} onChange={(e) => setFormData({ ...formData, subtitleLanguageId: e.target.value })}>
                                            <option value="">Nincs felirat</option>
                                            {languages.map(l => <option key={l.id} value={l.id}>{l.name} – {l.isoCode}</option>)}
                                        </select>
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* IDŐPONTOK */}
                        <section className="space-y-6 pt-4 border-t border-slate-100">
                            <div className="flex items-center gap-4">
                                <h3 className="font-black text-xs uppercase tracking-widest text-slate-400">Időpontok és ütemezés</h3>
                                <div className="h-px flex-1 bg-slate-100"></div>
                            </div>

                            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit mx-auto md:mx-0 overflow-x-auto">
                                {[['single', 'Egyszeri'], ['series', 'Sorozat (Fix)'], ['special', 'Ütemterv (Egyedi)']].map(([value, label]) => (
                                    <button key={value} type="button"
                                        onClick={() => setFormData({ ...formData, mode: value })}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all whitespace-nowrap ${formData.mode === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}>
                                        {label}
                                    </button>
                                ))}
                            </div>

                            <div className="mt-6">

                                {formData.mode === 'single' && (
                                    <div className="animate-in fade-in zoom-in-95 duration-200">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Dátum és idő</label>
                                        <input type="datetime-local" className="w-full md:w-1/2 bg-blue-50 border-2 border-blue-100 rounded-2xl p-4 text-sm font-bold text-blue-900 outline-none focus:border-blue-500"
                                            value={formData.singleDateTime} onChange={(e) => setFormData({ ...formData, singleDateTime: e.target.value })} />
                                    </div>
                                )}

                                {formData.mode === 'series' && (
                                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                                        <div className="grid grid-cols-2 gap-4 text-left">
                                            <div>
                                                <label className="text-[10px] font-black text-slate-400 uppercase mb-2 block">Ettől</label>
                                                <input type="date" className="w-full bg-slate-50 border-none rounded-xl p-3 text-sm font-bold text-slate-900"
                                                    value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-black text-slate-400 uppercase mb-2 block">Eddig</label>
                                                <input type="date" className="w-full bg-slate-50 border-none rounded-xl p-3 text-sm font-bold text-slate-900"
                                                    value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase mb-3 block text-left">Ismétlődés napjai</label>
                                            <div className="flex flex-wrap gap-2">
                                                {['V', 'H', 'K', 'Sze', 'Cs', 'P', 'Szo'].map((day, idx) => {
                                                    const active = formData.selectedDays.includes(idx);
                                                    return (
                                                        <button key={idx} type="button"
                                                            onClick={() => {
                                                                const days = active ? formData.selectedDays.filter(d => d !== idx) : [...formData.selectedDays, idx];
                                                                setFormData({ ...formData, selectedDays: days });
                                                            }}
                                                            className={`w-12 h-12 rounded-xl text-[10px] font-black transition-all border-2 ${active ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200' : 'bg-white border-slate-100 text-slate-400 hover:border-blue-200'}`}>
                                                            {day}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 text-left">
                                            <label className="text-[10px] font-black text-slate-400 uppercase mb-4 block">Napi fix időpontok</label>
                                            <div className="flex flex-wrap gap-3">
                                                {formData.times.map((t, i) => (
                                                    <div key={i} className="flex items-center bg-white rounded-full pl-4 pr-1 py-1 border border-slate-200 shadow-sm">
                                                        <input type="time" className="border-none p-0 text-sm font-black w-20 outline-none text-slate-900 bg-transparent"
                                                            value={t} onChange={(e) => updateTime(i, e.target.value)} />
                                                        <button type="button" onClick={() => removeTime(i)} className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-red-500">✕</button>
                                                    </div>
                                                ))}
                                                <button type="button" onClick={addTime} className="px-4 py-2 bg-white border-2 border-dashed border-slate-200 rounded-full text-[10px] font-black text-slate-400 hover:border-blue-400 hover:text-blue-500 transition-all">+ ÚJ IDŐPONT</button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {formData.mode === 'special' && (
                                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                                        <div className="grid grid-cols-2 gap-4 text-left">
                                            <div>
                                                <label className="text-[10px] font-black text-slate-400 uppercase mb-2 block">Intervallum kezdete</label>
                                                <input type="date" className="w-full bg-slate-50 border-none rounded-xl p-3 text-sm font-bold text-slate-900"
                                                    value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-black text-slate-400 uppercase mb-2 block">Vége</label>
                                                <input type="date" className="w-full bg-slate-50 border-none rounded-xl p-3 text-sm font-bold text-slate-900"
                                                    value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} />
                                            </div>
                                        </div>

                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase block border-b border-slate-100 pb-2 text-left">Heti ütemterv részletei</label>
                                            {['Vasárnap', 'Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat'].map((dayName, dayIdx) => (
                                                <div key={dayIdx} className="flex flex-col md:flex-row md:items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left">
                                                    <div className="w-24 shrink-0">
                                                        <span className="text-[10px] font-black text-slate-900 uppercase tracking-tighter">{dayName}</span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-2 flex-1">
                                                        {formData.daySpecificTimes[dayIdx].map((t, timeIdx) => (
                                                            <div key={timeIdx} className="flex items-center bg-white rounded-full pl-3 pr-1 py-1 border border-slate-200 shadow-sm">
                                                                <input type="time" className="border-none p-0 text-[11px] font-black w-16 outline-none text-blue-600 bg-transparent"
                                                                    value={t} onChange={(e) => updateTimeSpecial(dayIdx, timeIdx, e.target.value)} />
                                                                <button type="button" onClick={() => removeTimeSpecial(dayIdx, timeIdx)} className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-red-500 text-xs">✕</button>
                                                            </div>
                                                        ))}
                                                        <button type="button" onClick={() => addTimeSpecial(dayIdx)}
                                                            className="px-3 py-1 bg-white border border-dashed border-slate-300 rounded-full text-[9px] font-bold text-slate-400 hover:border-blue-400 hover:text-blue-500 transition-all">
                                                            + IDŐPONT
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* MENTÉS GOMB */}
                        <button type="button"
                            onClick={handleSubmit}
                            disabled={saving}
                            className="w-full bg-slate-900 hover:bg-blue-700 text-white font-black py-6 rounded-[2rem] shadow-2xl shadow-blue-500/20 transition-all uppercase tracking-[0.3em] text-xs disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-slate-900">
                            {saving
                                ? 'Mentés folyamatban...'
                                : formData.mode === 'single' ? 'Egyedi vetítés rögzítése' : 'Vetítéssorozat generálása'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ScreeningModal;