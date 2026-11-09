import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import reservationService from '../../services/reservationService';

const formatTimeLeft = (seconds) =>
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const formatDateTime = (value) =>
    new Date(value).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function ActiveHoldBar() {
    const { user } = useAuth();
    const location = useLocation();
    const [hold, setHold] = useState(null);
    const [now, setNow] = useState(() => Date.now());
    const isCustomer = user?.role === 'Customer';

    useEffect(() => {
        if (!isCustomer) return;

        let alive = true;
        reservationService.getActiveHold()
            .then(data => {
                if (!alive) return;
                setNow(Date.now());
                setHold(data ? { ...data, expiresAt: Date.now() + data.secondsLeft * 1000 } : null);
            })
            .catch(() => {
                if (alive) setHold(null);
            });
        return () => { alive = false; };
    }, [isCustomer, location.pathname]);

    useEffect(() => {
        if (!hold) return;

        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [hold]);

    if (!isCustomer || !hold) return null;

    const secondsLeft = Math.max(0, Math.ceil((hold.expiresAt - now) / 1000));
    if (secondsLeft === 0) return null;

    if (location.pathname === `/foglalas/${hold.screeningId}`) return null;
    const onOtherBooking = location.pathname.startsWith('/foglalas/');

    return (
        <div className="bg-amber-400/10 border-b border-amber-400/30 px-8 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">Folyamatban lévő foglalás</span>
                <span className="text-[11px] font-black text-white uppercase tracking-tighter">{hold.movieTitle}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {formatDateTime(hold.startTime)} • {hold.roomName} • {hold.seatCount} szék
                </span>
                {onOtherBooking && (
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                        Másik vetítés foglalásának indításakor ez megszűnik
                    </span>
                )}
            </div>

            <div className="flex items-center gap-4">
                <span className="text-sm font-black text-amber-400 tabular-nums">{formatTimeLeft(secondsLeft)}</span>
                <Link to={`/foglalas/${hold.screeningId}`}
                    className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
                    Folytatás
                </Link>
            </div>
        </div>
    );
}

export default ActiveHoldBar;