import { useState, useEffect } from 'react';
import roomService from '../../services/roomService';

function RoomEditorModal({ room, isOpen, onClose, onUpdate }) {
    const [serverSeats, setServerSeats] = useState([]);
    const [localSeats, setLocalSeats] = useState([]);
    const [localIsActive, setLocalIsActive] = useState(true);
    const [localCleanupTime, setLocalCleanupTime] = useState('20');
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selectedTypeId, setSelectedTypeId] = useState(1);

    const seatTypes = [
        { id: 1, label: 'Normal', color: 'bg-blue-600', border: 'border-blue-700', shadow: 'shadow-blue-200' },
        { id: 4, label: 'VIP', color: 'bg-amber-500', border: 'border-amber-600', shadow: 'shadow-amber-200' },
    ];

    useEffect(() => {
        if (!isOpen || !room) return;

        setLocalIsActive(room.isActive ?? true);
        setLocalCleanupTime(String(room.defaultCleanupTime ?? 20));

        const loadSeats = async () => {
            setLoading(true);
            try {
                const data = await roomService.getSeatsByRoom(room.id);
                setServerSeats(data);
                setLocalSeats(data);
            } catch (error) {
                console.error("Hiba a székek betöltésekor:", error);
            } finally {
                setLoading(false);
            }
        };

        loadSeats();
    }, [isOpen, room]);

    if (!isOpen || !room) return null;

    const getSeatAt = (x, y) => localSeats.find(s => s.posX === x && s.posY === y);

    const changedAvail = (seat) => {
        const ss = serverSeats.find(s => s.id === seat.id);
        return !!ss && ss.isAvailable !== seat.isAvailable;
    };

    const handleCellClick = (x, y) => {
        const existingSeat = getSeatAt(x, y);

        if (selectedTypeId === -1) {
            if (existingSeat && !existingSeat.isNew) {
                setLocalSeats(localSeats.map(s =>
                    (s.posX === x && s.posY === y) ? { ...s, isAvailable: s.isAvailable === false } : s
                ));
            }
            return;
        }

        if (selectedTypeId === 0) {
            if (existingSeat) {
                setLocalSeats(localSeats.filter(s => !(s.posX === x && s.posY === y)));
            }
        } else {
            if (!existingSeat) {
                const newSeat = {
                    roomId: room.id,
                    seatTypeId: selectedTypeId,
                    rowNumber: y,
                    seatNumber: x,
                    posX: x,
                    posY: y,
                    isAvailable: true,
                    isNew: true
                };
                setLocalSeats([...localSeats, newSeat]);
            } else if (existingSeat.seatTypeId !== selectedTypeId) {
                setLocalSeats(localSeats.map(s =>
                    (s.posX === x && s.posY === y) ? { ...s, seatTypeId: selectedTypeId, isModified: true } : s
                ));
            }
        }
    };

    const handleSaveChanges = async () => {
        setSubmitting(true);
        try {
            const cleanupMinutes = parseInt(localCleanupTime);
            if (isNaN(cleanupMinutes) || cleanupMinutes < 0 || cleanupMinutes > 120) {
                alert("A takarítási idő 0 és 120 perc közötti egész szám lehet!");
                return;
            }

            const toDelete = serverSeats.filter(ss =>
                !localSeats.find(ls => ls.posX === ss.posX && ls.posY === ss.posY)
            );

            const toAdd = localSeats.filter(ls => !ls.id || ls.isNew);

            const toUpdate = localSeats.filter(ls => {
                const ss = serverSeats.find(s => s.id === ls.id);
                return ss && ss.seatTypeId !== ls.seatTypeId;
            });

            const toAvailability = localSeats.filter(changedAvail);

            const toDeactivate = toAvailability.filter(s => s.isAvailable === false).map(s => s.id);
            if (toDeactivate.length > 0) {
                const { affected } = await roomService.getDeactivationImpact(toDeactivate);
                if (affected > 0 && !window.confirm(
                    `Az inaktiválás ${affected} jövőbeli foglalást vagy jegyet érint. A meglévő jegyek érvényesek maradnak, de az érintett vendégeket neked kell értesíteni. Folytatod?`
                )) return;
            }

            const requests = [
                ...toDelete.map(s => roomService.deleteSeat(s.id)),
                ...toAdd.map(s => roomService.addSeat(s)),
                ...toUpdate.map(s => roomService.updateSeatType(s.id, s.seatTypeId)),
                ...toUpdate.map(s => roomService.updateSeatType(s.id, s.seatTypeId)),
                ...toAvailability.map(s => roomService.setSeatAvailable(s.id, s.isAvailable))
            ];

            if (localIsActive !== room.isActive) {
                requests.push(roomService.toggleRoomActive(room.id));
            }

            if (cleanupMinutes !== room.defaultCleanupTime) {
                requests.push(roomService.updateCleanupTime(room.id, cleanupMinutes));
            }

            await Promise.all(requests);

            onUpdate();
            onClose();
        } catch (error) {
            console.error("Hiba a mentés során:", error);
            alert("Hiba történt a mentéskor!");
        } finally {
            setSubmitting(false);
        }
    };

    const getSeatStyles = (seat) => {
        if (seat.isAvailable === false) {
            let base = 'bg-slate-300 border-slate-400 shadow-slate-200';
            if (changedAvail(seat)) base += " ring-4 ring-amber-400 ring-offset-2";
            return base;
        }

        const type = seatTypes.find(t => t.id === seat.seatTypeId);
        let base = type ? `${type.color} ${type.border} ${type.shadow}` : 'bg-slate-400 border-slate-500';

        if (seat.isNew) base += " ring-4 ring-emerald-400 ring-offset-2";
        if (seat.isModified || changedAvail(seat)) base += " ring-4 ring-amber-400 ring-offset-2";

        return base;
    };

    return (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[110] flex items-center justify-center p-4 leading-relaxed text-left">
            <div className="bg-white w-full max-w-6xl rounded-[3rem] shadow-2xl overflow-hidden my-auto border border-slate-200 flex flex-col max-h-[95vh]">

                {/* FEJLÉC */}
                <div className="bg-slate-50/50 border-b border-slate-100">

                    {/* 1. sor: azonosítás + mentés */}
                    <div className="px-8 pt-6 pb-4 flex justify-between items-start gap-4">
                        <div className="min-w-0">
                            <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">{room.roomName}</h2>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">DB: {serverSeats.length} szék</span>
                                <span className="text-[10px] font-bold text-blue-500 uppercase tracking-widest italic">Helyi: {localSeats.length} szék</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <button
                                disabled={submitting}
                                onClick={handleSaveChanges}
                                className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95 disabled:opacity-50"
                            >
                                {submitting ? "Mentés..." : "Mentés"}
                            </button>

                            <button
                                onClick={onClose}
                                className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    {/* 2. sor: vezérlősáv */}
                    <div className="px-8 pb-5 flex flex-wrap items-center justify-between gap-4">
                        <div className="bg-slate-200/70 p-1 rounded-2xl flex items-center shadow-inner">
                            <button
                                type="button"
                                onClick={() => setLocalIsActive(true)}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${localIsActive
                                    ? 'bg-white text-emerald-600 shadow-md'
                                    : 'text-slate-500 hover:text-slate-900'}`}
                            >
                                Aktív
                            </button>
                            <button
                                type="button"
                                onClick={() => setLocalIsActive(false)}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${!localIsActive
                                    ? 'bg-white text-red-600 shadow-md'
                                    : 'text-slate-500 hover:text-slate-900'}`}
                            >
                                Inaktív
                            </button>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider hidden md:inline">
                                Végleges törlés csak vetítés nélküli teremnél
                            </span>
                            <button
                                type="button"
                                disabled={!room.isDeletable}
                                title={!room.isDeletable ? "A terem nem törölhető, mert tartozik hozzá vetítés!" : "Terem végleges törlése az adatbázisból"}
                                onClick={async () => {
                                    if (!window.confirm(`Biztosan törölni szeretnéd a(z) ${room.roomName} termet?`)) return;
                                    try {
                                        await roomService.deleteRoom(room.id);
                                        onClose();
                                        onUpdate();
                                    } catch (err) {
                                        alert(err.response?.data || "Hiba történt a törlés során.");
                                    }
                                }}
                                className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-sm ${room.isDeletable
                                    ? 'bg-red-50 text-red-600 border-2 border-red-200 hover:bg-red-600 hover:text-white active:scale-95'
                                    : 'bg-slate-100 text-slate-300 border-2 border-slate-100 cursor-not-allowed opacity-60'
                                    }`}
                            >
                                Törlés
                            </button>
                        </div>
                    </div>
                </div>
                {/* TAKARÍTÁSI IDŐ */}
                <div className="px-8 py-5 border-b border-slate-50 flex flex-wrap items-center gap-4 bg-white">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Takarítási idő:</span>
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            min="0"
                            max="120"
                            value={localCleanupTime}
                            onChange={(e) => setLocalCleanupTime(e.target.value)}
                            className={`w-20 border-2 rounded-xl py-2 px-3 text-xs font-black outline-none transition-all
                                ${String(room.defaultCleanupTime ?? 20) !== localCleanupTime
                                    ? 'bg-amber-50 border-amber-400 text-amber-600'
                                    : 'bg-slate-50 border-slate-100 text-slate-800 focus:border-blue-600'}`}
                        />
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">perc</span>
                    </div>
                </div>

                {/* ESZKÖZTÁR */}
                <div className="px-8 py-6 border-b border-slate-50 flex flex-wrap items-center gap-6 bg-white">
                    {/* Szék törlése */}
                    <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Szék törlése:</span>
                        <button
                            onClick={() => setSelectedTypeId(0)}
                            disabled={!room.isDeletable}
                            title={!room.isDeletable ? "A radír letiltva! A korábbi vetítések miatt székeket csak inaktiválni lehet." : "Folyosó / Üres hely kialakítása"}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl border-2 transition-all 
                                ${!room.isDeletable ? 'opacity-30 cursor-not-allowed grayscale' : ''} 
                                ${selectedTypeId === 0 && room.isDeletable ? 'border-red-500 bg-red-50 text-red-600 shadow-inner' : 'border-slate-100 text-slate-400 opacity-60'}`}
                        >
                            <span className="font-black text-[10px]">RADÍR</span>
                        </button>
                    </div>

                    <div className="h-6 w-px bg-slate-200"></div>

                    {/* Szék inaktiválása */}
                    <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Szék inaktiválása:</span>
                        <button
                            onClick={() => setSelectedTypeId(-1)}
                            title="Kattints egy székre az inaktiváláshoz vagy újraaktiváláshoz (pl. megsérült)"
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl border-2 transition-all ${selectedTypeId === -1 ? 'border-slate-900 bg-slate-50 shadow-md scale-105' : 'border-slate-100 opacity-60'}`}
                        >
                            <div className="w-3 h-3 rounded-full bg-slate-300"></div>
                            <span className="text-[10px] font-black uppercase tracking-tighter">Inaktív / Aktív</span>
                        </button>
                    </div>

                    {/* Szék lehelyezése */}
                    <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Szék lehelyezése:</span>
                        {seatTypes.map(type => (
                            <button
                                key={type.id}
                                onClick={() => setSelectedTypeId(type.id)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl border-2 transition-all ${selectedTypeId === type.id ? `border-slate-900 bg-slate-50 shadow-md scale-105` : 'border-slate-100 opacity-60'}`}
                            >
                                <div className={`w-3 h-3 rounded-full ${type.color}`}></div>
                                <span className="text-[10px] font-black uppercase tracking-tighter">{type.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 overflow-auto bg-slate-50 p-12 flex justify-center items-start">
                    {loading ? (
                        <div className="py-20 text-center animate-pulse font-black text-slate-300 uppercase tracking-widest">Betöltés...</div>
                    ) : (
                        <div className="inline-flex flex-col gap-2 p-12 bg-white rounded-[3rem] shadow-xl border border-slate-100 relative">
                            <div className="w-2/3 h-2 bg-slate-200 rounded-full mx-auto mb-16 relative">
                                <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[9px] font-black text-slate-300 uppercase tracking-[0.6em]">VÁSZON</span>
                            </div>

                            {Array.from({ length: room.totalRows }, (_, i) => i + 1).map(y => (
                                <div key={y} className="flex gap-2 justify-center">
                                    {Array.from({ length: room.totalColumns }, (_, i) => i + 1).map(x => {
                                        const seat = getSeatAt(x, y);
                                        return (
                                            <div
                                                key={`${x}-${y}`}
                                                onClick={() => handleCellClick(x, y)}
                                                className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all duration-200 border-2
                                                    ${seat
                                                    ? `${getSeatStyles(seat)} text-white shadow-lg`
                                                        : 'bg-slate-50 border-dashed border-slate-200 hover:bg-white'}
                                                    hover:scale-110 active:scale-90
                                                `}
                                            >
                                                {seat && (
                                                    <span className={`text-[9px] font-black leading-none ${seat.isAvailable === false ? 'text-slate-500 line-through' : ''}`}>
                                                        {y}{String.fromCharCode(64 + x)}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="px-8 py-4 bg-slate-900 flex justify-center gap-8 items-center text-white">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                        <span className="text-[8px] font-black uppercase tracking-widest">Új (Mentetlen)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                        <span className="text-[8px] font-black uppercase tracking-widest">Módosított</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-slate-300"></div>
                        <span className="text-[8px] font-black uppercase tracking-widest">Inaktív szék</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RoomEditorModal;