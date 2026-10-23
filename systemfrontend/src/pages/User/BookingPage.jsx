import { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import reservationService from '../../services/reservationService';
import bookingService from '../../services/bookingService';

const formatDateTime = (value) =>
    new Date(value).toLocaleString('hu-HU', { weekday: 'long', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

const formatTimer = (total) =>
    `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

const getErrorMessage = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

const seatLabel = (seat) => `${seat.posY}${String.fromCharCode(64 + seat.posX)}`;

// A székméret a terem oszlopszámához igazodik (20-40 px)
const getSeatSize = (columns) => Math.max(20, Math.min(40, Math.floor(640 / columns) - 4));

const seatClass = (seat, isSelected) => {
    if (seat.status === 'taken' || seat.status === 'unavailable')
        return 'bg-slate-200 border-slate-200 text-slate-300 cursor-not-allowed';
    if (seat.status === 'mine')
        return 'bg-emerald-500 border-emerald-600 text-white shadow-lg shadow-emerald-200 cursor-default';
    if (isSelected)
        return 'bg-slate-900 border-slate-900 text-white shadow-lg scale-110';
    return seat.seatTypeId === 4
        ? 'bg-amber-500 border-amber-600 text-white hover:scale-110'
        : 'bg-blue-600 border-blue-700 text-white hover:scale-110';
};

function BookingPage() {
    const { screeningId } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [ticketInfo, setTicketInfo] = useState(null);
    const [choices, setChoices] = useState({});
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [selectedIds, setSelectedIds] = useState([]);
    const [deadline, setDeadline] = useState(null);
    const [secondsLeft, setSecondsLeft] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');

    const load = useCallback(async () => {
        try {
            const result = await reservationService.getScreening(screeningId);
            setData(result);
            setSecondsLeft(result.mySecondsLeft);
            setDeadline(result.mySecondsLeft != null ? Date.now() + result.mySecondsLeft * 1000 : null);
            setLoadError('');
        } catch (err) {
            setLoadError(getErrorMessage(err, 'A vetítés nem tölthető be.'));
        } finally {
            setLoading(false);
        }
    }, [screeningId]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        const loadTypes = async () => {
            try {
                setTicketInfo(await bookingService.getTicketTypes());
            } catch (err) {
                console.error("Hiba a jegytípusok betöltésekor:", err);
            }
        };
        loadTypes();
    }, []);

    // Visszaszámláló a szerver által adott hátralévő időből
    useEffect(() => {
        if (deadline === null) return;

        const id = setInterval(() => {
            const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            setSecondsLeft(left);
            if (left === 0) {
                clearInterval(id);
                setNotice('A foglalás lejárt, a helyek felszabadultak.');
                load();
            }
        }, 1000);

        return () => clearInterval(id);
    }, [deadline, load]);

    if (loading) {
        return (
            <div className="py-40 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                Adatok betöltése...
            </div>
        );
    }

    if (loadError || !data) {
        return (
            <div className="py-40 text-center space-y-4">
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">{loadError || 'A vetítés nem található.'}</p>
                <Link to="/filmek" className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:underline">← Vissza a filmekhez</Link>
            </div>
        );
    }

    const { screening, seats } = data;
    const hasHold = secondsLeft !== null;
    const seatSize = getSeatSize(screening.totalColumns);
    const gap = seatSize < 30 ? 4 : 8;

    // Jegytípusok: a gyermekjegy csak a megengedett korhatárig választható
    const allowedTypes = (ticketInfo?.types || []).filter(
        t => !t.isChild || (screening.ageRating >= 0 && screening.ageRating <= ticketInfo.childMaxAgeRating)
    );
    const defaultTypeId = allowedTypes[0]?.id;
    const typeOf = (seat) => {
        const chosen = choices[seat.id];
        return allowedTypes.some(t => t.id === chosen) ? chosen : defaultTypeId;
    };
    const discountOf = (seat) =>
        allowedTypes.find(t => t.id === typeOf(seat))?.discountMultiplier ?? 1;
    const ticketPrice = (seat) => Math.round(seat.price * discountOf(seat));

    const seatAt = (x, y) => seats.find(s => s.posX === x && s.posY === y);
    const mySeats = seats.filter(s => s.status === 'mine');
    const selectedSeats = seats.filter(s => selectedIds.includes(s.id) && s.status === 'free');
    const shownSeats = hasHold ? mySeats : selectedSeats;
    const total = hasHold
        ? mySeats.reduce((sum, s) => sum + ticketPrice(s), 0)
        : selectedSeats.reduce((sum, s) => sum + s.price, 0);
    const hasDiscount = hasHold && mySeats.some(s => discountOf(s) < 1);

    const toggleSeat = (seat) => {
        if (hasHold || seat.status !== 'free') return;
        setActionError('');

        if (selectedIds.includes(seat.id)) {
            setSelectedIds(selectedIds.filter(id => id !== seat.id));
        } else if (selectedSeats.length >= screening.maxSeats) {
            setActionError(`Egyszerre legfeljebb ${screening.maxSeats} szék foglalható.`);
        } else {
            setSelectedIds([...selectedIds, seat.id]);
        }
    };

    const handleHold = async () => {
        setSubmitting(true);
        setActionError('');
        setNotice('');
        try {
            await reservationService.hold(screeningId, selectedSeats.map(s => s.id));
            setSelectedIds([]);
            await load();
        } catch (err) {
            setActionError(getErrorMessage(err, 'Nem sikerült a lefoglalás!'));
            await load();
        } finally {
            setSubmitting(false);
        }
    };

    const handleRelease = async () => {
        setSubmitting(true);
        setActionError('');
        setNotice('');
        try {
            await reservationService.release(screeningId);
            setChoices({});
            await load();
        } catch (err) {
            setActionError(getErrorMessage(err, 'Nem sikerült a visszavonás!'));
        } finally {
            setSubmitting(false);
        }
    };

    const handlePay = async () => {
        setSubmitting(true);
        setActionError('');
        setNotice('');
        try {
            await bookingService.checkout(
                screeningId,
                mySeats.map(s => ({ seatId: s.id, ticketTypeId: typeOf(s) }))
            );
            navigate('/foglalasaim', { state: { success: true } });
        } catch (err) {
            setActionError(getErrorMessage(err, 'A fizetés nem sikerült!'));
            await load();
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
            <Link to={`/film/${screening.movieId}`} className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-blue-600 transition-colors">
                ← Vissza a filmhez
            </Link>

            <header>
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Jegyfoglalás</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                <div className="flex flex-wrap items-center gap-3 mt-4">
                    <span className="text-lg font-black text-slate-900 uppercase tracking-tighter">{screening.movieTitle}</span>
                    <span className="px-3 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-slate-700 uppercase">{formatDateTime(screening.startTime)}</span>
                    <span className="px-3 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-slate-700 uppercase">{screening.roomName}</span>
                    <span className="px-3 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-bold text-slate-400 uppercase">
                        Hang: {screening.audioLanguage}{screening.subtitleLanguage ? ` • Felirat: ${screening.subtitleLanguage}` : ''}
                    </span>
                </div>
            </header>

            <div className="flex flex-col lg:flex-row gap-8 items-start">

                {/* SZÉKTÉRKÉP */}
                <div className="flex-1 w-full space-y-6">
                    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-6 overflow-x-auto">
                        <div className="flex flex-col items-center mx-auto" style={{ gap }}>
                            <div className="w-2/3 h-2 bg-slate-200 rounded-full mb-12 relative">
                                <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[9px] font-black text-slate-300 uppercase tracking-[0.6em]">VÁSZON</span>
                            </div>

                            {Array.from({ length: screening.totalRows }, (_, i) => i + 1).map(y => (
                                <div key={y} className="flex justify-center" style={{ gap }}>
                                    {Array.from({ length: screening.totalColumns }, (_, i) => i + 1).map(x => {
                                        const seat = seatAt(x, y);
                                        const boxStyle = { width: seatSize, height: seatSize };
                                        if (!seat) return <div key={`${x}-${y}`} style={boxStyle}></div>;

                                        const isSelected = selectedIds.includes(seat.id) && seat.status === 'free';
                                        return (
                                            <button
                                                key={`${x}-${y}`}
                                                type="button"
                                                onClick={() => toggleSeat(seat)}
                                                title={`${seatLabel(seat)} • ${seat.seatTypeName} • ${seat.price.toLocaleString('hu-HU')} Ft`}
                                                style={boxStyle}
                                                className={`rounded-lg border-2 flex items-center justify-center transition-all duration-200 active:scale-90 ${seatClass(seat, isSelected)}`}
                                            >
                                                <span className={`${seatSize < 30 ? 'text-[7px]' : 'text-[9px]'} font-black leading-none`}>{seatLabel(seat)}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* JELMAGYARÁZAT */}
                    <div className="flex flex-wrap items-center gap-6 px-2">
                        {[
                            ['bg-blue-600', 'Normal'],
                            ['bg-amber-500', 'VIP'],
                            ['bg-slate-900', 'Kiválasztott'],
                            ['bg-emerald-500', 'Saját foglalás'],
                            ['bg-slate-200', 'Foglalt']
                        ].map(([color, label]) => (
                            <div key={label} className="flex items-center gap-2">
                                <div className={`w-3 h-3 rounded-full ${color}`}></div>
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ÖSSZESÍTŐ */}
                <aside className="w-full lg:w-80 flex-shrink-0 lg:sticky lg:top-24 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8 space-y-6">
                    <h2 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">
                        {hasHold ? 'Jegyek' : 'Kiválasztott helyek'}
                    </h2>

                    {hasHold && (
                        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 text-center">
                            <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Foglalás érvényes még</p>
                            <p className="text-3xl font-black text-emerald-600 tracking-tighter mt-1">{formatTimer(secondsLeft)}</p>
                        </div>
                    )}

                    {notice && (
                        <div className="bg-amber-50 text-amber-600 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-amber-100">
                            {notice}
                        </div>
                    )}

                    {actionError && (
                        <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-100">
                            {actionError}
                        </div>
                    )}

                    {shownSeats.length === 0 ? (
                        <p className="text-[10px] font-bold text-slate-300 uppercase italic">Kattints a szabad székekre a kiválasztáshoz.</p>
                    ) : (
                        <div className="space-y-2">
                            {shownSeats.map(s => (
                                <div key={s.id} className="bg-slate-50 px-4 py-3 rounded-xl space-y-2">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-black text-slate-700 uppercase">{seatLabel(s)} • {s.seatTypeName}</span>
                                        <span className="text-[10px] font-black text-slate-900">
                                            {(hasHold ? ticketPrice(s) : s.price).toLocaleString('hu-HU')} Ft
                                        </span>
                                    </div>
                                    {hasHold && allowedTypes.length > 0 && (
                                        <select
                                            value={typeOf(s)}
                                            onChange={(e) => setChoices({ ...choices, [s.id]: Number(e.target.value) })}
                                            className="w-full bg-white border-2 border-slate-100 rounded-xl py-2 px-3 text-[10px] font-black uppercase outline-none focus:border-blue-600 transition-all"
                                        >
                                            {allowedTypes.map(t => (
                                                <option key={t.id} value={t.id}>{t.name}</option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex justify-between items-end pt-4 border-t border-slate-100">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Összesen</span>
                        <span className="text-2xl font-black text-emerald-600 tracking-tighter">{total.toLocaleString('hu-HU')} Ft</span>
                    </div>

                    {!hasHold && (
                        <p className="text-[9px] font-bold text-slate-300 uppercase tracking-wider -mt-3">Felnőtt jegyárral számolva, a jegytípust a lefoglalás után választhatod.</p>
                    )}
                    {hasDiscount && (
                        <p className="text-[9px] font-bold text-amber-500 uppercase tracking-wider -mt-3">
                            A kedvezményes jegyekhez belépéskor igazolvány vagy életkor igazolása szükséges.
                        </p>
                    )}

                    {hasHold ? (
                        <div className="space-y-3">
                            <button
                                type="button"
                                disabled={submitting || allowedTypes.length === 0}
                                onClick={handlePay}
                                className="w-full bg-slate-900 hover:bg-blue-700 text-white font-black py-4 rounded-2xl text-[10px] tracking-widest uppercase transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {submitting ? 'Feldolgozás...' : `Fizetés • ${total.toLocaleString('hu-HU')} Ft`}
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleRelease}
                                className="w-full bg-white border-2 border-slate-100 hover:border-red-500 hover:bg-red-50 text-slate-400 hover:text-red-600 font-black py-3 rounded-2xl text-[10px] tracking-widest uppercase transition-all active:scale-95 disabled:opacity-50"
                            >
                                Foglalás visszavonása
                            </button>
                            <p className="text-[9px] font-bold text-slate-300 uppercase tracking-wider text-center">
                                Szimulált fizetés, nem terheljük a kártyádat.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <button
                                type="button"
                                disabled={selectedSeats.length === 0 || submitting}
                                onClick={handleHold}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-4 rounded-2xl text-[10px] tracking-widest uppercase transition-all shadow-lg shadow-blue-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {submitting ? 'Lefoglalás...' : 'Helyek lefoglalása'}
                            </button>
                            <p className="text-[9px] font-bold text-slate-300 uppercase tracking-wider text-center">
                                A helyeket {screening.holdMinutes} percig tartjuk számodra.
                            </p>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}

export default BookingPage;