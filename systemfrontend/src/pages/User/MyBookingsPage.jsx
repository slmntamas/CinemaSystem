import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import bookingService from '../../services/bookingService';

const STATUS = {
    Paid: ['Kifizetve', 'text-emerald-400'],
    Cancelled: ['Lemondva', 'text-slate-400'],
    Pending: ['Függőben', 'text-amber-300'],
    Failed: ['Sikertelen', 'text-red-400'],
    Refunded: ['Visszatérítve', 'text-blue-400'],
};

const TABS = [['upcoming', 'Közelgő'], ['past', 'Korábbi'], ['cancelled', 'Lemondott']];

const seatLabel = (t) => `${t.posY}${String.fromCharCode(64 + t.posX)}`;

const discountLabel = (multiplier) => {
    const percent = Math.round((1 - multiplier) * 100);
    if (!percent) return '';
    return percent > 0 ? ` −${percent}%` : ` +${-percent}%`;
};

const formatDateTime = (value) =>
    new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function MyBookingsPage() {
    const location = useLocation();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [tab, setTab] = useState('upcoming');
    const [now] = useState(() => Date.now());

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

    const isCancelled = (b) => b.bookingStatus === 'Cancelled';
    const isUpcoming = (b) => !isCancelled(b) && new Date(b.startTime).getTime() > now;

    const counts = {
        upcoming: bookings.filter(isUpcoming).length,
        past: bookings.filter(b => !isCancelled(b) && !isUpcoming(b)).length,
        cancelled: bookings.filter(isCancelled).length,
    };

    const shown = bookings.filter(b =>
        tab === 'cancelled' ? isCancelled(b)
            : tab === 'upcoming' ? isUpcoming(b)
                : !isCancelled(b) && !isUpcoming(b));

    return (
        <div className="bg-slate-950 text-white min-h-screen">
            <div className="max-w-4xl mx-auto px-8 py-14 space-y-8">
                <header>
                    <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Foglalásaim</h1>
                </header>

                {location.state?.success && (
                    <div className="bg-emerald-500/10 text-emerald-400 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-emerald-500/30">
                        Sikeres fizetés, a jegyeid az alábbi listában találod.
                    </div>
                )}

                {error && (
                    <div className="bg-red-500/10 text-red-400 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-500/30">
                        {error}
                    </div>
                )}

                <div className="flex p-1 bg-white/5 border border-white/10 rounded-2xl w-fit">
                    {TABS.map(([value, label]) => (
                        <button key={value} type="button" onClick={() => setTab(value)}
                            className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${tab === value ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'}`}>
                            {label} <span className="opacity-70">{counts[value]}</span>
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="py-24 text-center font-bold text-slate-500 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                        Adatok betöltése...
                    </div>
                ) : shown.length === 0 ? (
                    <div className="py-24 text-center rounded-[2rem] border border-dashed border-white/15 bg-white/5 space-y-4">
                        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">
                            {bookings.length === 0 ? 'Még nincs foglalásod.' : 'Ebben a kategóriában nincs foglalás.'}
                        </p>
                        {bookings.length === 0 && (
                            <Link to="/" className="text-[10px] font-black uppercase tracking-widest text-amber-400 hover:underline">Böngészd a műsort →</Link>
                        )}
                    </div>
                ) : (
                    <div className="space-y-6">
                        {shown.map(b => {
                            const [label, color] = STATUS[b.bookingStatus] || [b.bookingStatus, 'text-slate-400'];
                            return (
                                <div key={b.id} className={`flex flex-col sm:flex-row rounded-[2rem] bg-white/5 border border-white/10 overflow-hidden hover:border-amber-400/40 transition-all ${isCancelled(b) ? 'opacity-70' : ''}`}>

                                    {/* PLAKÁT */}
                                    <div className="sm:w-36 shrink-0 bg-slate-800">
                                        {b.posterUrl && <img src={b.posterUrl} alt="" className="w-full h-full object-cover max-h-52 sm:max-h-none" />}
                                    </div>

                                    {/* RÉSZLETEK */}
                                    <div className="flex-1 p-7 space-y-4 min-w-0">
                                        <div className="flex flex-wrap justify-between items-start gap-3">
                                            <div className="min-w-0">
                                                <Link to={`/film/${b.movieId}`} className="text-xl font-black text-white uppercase tracking-tighter hover:text-amber-400 transition-colors">
                                                    {b.movieTitle}
                                                </Link>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                                    {formatDateTime(b.startTime)} • {b.roomName}
                                                </p>
                                            </div>
                                            <span className={`text-[9px] font-black uppercase tracking-widest ${color}`}>{label}</span>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            {b.tickets.map((t, i) => (
                                                <span key={i} className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-[10px] font-black text-slate-200 uppercase tracking-wider">
                                                    {seatLabel(t)} <span className="text-slate-500">•</span> {t.ticketType || 'Jegy'}{discountLabel(t.discountMultiplier)} <span className="text-amber-400 ml-1">{t.finalPrice.toLocaleString('hu-HU')} Ft</span>
                                                </span>
                                            ))}
                                        </div>

                                        <div className="flex flex-wrap justify-between items-center gap-4 pt-4 border-t border-dashed border-white/15">
                                            <div>
                                                <span className="text-2xl font-black text-amber-400 tracking-tighter">{b.totalPrice.toLocaleString('hu-HU')} Ft</span>
                                                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Foglalás #{b.id}</p>
                                            </div>
                                            {b.canCancel ? (
                                                <button type="button" onClick={() => handleCancel(b)}
                                                    className="bg-transparent border-2 border-white/10 hover:border-red-500 text-slate-400 hover:text-red-400 px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95">
                                                    Lemondás
                                                </button>
                                            ) : b.bookingStatus === 'Paid' && isUpcoming(b) ? (
                                                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">A lemondási határidő lejárt</span>
                                            ) : b.bookingStatus === 'Paid' ? (
                                                <Link to="/ertekeleseim" state={{ movieId: b.movieId }}
                                                    className="bg-transparent border-2 border-white/10 hover:border-amber-400 text-slate-400 hover:text-amber-400 px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95">
                                                    Értékelés
                                                </Link>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}

export default MyBookingsPage;