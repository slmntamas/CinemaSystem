import { useState, useEffect } from 'react';
import roomService from '../../services/roomService';

const SEAT_TYPE_IDS = [1, 4];

const inputClass = "w-full bg-white border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all shadow-sm";
const labelClass = "text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1";

const SectionTitle = ({ children }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
    </div>
);

function RoomAddModal({ isOpen, onClose, onSuccess }) {
    const [formData, setFormData] = useState({
        roomName: '',
        totalRows: 10,
        totalColumns: 10,
        defaultCleanupTime: 20,
        defaultSeatTypeId: 1
    });
    const [seatTypes, setSeatTypes] = useState([]);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (isOpen) {
            const loadSeatTypes = async () => {
                const types = (await roomService.getSeatTypes()).filter(t => SEAT_TYPE_IDS.includes(t.id));
                setSeatTypes(types);
                if (types.length > 0) {
                    setFormData(prev => ({ ...prev, defaultSeatTypeId: types[0].id }));
                }
            };
            loadSeatTypes();
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const seatCount = (parseInt(formData.totalRows) || 0) * (parseInt(formData.totalColumns) || 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (formData.totalRows <= 0 || formData.totalColumns <= 0) {
                alert("A sorok és oszlopok száma legalább 1 kell legyen!");
                setSubmitting(false);
                return;
            }
            await roomService.createRoom(formData);
            onSuccess();
            onClose();
        } catch (err) {
            console.error("Hiba mentéskor:", err);
            alert("Nem sikerült létrehozni a termet.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[120] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={onClose}></div>

            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <form onSubmit={handleSubmit}
                    className="relative bg-white w-full max-w-xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200">

                    {/* FEJLÉC */}
                    <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                        <div className="min-w-0">
                            <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Új terem</h2>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Infrastruktúra definiálása</p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <button
                                type="submit"
                                disabled={submitting}
                                className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {submitting ? 'Létrehozás...' : 'Létrehozás'}
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    <div className="p-8 space-y-8">

                        <section className="space-y-4">
                            <SectionTitle>Alapadatok</SectionTitle>
                            <div className="space-y-2">
                                <label className={labelClass}>Terem megnevezése</label>
                                <input
                                    required
                                    type="text"
                                    className={`${inputClass} uppercase`}
                                    placeholder="Pl: IMAX TEREM 01"
                                    value={formData.roomName}
                                    onChange={(e) => setFormData({ ...formData, roomName: e.target.value })}
                                />
                            </div>
                        </section>

                        <section className="space-y-4">
                            <SectionTitle>Elrendezés</SectionTitle>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className={labelClass}>Sorok száma</label>
                                    <input
                                        type="number"
                                        className={inputClass}
                                        value={formData.totalRows}
                                        onChange={(e) => setFormData({ ...formData, totalRows: parseInt(e.target.value) })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className={labelClass}>Oszlopok száma</label>
                                    <input
                                        type="number"
                                        className={inputClass}
                                        value={formData.totalColumns}
                                        onChange={(e) => setFormData({ ...formData, totalColumns: parseInt(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className={labelClass}>Alapértelmezett széktípus</label>
                                <select
                                    className={`${inputClass} uppercase`}
                                    value={formData.defaultSeatTypeId}
                                    onChange={(e) => setFormData({ ...formData, defaultSeatTypeId: parseInt(e.target.value) })}
                                >
                                    {seatTypes.map(type => (
                                        <option key={type.id} value={type.id}>
                                            {type.typeName} (Szorzó: {type.multiplier}x)
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                {seatCount > 0 ? `${seatCount} szék jön létre` : 'Adj meg érvényes sor- és oszlopszámot'}
                            </p>
                        </section>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default RoomAddModal;