import { useState, useEffect } from 'react';
import roomService from '../../services/roomService';

const SEAT_TYPE_IDS = [1, 4];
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
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-200">
                <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center text-left">
                    <div>
                        <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Új Terem</h2>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Infrastruktúra definiálása</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-red-500 font-bold">✕</button>
                </div>

                <form onSubmit={handleSubmit} className="p-8 space-y-6 text-left">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Terem megnevezése</label>
                        <input
                            required
                            type="text"
                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 transition-all uppercase"
                            placeholder="Pl: IMAX TEREM 01"
                            value={formData.roomName}
                            onChange={(e) => setFormData({ ...formData, roomName: e.target.value })}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Sorok száma</label>
                            <input
                                type="number"
                                className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 transition-all"
                                value={formData.totalRows}
                                onChange={(e) => setFormData({ ...formData, totalRows: parseInt(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Oszlopok száma</label>
                            <input
                                type="number"
                                className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 transition-all"
                                value={formData.totalColumns}
                                onChange={(e) => setFormData({ ...formData, totalColumns: parseInt(e.target.value) })}
                            />
                        </div>
                    </div>

                    {/* Legördülő az alapértelmezett széktípushoz */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Alapértelmezett Széktípus</label>
                        <select
                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 transition-all uppercase"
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

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl text-[10px] tracking-[0.2em] uppercase shadow-lg shadow-blue-200 hover:bg-blue-700 active:scale-95 transition-all"
                    >
                        {submitting ? 'Létrehozás...' : 'Terem és széklista generálása'}
                    </button>
                </form>
            </div>
        </div>
    );
}

export default RoomAddModal;