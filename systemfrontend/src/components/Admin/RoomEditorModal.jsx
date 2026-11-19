import { useState, useEffect } from 'react';
import roomService from '../../services/roomService';

const SEAT_TYPE_STYLES = {
    1: { color: 'bg-blue-600', border: 'border-blue-700', shadow: 'shadow-blue-200' },
    4: { color: 'bg-amber-500', border: 'border-amber-600', shadow: 'shadow-amber-200' },
};

function RoomEditorModal({ room, isOpen, onClose, onUpdate }) {
    const [serverSeats, setServerSeats] = useState([]);
    const [localSeats, setLocalSeats] = useState([]);
    const [localIsActive, setLocalIsActive] = useState(true);
    const [localCleanupTime, setLocalCleanupTime] = useState('20');
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [seatEditMode, setSeatEditMode] = useState(false);

    useEffect(() => {
        if (!isOpen || !room) return;

        setLocalIsActive(room.isActive ?? true);
        setLocalCleanupTime(String(room.defaultCleanupTime ?? 20));
        setSeatEditMode(false);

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
    const inactiveCount = localSeats.filter(s => s.isAvailable === false).length;

    const changedAvail = (seat) => {
        const ss = serverSeats.find(s => s.id === seat.id);
        return !!ss && ss.isAvailable !== seat.isAvailable;
    };

    const handleCellClick = (x, y) => {
        if (!seatEditMode || !getSeatAt(x, y)) return;
        setLocalSeats(localSeats.map(s =>
            (s.posX === x && s.posY === y) ? { ...s, isAvailable: s.isAvailable === false } : s
        ));
    };

    const handleSaveChanges = async () => {
        const cleanupMinutes = parseInt(localCleanupTime);
        if (isNaN(cleanupMinutes) || cleanupMinutes < 0 || cleanupMinutes > 120) {
            alert("A takarítási idő 0 és 120 perc közötti egész szám lehet!");
            return;
        }

        setSubmitting(true);
        let partiallySaved = false;

        try {
            const toAvailability = localSeats.filter(changedAvail);

            const toDeactivate = toAvailability.filter(s => s.isAvailable === false).map(s => s.id);
            if (toDeactivate.length > 0) {
                const { affected } = await roomService.getDeactivationImpact(toDeactivate);
                if (affected > 0 && !window.confirm(
                    `Az inaktiválás ${affected} jövőbeli foglalást vagy jegyet érint. A kifizetett jegyek érvényesek maradnak. A még ki nem fizetett foglalásokból a szék törlődik. Folytatod?`
                )) return;
            }

            if (cleanupMinutes !== room.defaultCleanupTime) {
                await roomService.updateCleanupTime(room.id, cleanupMinutes);
                partiallySaved = true;
            }

            const requests = toAvailability.map(s => roomService.setSeatAvailable(s.id, s.isAvailable));

            if (localIsActive !== room.isActive) {
                requests.push(roomService.setRoomActive(room.id, localIsActive));
            }

            if (requests.length > 0) {
                partiallySaved = true;
                await Promise.all(requests);
            }

            onUpdate();
            onClose();
        } catch (error) {
            console.error("Hiba a mentés során:", error);
            const data = error.response?.data;
            const message = typeof data === 'string' && data ? data : "Hiba történt a mentéskor!";

            if (partiallySaved) {
                alert(`${message}\n\nA módosítások egy része már elmentésre került, ezért az ablak bezárul. Nyisd meg újra a termet a friss állapothoz.`);
                onUpdate();
                onClose();
            } else {
                alert(message);
            }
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

        const type = SEAT_TYPE_STYLES[seat.seatTypeId];
        let base = type ? `${type.color} ${type.border} ${type.shadow}` : 'bg-slate-400 border-slate-500';

        if (changedAvail(seat)) base += " ring-4 ring-amber-400 ring-offset-2";

        return base;
    };

    return (
        <div className="fixed inset-0 z-[110] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={onClose}></div>

            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <div className="relative bg-white w-full max-w-6xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200 flex flex-col">

                    {/* FEJLÉC */}
                    <div className="bg-slate-50/50 border-b border-slate-100">

                        <div className="px-8 pt-6 pb-4 flex justify-between items-start gap-4">
                            <div className="min-w-0">
                                <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">{room.roomName}</h2>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{localSeats.length} szék</span>
                                    <span className={`text-[10px] font-bold uppercase tracking-widest ${inactiveCount > 0 ? 'text-red-500' : 'text-slate-400'}`}>{inactiveCount} inaktív</span>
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

                        {/* Vezérlősáv */}
                        <div className="px-8 pb-5 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="bg-slate-200/70 p-1 rounded-2xl flex items-center shadow-inner">
                                    <button type="button" onClick={() => setLocalIsActive(true)}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${localIsActive ? 'bg-white text-emerald-600 shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>
                                        Aktív
                                    </button>
                                    <button type="button" onClick={() => setLocalIsActive(false)}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${!localIsActive ? 'bg-white text-red-600 shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>
                                        Inaktív
                                    </button>
                                </div>

                                <div className="flex items-center gap-2 bg-white border-2 border-slate-100 rounded-2xl pl-4 pr-3 py-1.5">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Takarítás</span>
                                    <input
                                        type="number" min="0" max="120"
                                        value={localCleanupTime}
                                        onChange={(e) => setLocalCleanupTime(e.target.value)}
                                        className={`w-14 border-2 rounded-xl py-1 px-2 text-xs font-black outline-none transition-all
                                            ${String(room.defaultCleanupTime ?? 20) !== localCleanupTime
                                                ? 'bg-amber-50 border-amber-400 text-amber-600'
                                                : 'bg-slate-50 border-slate-100 text-slate-800 focus:border-blue-600'}`}
                                    />
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">perc</span>
                                </div>
                                <div className="bg-slate-200/70 p-1 rounded-2xl flex items-center shadow-inner">
                                    <button type="button" onClick={() => setSeatEditMode(v => !v)}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${seatEditMode ? 'bg-white text-blue-600 shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>
                                        Székek szerkesztése
                                    </button>
                                </div>

                            </div>

                            <button
                                type="button"
                                disabled={!room.isDeletable}
                                title={!room.isDeletable ? "A terem nem törölhető, mert tartozik hozzá vetítés!" : "Terem végleges törlése"}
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
                                className="bg-white border-2 border-slate-100 hover:border-red-500 text-slate-400 hover:text-red-500 px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-slate-100 disabled:hover:text-slate-400"
                            >
                                Terem törlése
                            </button>
                        </div>
                    </div>

                    {/* TÁJÉKOZTATÓ */}
                    <div className="px-8 py-4 border-b border-slate-100 bg-white">
                        <p className={`text-[10px] font-bold uppercase tracking-widest ${seatEditMode ? 'text-blue-600' : 'text-slate-400'}`}>
                            {seatEditMode
                                ? 'Kattints egy székre az inaktiváláshoz vagy az újraaktiváláshoz. A mentéssel lépnek életbe a változások.'
                                : 'A székek inaktiválásához kapcsold be a „Székek szerkesztése” gombot.'}
                        </p>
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
                                            if (!seat) {
                                                return <div key={`${x}-${y}`} className="w-10 h-10"></div>;
                                            }
                                            return (
                                                <div
                                                    key={`${x}-${y}`}
                                                    onClick={() => handleCellClick(x, y)}
                                                    className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center transition-all duration-200 border-2 text-white shadow-lg ${seatEditMode ? 'cursor-pointer hover:scale-110 active:scale-90' : 'cursor-default'} ${getSeatStyles(seat)}`}
                                                >
                                                    <span className={`text-[9px] font-black leading-none ${seat.isAvailable === false ? 'text-slate-500 line-through' : ''}`}>
                                                        {y}{String.fromCharCode(64 + x)}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="px-8 py-4 bg-slate-900 flex flex-wrap justify-center gap-8 items-center text-white">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-blue-600"></div>
                            <span className="text-[8px] font-black uppercase tracking-widest">Normal</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                            <span className="text-[8px] font-black uppercase tracking-widest">VIP</span>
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
        </div>
    );
}

export default RoomEditorModal;