import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import bookingService from '../../services/bookingService';

const STATUS = {
    Paid: ['Kifizetve', 'bg-emerald-50 text-emerald-600 border-emerald-100'],
    Cancelled: ['Lemondva', 'bg-slate-100 text-slate-400 border-slate-200'],
    Pending: ['Függőben', 'bg-amber-50 text-amber-600 border-amber-100'],
    Failed: ['Sikertelen', 'bg-red-50 text-red-500 border-red-100'],
    Refunded: ['Visszatérítve', 'bg-blue-50 text-blue-600 border-blue-100'],
};

const seatLabel = (t) => `${t.posY}${String.fromCharCode(64 + t.posX)}`;

const formatDateTime = (value) =>
    new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function MyBookingsPage() {
    const location = useLocation();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        try {
            setBookings(await bookingService.getMine());
        } catch (err) {
            console.error("Hiba a foglalások betöltésekor:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const handleCancel = async (booking) => {
        if (!window.confirm(`Biztosan lemondod a(z) ${booking.movieTitle} foglalást?`)) return;
        setError('');
        try {
            await bookingService.cancel(booking.id);
            await load();
        } catch (err) {
            setError(typeof err.response?.data === 'string' ? err.response.data : 'A lemondás nem sikerült.');
        }
    };

    return (
        <div className="max-w-4xl mx-auto px-8 py-12 space-y-10">
            <header>
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Foglalásaim</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
            </header>

            {location.state?.success && (
                <div className="bg-emerald-50 text-emerald-600 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-emerald-100">
                    Sikeres fizetés, a jegyeid az alábbi listában találod.
                </div>
            )}

            {error && (
                <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-100">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="py-24 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                    Adatok betöltése...
                </div>
            ) : bookings.length === 0 ? (
                <div className="py-24 text-center bg-white rounded-[2.5rem] border border-dashed border-slate-200 space-y-4">
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">Még nincs foglalásod.</p>
                    <Link to="/" className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:underline">Böngészd a műsort →</Link>
                </div>
            ) : (
                <div className="space-y-6">
                    {bookings.map(b => {
                        const [label, color] = STATUS[b.bookingStatus] || [b.bookingStatus, 'bg-slate-100 text-slate-400 border-slate-200'];
                        return (
                            <div key={b.id} className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8 space-y-5">
                                <div className="flex flex-wrap justify-between items-start gap-4">
                                    <div>
                                        <Link to={`/film/${b.movieId}`} className="text-xl font-black text-slate-900 uppercase tracking-tighter hover:text-blue-600 transition-colors">
                                            {b.movieTitle}
                                        </Link>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                            {formatDateTime(b.startTime)} • {b.roomName}
                                        </p>
                                        <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest mt-0.5">Foglalás #{b.id}</p>
                                    </div>
                                    <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${color}`}>
                                        {label}
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    {b.tickets.map((t, i) => (
                                        <div key={i} className="flex justify-between items-center bg-slate-50 px-4 py-2 rounded-xl">
                                            <span className="text-[10px] font-black text-slate-700 uppercase">
                                                {seatLabel(t)} • {t.ticketType || 'Jegy'}
                                            </span>
                                            <span className="text-[10px] font-black text-slate-900">{t.finalPrice.toLocaleString('hu-HU')} Ft</span>
                                        </div>
                                    ))}
                                </div>

                                <div className="flex flex-wrap justify-between items-center gap-4 pt-4 border-t border-slate-100">
                                    <span className="text-lg font-black text-emerald-600 tracking-tighter">{b.totalPrice.toLocaleString('hu-HU')} Ft</span>
                                    {b.canCancel ? (
                                        <button
                                            type="button"
                                            onClick={() => handleCancel(b)}
                                            className="bg-white border-2 border-slate-100 hover:border-red-500 hover:bg-red-50 text-slate-400 hover:text-red-600 px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95"
                                        >
                                            Lemondás
                                        </button>
                                    ) : b.bookingStatus === 'Paid' ? (
                                        <span className="text-[9px] font-bold text-slate-300 uppercase tracking-wider">A lemondási határidő lejárt (a vetítés előtt 1 óra)</span>
                                    ) : null}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default MyBookingsPage;