import { useState, useEffect } from 'react';
import movieService from '../../services/movieService';
import roomService from '../../services/roomService';
import screeningService from '../../services/screeningService';

const getInitialFormData = () => ({
    movieId: '',
    roomId: '',
    basePrice: 2500,
    priceMultiplier: 1.0,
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

function ScreeningModal({ isOpen, onClose, onSave }) {
    const [movies, setMovies] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [seatTypes, setSeatTypes] = useState([]);
    const [languages, setLanguages] = useState([]);

    const [formData, setFormData] = useState(getInitialFormData);

    // Adatok betöltése
    useEffect(() => {
        if (isOpen) {
            const fetchData = async () => {
                try {
                    const [movieList, roomList, typesList, langsList] = await Promise.all([
                        movieService.getAllMovies(),
                        roomService.getAllRooms(),
                        screeningService.getSeatTypes(),
                        screeningService.getLanguages()
                    ]);
                    setMovies(movieList.filter(m => m.isActive));
                    setRooms(roomList);
                    setSeatTypes(typesList);
                    setLanguages(langsList);

                    if (typesList.length > 0) {
                        setFormData(prev => ({ ...prev, priceMultiplier: typesList[0].multiplier }));
                    }

                    if (langsList.length > 0) {
                        setFormData(prev => ({ ...prev, audioLanguageId: langsList[0].id }));
                    }
                } catch (err) {
                    console.error("Hiba az adatok betöltésekor:", err);
                }
            };
            fetchData();
        }
    }, [isOpen]);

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

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto text-left">
            <div className="bg-white w-full max-w-3xl rounded-[2.5rem] shadow-2xl overflow-hidden my-auto border border-slate-200">

                {/* FEJLÉC */}
                <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <div>
                        <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Vetítés Ütemezése</h2>
                    </div>
                    <button onClick={onClose} className="w-12 h-12 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 transition-all text-xl font-bold">✕</button>
                </div>

                <div className="p-8 space-y-10">

                    {/* ALAPADATOK (Film, Terem, Ár, Típus, Nyelvek) */}
                    <section className="space-y-6">
                        <div className="flex items-center gap-4">
                            <h3 className="font-black text-xs uppercase tracking-widest text-slate-400">Film és Helyszín adatai</h3>
                            <div className="h-px flex-1 bg-slate-100"></div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="md:col-span-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Film</label>
                                <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 transition-all text-slate-900"
                                    value={formData.movieId} onChange={(e) => setFormData({ ...formData, movieId: e.target.value })}>
                                    <option value="">Válassz filmet...</option>
                                    {movies.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Terem</label>
                                <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900"
                                    value={formData.roomId} onChange={(e) => setFormData({ ...formData, roomId: e.target.value })}>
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
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Vetítés Típusa</label>
                                    <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900 uppercase"
                                        value={formData.priceMultiplier} onChange={(e) => setFormData({ ...formData, priceMultiplier: parseFloat(e.target.value) })}>
                                        {seatTypes.map(st => (
                                            <option key={st.id} value={st.multiplier}>
                                                {st.typeName} ({st.multiplier}x)
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Dinamikus Nyelvek leképezése */}
                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Hang nyelve</label>
                                <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900"
                                    value={formData.audioLanguageId} onChange={(e) => setFormData({ ...formData, audioLanguageId: e.target.value })}>
                                    {languages.map(l => <option key={l.id} value={l.id}>{l.name} ({l.isoCode})</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Felirat</label>
                                <select className="w-full bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 text-slate-900"
                                    value={formData.subtitleLanguageId} onChange={(e) => setFormData({ ...formData, subtitleLanguageId: e.target.value })}>
                                    <option value="">Nincs felirat</option>
                                    {languages.map(l => <option key={l.id} value={l.id}>{l.name} ({l.isoCode})</option>)}
                                </select>
                            </div>
                        </div>
                    </section>

                    {/* 2. ALSÓ SZEKCIÓ: IDŐPONTOK */}
                    <section className="space-y-6 pt-4 border-t border-slate-100">
                        <div className="flex items-center gap-4">
                            <h3 className="font-black text-xs uppercase tracking-widest text-slate-400">Időpontok és ütemezés</h3>
                            <div className="h-px flex-1 bg-slate-100"></div>
                        </div>

                        {/* MÓDVÁLASZTÓ GOMBOK */}
                        <div className="flex p-1 bg-slate-100 rounded-2xl w-fit mx-auto md:mx-0 overflow-x-auto">
                            <button type="button"
                                onClick={() => setFormData({ ...formData, mode: 'single' })}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all whitespace-nowrap ${formData.mode === 'single' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}>
                                Egyszeri
                            </button>
                            <button type="button"
                                onClick={() => setFormData({ ...formData, mode: 'series' })}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all whitespace-nowrap ${formData.mode === 'series' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}>
                                Sorozat (Fix)
                            </button>
                            <button type="button"
                                onClick={() => setFormData({ ...formData, mode: 'special' })}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all whitespace-nowrap ${formData.mode === 'special' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}>
                                Ütemterv (Egyedi)
                            </button>
                        </div>

                        <div className="mt-6">

                            {/* --- 1. EGYSZERI ALKALOM NÉZET --- */}
                            {formData.mode === 'single' && (
                                <div className="animate-in fade-in zoom-in-95 duration-200">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Dátum és Idő</label>
                                    <input type="datetime-local" className="w-full md:w-1/2 bg-blue-50 border-2 border-blue-100 rounded-2xl p-4 text-sm font-bold text-blue-900 outline-none focus:border-blue-500"
                                        value={formData.singleDateTime} onChange={(e) => setFormData({ ...formData, singleDateTime: e.target.value })} />
                                </div>
                            )}

                            {/* --- 2. SZIMMETRIKUS SOROZAT NÉZET --- */}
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

                            {/* --- 3. SPECIÁLIS (NAPI BONTÁS) NÉZET --- */}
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
                        onClick={() => onSave(formData)}
                        className="w-full bg-slate-900 hover:bg-blue-700 text-white font-black py-6 rounded-[2rem] shadow-2xl shadow-blue-500/20 transition-all uppercase tracking-[0.3em] text-xs">
                        {formData.mode === 'single' ? 'Egyedi vetítés rögzítése' : 'Vetítéssorozat generálása'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ScreeningModal;