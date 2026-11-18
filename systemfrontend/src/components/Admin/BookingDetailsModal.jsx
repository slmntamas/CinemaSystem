import { useState } from 'react';
import userAdminService from '../../services/userAdminService';

const STATUS = {
    Paid: ['Kifizetve', 'text-emerald-600'],
    Cancelled: ['Lemondva', 'text-slate-400'],
    Pending: ['Függőben', 'text-amber-600'],
    Failed: ['Sikertelen', 'text-red-500'],
    Refunded: ['Visszatérítve', 'text-blue-600'],
};

const SectionTitle = ({ children }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
    </div>
);

const InfoCard = ({ label, children }) => (
    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
        <span className="text-[9px] font-black text-slate-400 uppercase block mb-1">{label}</span>
        {children}
    </div>
);

const seatLabel = (t) => `${t.posY}${String.fromCharCode(64 + t.posX)}`;

const discountLabel = (multiplier) => {
    const percent = Math.round((1 - multiplier) * 100);
    if (!percent) return '';
    return percent > 0 ? ` −${percent}%` : ` +${-percent}%`;
};

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

function BookingDetailsModal({ booking, isOpen, onClose, onReload, onOpenUser }) {
    const [busy, setBusy] = useState(false);

    if (!isOpen || !booking) return null;

    const [label, color] = STATUS[booking.bookingStatus] || [booking.bookingStatus, 'text-slate-400'];

    const handleCancel = async () => {
        if (!window.confirm(`Biztosan lemondod a(z) #${booking.id} foglalást (${booking.movieTitle})? A székek felszabadulnak.`)) return;
        setBusy(true);
        try {
            await userAdminService.cancelBooking(booking.id);
            await onReload();
        } catch (err) {
            alert(typeof err.response?.data === 'string' ? err.response.data : 'A lemondás nem sikerült.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[150] flex items-center justify-center p-4 overflow-y-auto leading-relaxed text-left">
            <div className="bg-white w-full max-w-3xl rounded-[3rem] shadow-2xl overflow-hidden my-auto border border-slate-200">

                {/* FEJLÉC */}
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Foglalás</h2>
                            <span className={`text-[9px] font-black uppercase tracking-widest ${color}`}>
                                {label}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ID: {booking.id}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Foglalva: {formatDateTime(booking.bookingTime)}</span>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        className="w-10 h-10 shrink-0 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl"
                    >
                        ✕
                    </button>
                </div>

                <div className="p-8 space-y-10">
                    {/* FELHASZNÁLÓ */}
                    <section className="space-y-4">
                        <SectionTitle>Felhasználó</SectionTitle>
                        {booking.userId ? (
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div>
                                    <p className="text-sm font-black text-slate-900 uppercase tracking-tighter">
                                        {booking.fullName || booking.userName || 'Törölt felhasználó'}
                                    </p>
                                    {booking.email && (
                                        <p className="text-[10px] font-bold text-blue-500 tracking-widest mt-0.5">{booking.email}</p>
                                    )}
                                </div>
                                <button type="button" onClick={() => onOpenUser(booking.userId)}
                                    className="px-5 py-2.5 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-500 hover:text-blue-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
                                    Felhasználó megnyitása
                                </button>
                            </div>
                        ) : (
                            <p className="text-[10px] font-bold text-slate-300 uppercase italic">Törölt felhasználó</p>
                        )}
                    </section>

                    {/* VETÍTÉS */}
                    <section className="space-y-4">
                        <SectionTitle>Vetítés</SectionTitle>
                        <h3 className="text-2xl font-black tracking-tighter text-slate-900 uppercase">{booking.movieTitle}</h3>

                        <div className="rounded-[2rem] border border-slate-100 bg-slate-50/60 overflow-hidden">
                            <div className="grid grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr_1fr] divide-x divide-slate-200 py-5 gap-y-4">
                                <div className="px-6">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Időpont</p>
                                    <p className="text-sm font-black text-slate-900 leading-tight whitespace-nowrap">
                                        {new Date(booking.startTime).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' })}
                                    </p>
                                    <p className="text-sm font-black text-blue-600 leading-tight">
                                        {new Date(booking.startTime).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                </div>
                                <div className="px-6">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Terem</p>
                                    <p className="text-sm font-black text-slate-900 uppercase leading-tight">{booking.roomName}</p>
                                </div>
                                <div className="px-6">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Hang</p>
                                    <p className="text-sm font-black text-slate-900 uppercase leading-tight">{booking.audioLanguage || '—'}</p>
                                </div>
                                <div className="px-6">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Felirat</p>
                                    {booking.subtitleLanguage ? (
                                        <p className="text-sm font-black text-slate-900 uppercase leading-tight">{booking.subtitleLanguage}</p>
                                    ) : (
                                        <p className="text-sm font-bold text-slate-300 uppercase leading-tight">Nincs felirat</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* JEGYEK */}
                    <section className="space-y-4">
                        <SectionTitle>Jegyek – {booking.tickets.length}</SectionTitle>
                        <div className="space-y-2">
                            {booking.tickets.map((t, i) => (
                                <div key={i} className="flex justify-between items-center bg-slate-50 px-4 py-3 rounded-xl">
                                    <div>
                                        <span className="text-[10px] font-bold text-blue-600 tracking-widest mr-3">ID: {t.id}</span>
                                        <span className="text-[11px] font-black text-slate-700 uppercase">{seatLabel(t)}</span>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-3">
                                            {t.seatType || 'Szék'} • {t.ticketType || 'Jegy'}{discountLabel(t.discountMultiplier)}
                                        </span>
                                    </div>
                                    <span className="text-[11px] font-black text-slate-900">
                                        {t.seatPrice != null && t.discountMultiplier !== 1 && (
                                            <span className="text-slate-300 line-through font-bold mr-2">{t.seatPrice.toLocaleString('hu-HU')} Ft</span>
                                        )}
                                        {t.finalPrice.toLocaleString('hu-HU')} Ft
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="flex justify-between items-end pt-4 border-t border-slate-100">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Végösszeg</span>
                            <span className="text-2xl font-black text-emerald-600 tracking-tighter">{booking.totalPrice.toLocaleString('hu-HU')} Ft</span>
                        </div>
                    </section>

                    {/* LEMONDÁS */}
                    {booking.bookingStatus === 'Paid' && (
                        <section className="space-y-4">
                            <SectionTitle>Lemondás</SectionTitle>
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    {booking.canCancel
                                        ? 'A lemondás után a székek felszabadulnak.'
                                        : 'A lemondási határidő lejárt (a vetítés előtt legfeljebb 1 órával mondható le).'}
                                </p>
                                <button
                                    type="button"
                                    disabled={busy || !booking.canCancel}
                                    onClick={handleCancel}
                                    className="bg-white border-2 border-slate-100 hover:border-red-500 text-slate-400 hover:text-red-500 px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-slate-100 disabled:hover:text-slate-400"
                                >
                                    {busy ? 'Folyamatban...' : 'Foglalás lemondása'}
                                </button>
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}

export default BookingDetailsModal;