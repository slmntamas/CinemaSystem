import { useState, useEffect, useCallback } from 'react';
import roomService from '../../services/roomService';
import RoomAddModal from '../../components/Admin/RoomAddModal';
import SeatEditorModal from '../../components/Admin/RoomEditorModal';

function HallsPage() {
    const [rooms, setRooms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [selectedRoomForEditor, setSelectedRoomForEditor] = useState(null);
    const [isEditorOpen, setIsEditorOpen] = useState(false);

    const fetchRooms = useCallback(async () => {
        setLoading(true);
        try {
            const data = await roomService.getAllRooms();
            setRooms(data);
        } catch (err) {
            console.error("Hiba a termek betöltésekor:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    const handleDeleteRoom = async (room) => {
        if (!room.isDeletable) return;
        if (!window.confirm(`Biztosan törlöd a(z) ${room.roomName} termet? Ez végleges.`)) return;

        try {
            await roomService.deleteRoom(room.id);
            fetchRooms(); 
        } catch (error) {
            alert(error.response?.data || "Hiba történt a törlés során!");
        }
    };

    useEffect(() => {
        fetchRooms();
    }, [fetchRooms]);

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="flex justify-between items-end mb-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">
                        Termek és Székek
                    </h1>
                    <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                </div>

                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black py-3 px-6 rounded-xl transition-all shadow-lg text-[10px] tracking-widest uppercase active:scale-95"
                >
                    + ÚJ TEREM LÉTREHOZÁSA
                </button>
            </header>

            {/* TÁBLÁZAT */}
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50/50">
                        <tr>
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Terem információk</th>
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Rácsméret</th>
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Kapacitás</th>
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Állapot</th>
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Kezelés</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {loading ? (
                            <tr>
                                <td colSpan="5" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                                    Adatok szinkronizálása...
                                </td>
                            </tr>
                        ) : rooms.length > 0 ? (
                            rooms.map(room => (
                                <tr key={room.id} className="hover:bg-slate-50/50 transition-all group">
                                    {/* TEREM NEVE */}
                                    <td className="p-5">
                                        <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">
                                            {room.roomName}
                                        </h5>
                                        <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest mt-0.5">
                                            ID: #{room.id}
                                        </p>
                                    </td>

                                    {/* RÁCSMÉRET (SOR x OSZLOP) */}
                                    <td className="p-5 text-center">
                                        <div className="inline-flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl">
                                            <span className="text-[10px] font-black text-slate-700">
                                                {room.totalRows} <span className="text-slate-400 mx-0.5">×</span> {room.totalColumns}
                                            </span>
                                        </div>
                                    </td>

                                    {/* KAPACITÁS */}
                                    <td className="p-5 text-center">
                                        <div className="flex flex-col items-center">
                                            <span className="text-sm font-black text-slate-900">{room.seatCount}</span>
                                            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">AKTÍV SZÉK</span>
                                        </div>
                                    </td>

                                    {/* ÁLLAPOT */}
                                    <td className="p-5 text-center">
                                        <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${room.isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-slate-100 text-slate-400'}`}>
                                            {room.isActive ? 'Aktív' : 'Inaktív'}
                                        </span>
                                    </td>
                                    
                                    
                                    
                                    {/* MŰVELETEK GOMBOK */}
                                    <td className="p-5 text-right space-x-2">
                                        <button
                                            onClick={() => {
                                                setSelectedRoomForEditor(room);
                                                setIsEditorOpen(true);
                                            }}
                                            className="bg-slate-900 hover:bg-blue-600 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-sm"
                                        >
                                            Szerkesztés
                                        </button>

                                        {/* Törlés gomb okos tiltással */}
                                        <button
                                            onClick={() => handleDeleteRoom(room)}
                                            disabled={!room.isDeletable}
                                            title={!room.isDeletable ? "A terem nem törölhető, mert már tartozik hozzá vetítés!" : "Terem végleges törlése"}
                                            className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all shadow-sm
                                                ${room.isDeletable
                                                    ? 'bg-white border-2 border-slate-100 hover:border-red-500 text-slate-400 hover:text-red-600 hover:bg-red-50 active:scale-95'
                                                    : 'bg-slate-100 border-2 border-slate-100 text-slate-300 cursor-not-allowed opacity-50'}`}
                                        >
                                            Törlés
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="5" className="py-20 text-center text-slate-400 font-bold text-xs italic tracking-widest uppercase">
                                    Nincsenek még létrehozott termek.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* ÚJ TEREM MODAL */}
            <RoomAddModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onSuccess={fetchRooms}
            />

            {/* SZÉKTÉRKÉP SZERKESZTŐ MODAL */}
            <SeatEditorModal
                room={selectedRoomForEditor}
                isOpen={isEditorOpen}
                onClose={() => {
                    setIsEditorOpen(false);
                    setSelectedRoomForEditor(null);
                }}
                onUpdate={fetchRooms}
            />
        </div>
    );
}

export default HallsPage;