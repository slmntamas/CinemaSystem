import { useState, useEffect, useCallback } from 'react';
import ScreeningModal from '../../components/Admin/ScreeningModal';
import ScreeningCalendar from '../../components/Admin/ScreeningCalendar';
import screeningService from '../../services/screeningService';

function ScreeningPage() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [viewMode, setViewMode] = useState('list');
    const [screenings, setScreenings] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchScreenings = useCallback(async () => {
        setLoading(true);
        try {
            const data = await screeningService.getAllScreenings();
            setScreenings(data);
        } catch (err) {
            console.error("Hiba a vetítések lekérésekor:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchScreenings();
    }, [fetchScreenings]);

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

            if (failures.length === 0) {
                alert(`${saved} vetítés rögzítve!`);
            } else {
                const preview = failures.slice(0, 5).join('\n');
                const more = failures.length > 5 ? `\n... és még ${failures.length - 5} további` : '';
                alert(`${saved} vetítés rögzítve, ${failures.length} kimaradt:\n\n${preview}${more}`);
            }

            if (saved > 0) setIsModalOpen(false);
            await fetchScreenings();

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
                <div className="p-6 border-b border-slate-50 bg-slate-50/50 flex gap-4">
                    <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                        <button type="button"
                            onClick={() => setViewMode('list')}
                            className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${viewMode === 'list' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                            Összes vetítés
                        </button>
                        <button type="button"
                            onClick={() => setViewMode('calendar')}
                            className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${viewMode === 'calendar' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                            Naptár nézet
                        </button>
                    </div>
                </div>

                {viewMode === 'list' ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50/50">
                                <tr>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Film címe</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Terem</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Kezdés</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Jegyár (Alap)</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Műveletek</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loading ? (
                                    <tr>
                                        <td colSpan="5" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                                            Adatok szinkronizálása...
                                        </td>
                                    </tr>
                                ) : screenings.length > 0 ? (
                                    screenings.map(screening => (
                                        <tr key={screening.id} className="hover:bg-slate-50/50 transition-all group">
                                            <td className="p-5">
                                                <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">
                                                    {screening.movieTitle}
                                                </h5>
                                                <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest mt-0.5">
                                                    VETÍTÉS ID: #{screening.id}
                                                </p>
                                            </td>

                                            <td className="p-5 text-center">
                                                <div className="inline-flex items-center bg-slate-100 px-3 py-1.5 rounded-xl">
                                                    <span className="text-[10px] font-black text-slate-700 uppercase">
                                                        {screening.roomName}
                                                    </span>
                                                </div>
                                            </td>

                                            <td className="p-5 text-center">
                                                <div className="flex flex-col items-center">
                                                    <span className="text-sm font-black text-slate-900">
                                                        {new Date(screening.startTime).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">
                                                        {new Date(screening.startTime).toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' })}
                                                    </span>
                                                </div>
                                            </td>

                                            <td className="p-5 text-center">
                                                <span className="text-sm font-black text-emerald-600">
                                                    {screening.basePrice.toLocaleString('hu-HU')} Ft
                                                </span>
                                            </td>

                                            <td className="p-5 text-right">
                                                <button
                                                    onClick={() => handleDelete(screening.id)}
                                                    className="bg-white border-2 border-slate-100 hover:border-red-500 hover:bg-red-50 text-slate-400 hover:text-red-600 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-sm"
                                                >
                                                    Törlés
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="5" className="py-20 text-center">
                                            <p className="text-slate-400 font-bold tracking-widest uppercase text-[10px] italic">
                                                Nincs rögzített vetítés az adatbázisban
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
                    <ScreeningCalendar screenings={screenings} />
                )}
            </div>

            {isModalOpen && (
                <ScreeningModal
                    isOpen={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    onSave={handleSaveScreening}
                />
            )}
        </div>
    );
}

export default ScreeningPage;