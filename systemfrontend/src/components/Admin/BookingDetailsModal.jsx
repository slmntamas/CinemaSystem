import { useState } from 'react';
import userAdminService from '../../services/userAdminService';

const STATUS = {
    Paid: ['Kifizetve', 'bg-emerald-50 text-emerald-600 border-emerald-100'],
    Cancelled: ['Lemondva', 'bg-slate-100 text-slate-400 border-slate-200'],
    Pending: ['Függőben', 'bg-amber-50 text-amber-600 border-amber-100'],
    Failed: ['Sikertelen', 'bg-red-50 text-red-500 border-red-100'],
    Refunded: ['Visszatérítve', 'bg-blue-50 text-blue-600 border-blue-100'],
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

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

function BookingDetailsModal({ booking, isOpen, onClose, onReload, onOpenUser }) {
    const [busy, setBusy] = useState(false);

    if (!isOpen || !booking) return null;

    const [label, color] = STATUS[booking.bookingStatus] || [booking.bookingStatus, 'bg-slate-100 text-slate-400 border-slate-200'];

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
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[110] flex items-center justify-center p-4 overflow-y-auto leading-relaxed text-left">
            <div className="bg-white w-full max-w-3xl rounded-[3rem] shadow-2xl overflow-hidden my-auto border border-slate-200">

                {/* FEJLÉC */}
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Foglalás #{booking.id}</h2>
                            <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${color}`}>
                                {label}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Foglalva: {formatDateTime(booking.bookingTime)}</span>
                            {booking.userId ? (
                                <button type="button" onClick={() => onOpenUser(booking.userId)}
                                    className="text-[10px] font-bold text-blue-500 uppercase tracking-widest hover:underline">
                                    {booking.userName} • felhasználó megnyitása
                                </button>
                            ) : (
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Törölt felhasználó</span>
                            )}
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

                    {/* VETÍTÉS */}
                    <section className="space-y-4">
                        <SectionTitle>Vetítés</SectionTitle>
                        <h3 className="text-2xl font-black tracking-tighter text-slate-900 uppercase">{booking.movieTitle}</h3>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <InfoCard label="Időpont">
                                <p className="font-black text-slate-800 text-xs">{formatDateTime(booking.startTime)}</p>
                            </InfoCard>
                            <InfoCard label="Terem">
                                <p className="font-black text-slate-800 text-xs uppercase">{booking.roomName}</p>
                            </InfoCard>
                            <InfoCard label="Hang / felirat">
                                <p className="font-black text-slate-800 text-xs uppercase">
                                    {booking.audioLanguage}{booking.subtitleLanguage ? ` / ${booking.subtitleLanguage}` : ''}
                                </p>
                            </InfoCard>
                        </div>
                    </section>

                    {/* JEGYEK */}
                    <section className="space-y-4">
                        <SectionTitle>Jegyek ({booking.tickets.length})</SectionTitle>
                        <div className="space-y-2">
                            {booking.tickets.map((t, i) => (
                                <div key={i} className="flex justify-between items-center bg-slate-50 px-4 py-3 rounded-xl">
                                    <div>
                                        <span className="text-[11px] font-black text-slate-700 uppercase">{seatLabel(t)}</span>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-3">
                                            {t.seatType || 'Szék'} • {t.ticketType || 'Jegy'}
                                        </span>
                                    </div>
                                    <span className="text-[11px] font-black text-slate-900">{t.finalPrice.toLocaleString('hu-HU')} Ft</span>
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
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50 rounded-[2rem] border border-slate-100 p-6">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    {booking.canCancel
                                        ? 'A lemondás után a székek felszabadulnak, a jegyek előzményként megmaradnak.'
                                        : 'A lemondási határidő lejárt (a vetítés előtt legfeljebb 1 órával mondható le).'}
                                </p>
                                {booking.canCancel && (
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={handleCancel}
                                        className="px-6 py-3 bg-red-50 text-red-600 border-2 border-red-200 hover:bg-red-600 hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50"
                                    >
                                        {busy ? 'Folyamatban...' : 'Foglalás lemondása'}
                                    </button>
                                )}
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}

export default BookingDetailsModal;