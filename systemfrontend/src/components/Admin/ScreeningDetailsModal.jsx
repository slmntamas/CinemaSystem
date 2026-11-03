import { Fragment, useState } from 'react';
import BookingDetailsModal from './BookingDetailsModal';
import UserDetailsModal from './UserDetailsModal';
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

const Label = ({ children }) => (
    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{children}</p>
);

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

function ScreeningDetailsModal({ screening, onClose, onReload }) {
    const [selectedBookingId, setSelectedBookingId] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);

    if (!screening) return null;

    const isPast = new Date(screening.startTime) <= new Date();
    const published = screening.movieActive && screening.showStatus === 'NowShowing';
    const [badge, badgeColor] = isPast
        ? ['Lejárt', 'bg-slate-100 text-slate-500 border-slate-200']
        : published
            ? ['Műsoron', 'bg-emerald-50 text-emerald-600 border-emerald-100']
            : ['Nem publikus', 'bg-amber-50 text-amber-600 border-amber-100'];

    const free = Math.max(0, screening.capacity - screening.soldTickets);
    const occupancy = screening.capacity > 0 ? Math.round((screening.soldTickets / screening.capacity) * 100) : 0;
    const selectedBooking = screening.bookings.find(b => b.id === selectedBookingId) || null;

    const stats = [
        [screening.bookings.length, 'foglalás'],
        [screening.soldTickets, 'eladott jegy'],
        [free, 'szabad szék'],
        [`${occupancy}%`, 'foglaltság'],
        [`${screening.revenue.toLocaleString('hu-HU')} Ft`, 'bevétel'],
        [screening.cancelledCount, 'lemondott'],
    ];

    const handleOpenUser = async (userId) => {
        try {
            const data = await userAdminService.getById(userId);
            setSelectedBookingId(null);
            setSelectedUser(data);
        } catch (err) {
            console.error(err);
            alert('Nem sikerült betölteni a felhasználó adatait.');
        }
    };

    const handleReloadUser = async (userId) => {
        await onReload(screening.id);
        try {
            setSelectedUser(await userAdminService.getById(userId));
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <div className="fixed inset-0 z-[120] leading-relaxed text-left">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={onClose}></div>

            <div className="absolute inset-0 overflow-y-auto p-4 flex">
                <div className="relative bg-white w-full max-w-4xl rounded-[3rem] shadow-2xl overflow-hidden m-auto border border-slate-200">

                    {/* FEJLÉC */}
                    <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-3">
                                <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">Vetítés adatlap</h2>
                                <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${badgeColor}`}>{badge}</span>
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">ID: {screening.id}</p>
                        </div>
                        <button onClick={onClose}
                            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl">✕</button>
                    </div>

                    {/* STATISZTIKA SOR */}
                    <div className="px-8 py-4 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {stats.map(([value, label], i) => (
                            <Fragment key={label}>
                                {i > 0 && <span className="text-slate-300 font-black">•</span>}
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                    <span className="text-slate-900">{value}</span> {label}
                                </span>
                            </Fragment>
                        ))}
                    </div>

                    <div className="p-8 space-y-10">

                        {/* VETÍTÉS ADATAI */}
                        <section className="space-y-4">
                            <SectionTitle>Vetítés adatai</SectionTitle>

                            <div>
                                <Label>Film</Label>
                                <h3 className="text-3xl font-black tracking-tighter text-slate-900 uppercase leading-tight">{screening.movieTitle}</h3>
                            </div>

                            <div className="rounded-[2rem] border border-slate-100 bg-slate-50/60 overflow-hidden">
                                <div className="grid grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr] divide-x divide-slate-200 py-5 gap-y-4">
                                    <div className="px-6">
                                        <Label>Időpont</Label>
                                        <p className="text-sm font-black text-slate-900 leading-tight whitespace-nowrap">
                                            {new Date(screening.startTime).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' })}
                                        </p>
                                        <p className="text-sm font-black text-blue-600 leading-tight">
                                            {new Date(screening.startTime).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                    </div>
                                    <div className="px-6">
                                        <Label>Terem</Label>
                                        <p className="text-sm font-black text-slate-900 uppercase leading-tight">{screening.roomName}</p>
                                    </div>
                                    <div className="px-6">
                                        <Label>Vetítés típusa</Label>
                                        <p className="text-sm font-black text-slate-900 uppercase leading-tight">{screening.screeningType || '—'}</p>
                                        <p className="text-sm font-black text-blue-600 leading-tight">{screening.priceMultiplier}x</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr] divide-x divide-slate-200 py-5 gap-y-4 border-t border-slate-200">
                                    <div className="px-6">
                                        <Label>Hang</Label>
                                        <p className="text-sm font-black text-slate-900 uppercase leading-tight">{screening.audioLanguage || '—'}</p>
                                    </div>
                                    <div className="px-6">
                                        <Label>Felirat</Label>
                                        {screening.subtitleLanguage
                                            ? <p className="text-sm font-black text-slate-900 uppercase leading-tight">{screening.subtitleLanguage}</p>
                                            : <p className="text-sm font-bold text-slate-300 uppercase leading-tight">Nincs felirat</p>}
                                    </div>
                                    <div className="px-6">
                                        <Label>Alapár</Label>
                                        <p className="text-sm font-black text-slate-900 leading-tight">{screening.basePrice.toLocaleString('hu-HU')} Ft</p>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* JEGYTÍPUSOK */}
                        <section className="space-y-4">
                            <SectionTitle>Eladott jegyek típusa szerint</SectionTitle>
                            {screening.ticketTypes.length === 0 ? (
                                <p className="text-[10px] font-bold text-slate-300 uppercase italic">Még nincs eladott jegy.</p>
                            ) : (
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    {screening.ticketTypes.map((t, i) => (
                                        <Fragment key={t.name}>
                                            {i > 0 && <span className="text-slate-300 font-black">•</span>}
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                {t.name} <span className="text-slate-900">{t.count}</span>
                                            </span>
                                        </Fragment>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* FOGLALÁSOK */}
                        <section className="space-y-4">
                            <SectionTitle>Foglalások ({screening.bookings.length})</SectionTitle>
                            {screening.bookings.length === 0 ? (
                                <p className="text-[10px] font-bold text-slate-300 uppercase italic">Még nincs foglalás.</p>
                            ) : (
                                <div className="rounded-[2rem] border border-slate-100 overflow-hidden">
                                    <table className="w-full text-left border-collapse">
                                        <thead className="bg-slate-50/50">
                                            <tr>
                                                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Foglalás</th>
                                                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Foglaló</th>
                                                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Jegyek</th>
                                                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Összeg</th>
                                                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Státusz</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {screening.bookings.map(b => {
                                                const [label, color] = STATUS[b.bookingStatus] || [b.bookingStatus, 'bg-slate-100 text-slate-400 border-slate-200'];
                                                return (
                                                    <tr key={b.id} onClick={() => setSelectedBookingId(b.id)}
                                                        className="hover:bg-slate-50/50 transition-all cursor-pointer">
                                                        <td className="p-4">
                                                            <h5 className="font-black text-blue-600 text-sm tracking-tighter">ID: #{b.id}</h5>
                                                            <p className="text-[10px] font-bold text-slate-400 mt-0.5">{formatDateTime(b.bookingTime)}</p>
                                                        </td>
                                                        <td className="p-4">
                                                            <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{b.fullName || b.userName || 'Törölt felhasználó'}</h5>
                                                            {b.email && <p className="text-[9px] font-bold text-blue-600 tracking-widest mt-0.5">{b.email}</p>}
                                                        </td>
                                                        <td className="p-4"><p className="text-sm font-black text-slate-900">{b.tickets.length} db</p></td>
                                                        <td className="p-4 text-center"><span className="text-sm font-black text-emerald-600">{b.totalPrice.toLocaleString('hu-HU')} Ft</span></td>
                                                        <td className="p-4 text-center">
                                                            <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${color}`}>{label}</span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            </div>

            <BookingDetailsModal
                key={selectedBookingId || 'empty'}
                booking={selectedBooking}
                isOpen={!!selectedBooking}
                onClose={() => setSelectedBookingId(null)}
                onReload={() => onReload(screening.id)}
                onOpenUser={handleOpenUser}
            />

            <UserDetailsModal
                key={`user-${selectedUser?.id || 'empty'}`}
                user={selectedUser}
                isOpen={!!selectedUser}
                onClose={() => setSelectedUser(null)}
                onReload={handleReloadUser}
            />
        </div>
    );
}

export default ScreeningDetailsModal;