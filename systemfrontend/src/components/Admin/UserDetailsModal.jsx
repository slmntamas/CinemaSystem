import { useState } from 'react';
import userAdminService from '../../services/userAdminService';
import BookingDetailsModal from './BookingDetailsModal';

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

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' }) : '—';

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const getErrorMessage = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

function UserDetailsModal({ user, isOpen, onClose, onReload }) {
    const [busy, setBusy] = useState(false);
    const [bookingsOpen, setBookingsOpen] = useState(true);
    const [selectedBookingId, setSelectedBookingId] = useState(null);

    if (!isOpen || !user) return null;

    const name = [user.lastName, user.firstName].filter(Boolean).join(' ');
    const isSuspended = user.status === 'Suspended';
    const isDeleted = user.status === 'Deleted';
    const canManage = user.role === 'Customer' && !isDeleted;

    const handleSuspend = async () => {
        if (!window.confirm(`Biztosan felfüggeszted a(z) ${user.userName} fiókját? Nem fog tudni belépni, a meglévő foglalásai és jegyei megmaradnak.`)) return;
        setBusy(true);
        try {
            await userAdminService.suspend(user.id);
            await onReload(user.id);
        } catch (err) {
            alert(getErrorMessage(err, 'A felfüggesztés nem sikerült.'));
        } finally {
            setBusy(false);
        }
    };

    const handleUnsuspend = async () => {
        if (!window.confirm(`Biztosan feloldod a(z) ${user.userName} felfüggesztését?`)) return;
        setBusy(true);
        try {
            await userAdminService.unsuspend(user.id);
            await onReload(user.id);
        } catch (err) {
            alert(getErrorMessage(err, 'A feloldás nem sikerült.'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[140] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={onClose}></div>
            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <div className="relative bg-white w-full max-w-4xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200">

                {/* FEJLÉC */}
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                        <span className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-black uppercase shrink-0">
                            {user.userName?.[0] || '?'}
                        </span>
                        <div className="min-w-0">
                                <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase truncate">{name || user.userName || 'Törölt felhasználó'}</h2>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ID: {user.id}</span>
                                    {user.userName && (
                                        <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">@{user.userName}</span>
                                    )}
                                    {user.email && (
                                        <span className="text-[10px] font-bold text-blue-500 tracking-widest">{user.email}</span>
                                    )}
                                <span className={`text-[10px] font-black uppercase tracking-widest ${isSuspended ? 'text-red-500' : 'text-slate-500'}`}>
                                    {isSuspended ? 'Felfüggesztve' : user.role}
                                </span>
                                {isDeleted && (
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                        Törölve: {formatDateTime(user.deletedAt)}
                                    </span>
                                )}
                            </div>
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
                    

                    {/* SZEMÉLYES ADATOK */}
                    <section className="space-y-4">
                        <SectionTitle>Személyes adatok</SectionTitle>

                        <div className="rounded-[2rem] border border-slate-100 bg-slate-50/60 overflow-hidden">
                            <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-slate-200 py-5 gap-y-4">
                                {[
                                    ['Felhasználónév', user.userName || '—'],
                                    ['Születési dátum', formatDate(user.birthDate)],
                                    ['Kor', user.age ?? '—'],
                                    ['Regisztráció', formatDate(user.registrationDate)],
                                ].map(([label, value]) => (
                                    <div key={label} className="px-6">
                                        <p className="text-sm font-black text-slate-900 leading-tight break-words">{value}</p>
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">{label}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="px-6 py-5 border-t border-slate-200 space-y-2">
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Kedvelt műfajok</p>
                                {user.genres.length > 0 ? (
                                    <div className="flex flex-wrap gap-2">
                                        {user.genres.map(g => (
                                            <span key={g} className="px-3 py-1 bg-white text-slate-600 rounded-lg text-[10px] font-black uppercase tracking-tighter border border-slate-200">{g}</span>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-[10px] font-bold text-slate-300 uppercase italic">Nincs megadva</p>
                                )}
                            </div>
                        </div>
                    </section>
                    {/* FIÓK ÁLLAPOTA */}
                    {canManage && (
                        <section className="space-y-4">
                            <SectionTitle>Fiók állapota</SectionTitle>

                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <span className={`w-2 h-2 rounded-full ${isSuspended ? 'bg-red-500' : 'bg-emerald-500'}`}></span>
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${isSuspended ? 'text-red-500' : 'text-emerald-600'}`}>
                                        {isSuspended ? 'Felfüggesztve' : 'Aktív'}
                                    </span>
                                </div>

                                {isSuspended ? (
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={handleUnsuspend}
                                        className="px-5 py-2.5 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-500 hover:text-blue-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50"
                                    >
                                        {busy ? 'Folyamatban...' : 'Visszaállítás'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={handleSuspend}
                                        className="px-5 py-2.5 bg-white border-2 border-slate-100 hover:border-red-500 text-slate-400 hover:text-red-500 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-slate-100 disabled:hover:text-slate-400"
                                    >
                                        {busy ? 'Folyamatban...' : 'Felfüggesztés'}
                                    </button>
                                )}
                            </div>
                        </section>
                    )}

                    {/* FOGLALÁSOK */}
                    <section className="space-y-4">
                        <button type="button" onClick={() => setBookingsOpen(o => !o)} className="w-full flex items-center gap-4 text-left">
                            <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">Foglalások ({user.bookings.length})</h3>
                            <span className={`inline-block w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-slate-900 transition-transform ${bookingsOpen ? 'rotate-90' : ''}`}></span>
                            <div className="h-px flex-1 bg-slate-100"></div>
                        </button>

                        {bookingsOpen && (user.bookings.length === 0 ? (
                            <p className="text-[10px] font-bold text-slate-300 uppercase italic">Még nincs foglalás.</p>
                        ) : (
                            <div className="rounded-[2rem] border border-slate-100 overflow-hidden">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-slate-50/50">
                                        <tr>
                                            <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Foglalás</th>
                                            <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Film és vetítés</th>
                                            <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Jegyek</th>
                                            <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Összeg</th>
                                            <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Státusz</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {user.bookings.map(b => {
                                            const [label, color] = STATUS[b.bookingStatus] || [b.bookingStatus, 'text-slate-400'];
                                            return (
                                                <tr key={b.id} onClick={() => setSelectedBookingId(b.id)}
                                                    className="hover:bg-slate-50/50 transition-all cursor-pointer">
                                                    <td className="p-4">
                                                        <h5 className="font-black text-blue-600 text-sm tracking-tighter">ID: #{b.id}</h5>
                                                        <p className="text-[10px] font-bold text-slate-400 mt-0.5">{formatDateTime(b.bookingTime)}</p>
                                                    </td>
                                                    <td className="p-4">
                                                        <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{b.movieTitle}</h5>
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{formatDateTime(b.startTime)} • {b.roomName}</p>
                                                    </td>
                                                    <td className="p-4"><p className="text-sm font-black text-slate-900">{b.tickets.length} db</p></td>
                                                    <td className="p-4 text-center"><span className="text-sm font-black text-emerald-600">{b.totalPrice.toLocaleString('hu-HU')} Ft</span></td>
                                                    <td className="p-4 text-center">
                                                        <span className={`text-[9px] font-black uppercase tracking-widest ${color}`}>{label}</span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </section>
                </div>
                </div>
            </div>
            <BookingDetailsModal
                key={selectedBookingId || 'empty'}
                booking={user.bookings.find(b => b.id === selectedBookingId) || null}
                isOpen={!!selectedBookingId && user.bookings.some(b => b.id === selectedBookingId)}
                onClose={() => setSelectedBookingId(null)}
                onReload={() => onReload(user.id)}
                onOpenUser={() => setSelectedBookingId(null)}
            />
        </div>
    );
}

export default UserDetailsModal;