import { useState, useEffect } from 'react';
import roomService from '../../services/roomService';

const SEAT_TYPE_IDS = [1, 4];
const MAX_GRID_SIZE = 30;

const INITIAL_FORM = {
    roomName: '',
    totalRows: 10,
    totalColumns: 10,
    defaultCleanupTime: 20,
    defaultSeatTypeId: 1
};

const inputClass = "w-full bg-white border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all shadow-sm";
const labelClass = "text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1";

const SectionTitle = ({ children }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
    </div>
);

function RoomAddModal({ isOpen, onClose, onSuccess }) {
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [removed, setRemoved] = useState([]);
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

    const rows = parseInt(formData.totalRows) || 0;
    const cols = parseInt(formData.totalColumns) || 0;
    const seatCount = rows * cols;
    const seatsLeft = seatCount - removed.length;
    const isVip = formData.defaultSeatTypeId === 4;

    const reset = () => {
        setStep(1);
        setFormData(INITIAL_FORM);
        setRemoved([]);
    };

    const handleClose = () => {
        reset();
        onClose();
    };

    const toggleSeat = (x, y) => {
        const key = `${x}-${y}`;
        setRemoved(removed.includes(key) ? removed.filter(k => k !== key) : [...removed, key]);
    };

    const handleNext = () => {
        if (!formData.roomName.trim()) {
            alert("Add meg a terem nevét!");
            return;
        }
        if (rows < 1 || cols < 1 || rows > MAX_GRID_SIZE || cols > MAX_GRID_SIZE) {
            alert(`A sorok és az oszlopok száma 1 és ${MAX_GRID_SIZE} között lehet!`);
            return;
        }
        // Ha a méret változott, a rácson kívülre került folyosók kiesnek
        setRemoved(removed.filter(k => {
            const [x, y] = k.split('-').map(Number);
            return x <= cols && y <= rows;
        }));
        setStep(2);
    };

    const handleCreate = async () => {
        if (seatsLeft < 1) {
            alert("Legalább egy széknek maradnia kell a teremben!");
            return;
        }
        setSubmitting(true);
        try {
            await roomService.createRoom({
                roomName: formData.roomName.trim(),
                totalRows: rows,
                totalColumns: cols,
                defaultCleanupTime: formData.defaultCleanupTime,
                defaultSeatTypeId: formData.defaultSeatTypeId,
                removedSeats: removed.map(k => {
                    const [x, y] = k.split('-').map(Number);
                    return { posX: x, posY: y };
                })
            });
            onSuccess();
            handleClose();
        } catch (err) {
            console.error("Hiba mentéskor:", err);
            alert(typeof err.response?.data === 'string' ? err.response.data : "Nem sikerült létrehozni a termet.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (step === 1) handleNext();
        else handleCreate();
    };

    const seatSize = Math.max(20, Math.min(40, Math.floor(900 / Math.max(cols, 1)) - 4));
    const gap = seatSize < 30 ? 4 : 8;

    return (
        <div className="fixed inset-0 z-[120] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={handleClose}></div>

            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <form onSubmit={handleSubmit}
                    className={`relative bg-white w-full ${step === 1 ? 'max-w-xl' : 'max-w-6xl'} rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200`}>

                    {/* FEJLÉC */}
                    <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                        <div className="min-w-0">
                            <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Új terem</h2>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                {step === 1 ? '1/2 • Infrastruktúra definiálása' : '2/2 • Folyosók kialakítása'}
                            </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            {step === 2 && (
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="px-6 py-2.5 bg-white border-2 border-slate-100 text-slate-500 hover:text-slate-900 hover:border-slate-300 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95"
                                >
                                    Vissza
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={submitting || (step === 2 && seatsLeft < 1)}
                                className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {step === 1 ? 'Tovább' : submitting ? 'Létrehozás...' : 'Terem létrehozása'}
                            </button>
                            <button
                                type="button"
                                onClick={handleClose}
                                className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    {step === 1 ? (
                        <div className="p-8 space-y-8">

                            <section className="space-y-4">
                                <SectionTitle>Alapadatok</SectionTitle>
                                <div className="space-y-2">
                                    <label className={labelClass}>Terem megnevezése</label>
                                    <input
                                        required
                                        type="text"
                                        className={`${inputClass} uppercase`}
                                        placeholder="TEREM NEVE"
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
                                            type="number" min="1" max={MAX_GRID_SIZE}
                                            className={inputClass}
                                            value={formData.totalRows}
                                            onChange={(e) => setFormData({ ...formData, totalRows: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={labelClass}>Oszlopok száma</label>
                                        <input
                                            type="number" min="1" max={MAX_GRID_SIZE}
                                            className={inputClass}
                                            value={formData.totalColumns}
                                            onChange={(e) => setFormData({ ...formData, totalColumns: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className={labelClass}>Terem típusa</label>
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
                                    {seatCount > 0 ? `${seatCount} szék jön létre, a folyosókat a következő lépésben alakíthatod ki` : 'Adj meg érvényes sor- és oszlopszámot'}
                                </p>
                            </section>
                        </div>
                    ) : (
                        <div className="bg-slate-50">
                            <div className="px-8 py-4 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Kattints egy székre a kiradírozásához, újabb kattintásra visszakerül.
                                </p>
                                <p className={`text-[10px] font-black uppercase tracking-widest ${seatsLeft < 1 ? 'text-red-500' : 'text-blue-600'}`}>
                                    {formData.roomName.trim()} • {seatsLeft} szék
                                </p>
                            </div>

                            <div className="overflow-auto p-8 flex justify-center items-start">
                                <div className="inline-flex flex-col p-10 bg-white rounded-[3rem] shadow-xl border border-slate-100" style={{ gap }}>
                                    <div className="w-2/3 h-2 bg-slate-200 rounded-full mx-auto mb-12 relative">
                                        <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[9px] font-black text-slate-300 uppercase tracking-[0.6em]">VÁSZON</span>
                                    </div>

                                    {Array.from({ length: rows }, (_, i) => i + 1).map(y => (
                                        <div key={y} className="flex justify-center" style={{ gap }}>
                                            {Array.from({ length: cols }, (_, i) => i + 1).map(x => {
                                                const isRemoved = removed.includes(`${x}-${y}`);
                                                const boxStyle = { width: seatSize, height: seatSize };
                                                return (
                                                    <div
                                                        key={`${x}-${y}`}
                                                        onClick={() => toggleSeat(x, y)}
                                                        style={boxStyle}
                                                        className={`rounded-xl flex items-center justify-center cursor-pointer transition-all duration-200 border-2 hover:scale-110 active:scale-90 ${isRemoved
                                                            ? 'bg-slate-50 border-dashed border-slate-200'
                                                            : isVip
                                                                ? 'bg-amber-500 border-amber-600 text-white shadow-lg shadow-amber-200'
                                                                : 'bg-blue-600 border-blue-700 text-white shadow-lg shadow-blue-200'}`}
                                                    >
                                                        {!isRemoved && (
                                                            <span className={`${seatSize < 30 ? 'text-[7px]' : 'text-[9px]'} font-black leading-none`}>
                                                                {y}{String.fromCharCode(64 + x)}
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
}

export default RoomAddModal;