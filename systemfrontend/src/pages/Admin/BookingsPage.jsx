import { Fragment, useState, useEffect, useCallback, useMemo } from 'react';
import bookingAdminService from '../../services/bookingAdminService';
import userAdminService from '../../services/userAdminService';
import BookingDetailsModal from '../../components/Admin/BookingDetailsModal';
import UserDetailsModal from '../../components/Admin/UserDetailsModal';

const STATUS = {
    Paid: ['Kifizetve', 'bg-emerald-50 text-emerald-600 border-emerald-100'],
    Cancelled: ['Lemondva', 'bg-slate-100 text-slate-400 border-slate-200'],
    Pending: ['Függőben', 'bg-amber-50 text-amber-600 border-amber-100'],
    Failed: ['Sikertelen', 'bg-red-50 text-red-500 border-red-100'],
    Refunded: ['Visszatérítve', 'bg-blue-50 text-blue-600 border-blue-100'],
};

const STATUS_FILTERS = [['all', 'Összes'], ['Paid', 'Kifizetve'], ['Cancelled', 'Lemondva']];
const TIME_FILTERS = [['all', 'Összes'], ['upcoming', 'Közelgő'], ['past', 'Lejárt']];
const SORTS = [['booked', 'Foglalás ideje'], ['screening', 'Vetítés kezdete']];

const seatLabel = (t) => `${t.posY}${String.fromCharCode(64 + t.posX)}`;

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const Segmented = ({ options, value, onChange }) => (
    <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
        {options.map(([v, label]) => (
            <button key={v} type="button"
                onClick={() => onChange(v)}
                className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${value === v ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                {label}
            </button>
        ))}
    </div>
);

function BookingsPage() {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [timeFilter, setTimeFilter] = useState('all');
    const [movieFilter, setMovieFilter] = useState('all');
    const [sortBy, setSortBy] = useState('booked');
    const [selectedBookingId, setSelectedBookingId] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);
    const [now] = useState(() => Date.now());

    const fetchBookings = useCallback(async () => {
        setLoading(true);
        try {
            setBookings(await bookingAdminService.getAll());
        } catch (err) {
            console.error("Hiba a foglalások betöltésekor:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchBookings();
    }, [fetchBookings]);

    const selectedBooking = bookings.find(b => b.id === selectedBookingId) || null;

    const movies = useMemo(() => {
        const map = new Map();
        bookings.forEach(b => map.set(b.movieId, b.movieTitle));
        return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'hu'));
    }, [bookings]);

    const term = searchTerm.trim().toLowerCase();
    const filtered = bookings
        .filter(b => statusFilter === 'all' || b.bookingStatus === statusFilter)
        .filter(b => timeFilter === 'all' || (timeFilter === 'past'
            ? new Date(b.startTime).getTime() <= now
            : new Date(b.startTime).getTime() > now))
        .filter(b => movieFilter === 'all' || b.movieId === Number(movieFilter))
        .filter(b => !term
            || String(b.id) === term.replace('#', '')
            || (b.userName || '').toLowerCase().includes(term)
            || (b.email || '').toLowerCase().includes(term)
            || b.movieTitle.toLowerCase().includes(term))
        .sort((a, b) => sortBy === 'screening'
            ? new Date(b.startTime) - new Date(a.startTime)
            : new Date(b.bookingTime) - new Date(a.bookingTime));

    const paid = bookings.filter(b => b.bookingStatus === 'Paid');
    const ticketCount = paid.reduce((sum, b) => sum + b.tickets.length, 0);

    const handleOpenUser = async (userId) => {
        try {
            const data = await userAdminService.getById(userId);
            setSelectedBookingId(null);
            setSelectedUser(data);
        } catch (err) {
            console.error("Hiba a felhasználó betöltésekor:", err);
            alert("Nem sikerült betölteni a felhasználó adatait.");
        }
    };

    const handleReloadUser = async (userId) => {
        await fetchBookings();
        try {
            setSelectedUser(await userAdminService.getById(userId));
        } catch (err) {
            console.error("Hiba az adatok újratöltésekor:", err);
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="mb-4">
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Foglalások</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
            </header>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                {/* STATISZTIKA SÁV */}
                <div className="px-8 py-4 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {[
                        [bookings.length, 'foglalás'],
                        [paid.length, 'kifizetve'],
                        [bookings.filter(b => b.bookingStatus === 'Cancelled').length, 'lemondva'],
                        [ticketCount, 'eladott jegy'],
                    ].map(([count, label], i) => (
                        <Fragment key={label}>
                            {i > 0 && <span className="text-slate-300 font-black">•</span>}
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                <span className="text-slate-900">{count}</span> {label}
                            </span>
                        </Fragment>
                    ))}
                </div>

                {/* SZŰRŐ SÁV */}
                <div className="p-8 border-b border-slate-50 bg-slate-50/30 space-y-6">
                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Státusz</label>
                            <Segmented options={STATUS_FILTERS} value={statusFilter} onChange={setStatusFilter} />
                        </div>
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Vetítés időpontja</label>
                            <Segmented options={TIME_FILTERS} value={timeFilter} onChange={setTimeFilter} />
                        </div>
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Rendezés</label>
                            <Segmented options={SORTS} value={sortBy} onChange={setSortBy} />
                        </div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="relative group flex-1 max-w-md">
                            <input
                                type="text"
                                placeholder="KERESÉS #AZONOSÍTÓ, FELHASZNÁLÓ, EMAIL, FILM..."
                                className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <div className="absolute right-4 top-3.5 text-sm opacity-20 group-focus-within:opacity-100 group-focus-within:text-blue-600 transition-all">🔍</div>
                        </div>

                        <select
                            value={movieFilter}
                            onChange={(e) => setMovieFilter(e.target.value)}
                            className="bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold uppercase outline-none focus:border-blue-600 transition-all shadow-sm text-slate-700"
                        >
                            <option value="all">Minden film</option>
                            {movies.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
                        </select>
                    </div>
                </div>

                {/* TÁBLÁZAT */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/50">
                            <tr>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Foglalás</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Felhasználó</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Film és vetítés</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Jegyek</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Összeg</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Státusz</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">Adatok szinkronizálása...</td>
                                </tr>
                            ) : filtered.length > 0 ? (
                                filtered.map(b => {
                                    const [label, color] = STATUS[b.bookingStatus] || [b.bookingStatus, 'bg-slate-100 text-slate-400 border-slate-200'];
                                    return (
                                        <tr key={b.id}
                                            onClick={() => setSelectedBookingId(b.id)}
                                            className="hover:bg-slate-50/50 transition-all cursor-pointer active:scale-[0.99]">
                                            <td className="p-5">
                                                <h5 className="font-black text-blue-600 text-sm tracking-tighter">#{b.id}</h5>
                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{formatDateTime(b.bookingTime)}</p>
                                            </td>

                                            <td className="p-5">
                                                <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">
                                                    {b.userName || 'Törölt felhasználó'}
                                                </h5>
                                                {b.email && <p className="text-[9px] font-bold text-blue-600 tracking-widest mt-0.5">{b.email}</p>}
                                            </td>

                                            <td className="p-5">
                                                <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{b.movieTitle}</h5>
                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                                    {formatDateTime(b.startTime)} • {b.roomName}
                                                </p>
                                            </td>

                                            <td className="p-5">
                                                <p className="text-sm font-black text-slate-900">{b.tickets.length} db</p>
                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5 max-w-[160px] truncate">
                                                    {b.tickets.map(seatLabel).join(', ')}
                                                </p>
                                            </td>

                                            <td className="p-5 text-center">
                                                <span className="text-sm font-black text-emerald-600">{b.totalPrice.toLocaleString('hu-HU')} Ft</span>
                                            </td>

                                            <td className="p-5 text-center">
                                                <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${color}`}>
                                                    {label}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="6" className="py-20 text-center text-slate-400 font-bold text-xs italic tracking-widest uppercase">
                                        Nincs találat.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <BookingDetailsModal
                key={selectedBooking?.id || 'empty'}
                booking={selectedBooking}
                isOpen={!!selectedBooking}
                onClose={() => setSelectedBookingId(null)}
                onReload={fetchBookings}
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

export default BookingsPage;