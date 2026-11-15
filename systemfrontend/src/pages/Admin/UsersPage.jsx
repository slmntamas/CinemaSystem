import { Fragment, useState, useEffect, useCallback } from 'react';
import userAdminService from '../../services/userAdminService';
import UserDetailsModal from '../../components/Admin/UserDetailsModal';

const ROLE_FILTERS = [['all', 'Összes'], ['Customer', 'Customer'], ['Suspended', 'Felfüggesztett'], ['Deleted', 'Törölt'], ['Admin', 'Admin']];

const isSuspended = (u) => u.status === 'Suspended';

const matchesFilter = (u, filter) =>
    filter === 'all'
    || (filter === 'Suspended' ? isSuspended(u)
        : filter === 'Deleted' ? isDeleted(u)
            : filter === 'Customer' ? u.role === 'Customer' && !isSuspended(u) && !isDeleted(u)
                : u.role === filter);

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

const fullName = (u) => [u.lastName, u.firstName].filter(Boolean).join(' ');

const isDeleted = (u) => u.status === 'Deleted';

const displayName = (u) => fullName(u) || u.userName || `Törölt felhasználó #${u.id}`;

const SortArrow = ({ active, dir }) => (
    <span className={`inline-block w-0 h-0 border-x-[4px] border-x-transparent ml-1.5 align-middle transition-opacity ${dir === 'asc'
        ? 'border-b-[5px] border-b-slate-900'
        : 'border-t-[5px] border-t-slate-900'} ${active ? 'opacity-100' : 'opacity-0'}`}></span>
);

function UsersPage() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [selectedUser, setSelectedUser] = useState(null);

    const [sort, setSort] = useState({ key: 'registered', dir: 'desc' });

    const handleSort = (key) => {
        setSort(prev => prev.key === key
            ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
            : { key, dir: key === 'name' ? 'asc' : 'desc' });
    };

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            setUsers(await userAdminService.getAll());
        } catch (err) {
            console.error("Hiba a felhasználók betöltésekor:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleRowClick = async (user) => {
        try {
            setSelectedUser(await userAdminService.getById(user.id));
        } catch (err) {
            console.error("Hiba a részletek betöltésekor:", err);
            alert("Nem sikerült betölteni a felhasználó adatait.");
        }
    };

    const handleReload = async (id) => {
        await fetchUsers();
        try {
            setSelectedUser(await userAdminService.getById(id));
        } catch (err) {
            console.error("Hiba az adatok újratöltésekor:", err);
        }
    };

    const term = searchTerm.trim().toLowerCase();
    const filtered = users
        .filter(u => matchesFilter(u, roleFilter))
        .filter(u => !term
            || String(u.id) === term.replace('#', '')
            || (u.userName || '').toLowerCase().includes(term)
            || (u.email || '').toLowerCase().includes(term)
            || fullName(u).toLowerCase().includes(term))
        .sort((a, b) => {
            let result;
            if (sort.key === 'id') result = a.id - b.id;
            else if (sort.key === 'login') result = new Date(a.lastLogin || 0) - new Date(b.lastLogin || 0);
            else if (sort.key === 'registered') result = new Date(a.registrationDate || 0) - new Date(b.registrationDate || 0);
            else result = displayName(a).localeCompare(displayName(b), 'hu');
            return sort.dir === 'asc' ? result : -result;
        });

    const adminCount = users.filter(u => u.role === 'Admin').length;
    const suspendedCount = users.filter(isSuspended).length;
    const customerCount = users.filter(u => u.role === 'Customer' && !isSuspended(u) && !isDeleted(u)).length;
    const deletedCount = users.filter(isDeleted).length;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="mb-4">
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Felhasználók</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
            </header>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                {/* STATISZTIKA SÁV */}
                <div className="px-8 py-4 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {[
                        [users.length, 'felhasználó'],
                        [adminCount, 'admin'],
                        [customerCount, 'customer'],
                        [suspendedCount, 'felfüggesztett'],
                        [deletedCount, 'törölt'],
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
                <div className="p-8 border-b border-slate-50 bg-slate-50/30">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div className="relative group flex-1 max-w-md transition-all space-y-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Keresés</p>
                            <input
                                type="text"
                                placeholder="ID, NÉV, FELHASZNÁLÓNÉV, EMAIL"
                                className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] md:text-right">Szűrés</p>
                            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                {ROLE_FILTERS.map(([value, label]) => (
                                    <button key={value} type="button"
                                        onClick={() => setRoleFilter(value)}
                                        className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${roleFilter === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* TÁBLÁZAT */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/50">
                            <tr>
                                <th className="p-5">
                                    <button type="button" onClick={() => handleSort('id')}
                                        className={`text-[10px] font-black uppercase tracking-widest transition-colors ${sort.key === 'id' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'}`}>
                                        ID
                                        <SortArrow active={sort.key === 'id'} dir={sort.dir} />
                                    </button>
                                </th>
                                <th className="p-5">
                                    <button type="button" onClick={() => handleSort('name')}
                                        className={`text-[10px] font-black uppercase tracking-widest transition-colors ${sort.key === 'name' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'}`}>
                                        Felhasználó
                                        <SortArrow active={sort.key === 'name'} dir={sort.dir} />
                                    </button>
                                </th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Email</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Szerepkör</th>
                                <th className="p-5">
                                    <button type="button"
                                        onClick={() => handleSort(sort.key === 'registered' ? 'login' : 'registered')}
                                        title="Kattints a váltáshoz: Regisztráció / Utolsó belépés"
                                        className={`text-[10px] font-black uppercase tracking-widest transition-colors ${sort.key === 'registered' || sort.key === 'login' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'}`}>
                                        Idővonal
                                        <span className="text-blue-600 ml-2">
                                            {sort.key === 'login' ? 'Utolsó belépés' : 'Regisztráció'}
                                        </span>
                                        <SortArrow active={sort.key === 'registered' || sort.key === 'login'} dir={sort.dir} />
                                    </button>
                                </th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Foglalások</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">Adatok szinkronizálása...</td>
                                </tr>
                            ) : filtered.length > 0 ? (
                                filtered.map(user => (
                                    <tr key={user.id}
                                        onClick={() => handleRowClick(user)}
                                        className="hover:bg-slate-50/50 transition-all cursor-pointer active:scale-[0.99]">
                                        <td className="p-5">
                                            <h5 className="font-black text-blue-600 text-sm tracking-tighter whitespace-nowrap">ID: #{user.id}</h5>
                                        </td>

                                        <td className="p-5">
                                            <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">
                                                {displayName(user)}
                                            </h5>
                                        </td>

                                        <td className="p-5">
                                            <span className="block max-w-[16rem] truncate text-[11px] font-bold text-blue-600 tracking-wide" title={user.email || ''}>{user.email || '—'}</span>
                                        </td>

                                        <td className="p-5">
                                            <span className={`block text-[9px] font-black uppercase tracking-widest ${user.role === 'Admin' ? 'text-blue-600' : 'text-slate-500'}`}>
                                                {user.role || '—'}
                                            </span>
                                            {isSuspended(user) && (
                                                <span className="block mt-1 text-[9px] font-black uppercase tracking-widest text-red-600">Felfüggesztve</span>
                                            )}
                                            {isDeleted(user) && (
                                                <span className="block mt-1 text-[9px] font-black uppercase tracking-widest text-red-600">Törölve</span>
                                            )}
                                        </td>

                                        <td className="p-5">
                                            <div className="space-y-1.5 flex flex-col">
                                                <div className="flex items-center gap-3 text-[10px]">
                                                    <span className="text-slate-400 font-bold uppercase tracking-wider min-w-[85px]">Regisztráció:</span>
                                                    <span className="text-slate-700 font-black">{formatDate(user.registrationDate)}</span>
                                                </div>
                                                <div className="flex items-center gap-3 text-[10px]">
                                                    <span className="text-slate-400 font-bold uppercase tracking-wider min-w-[85px]">Utolsó belépés:</span>
                                                    <span className="text-slate-600 font-bold">{formatDate(user.lastLogin)}</span>
                                                </div>
                                                {isDeleted(user) && (
                                                    <div className="flex items-center gap-3 text-[10px]">
                                                        <span className="text-slate-400 font-bold uppercase tracking-wider min-w-[85px]">Törölve:</span>
                                                        <span className="text-slate-600 font-bold">{formatDate(user.deletedAt)}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </td>

                                        <td className="p-5 text-center">
                                            <span className="text-sm font-black text-slate-900">{user.bookingCount}</span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5" className="py-20 text-center text-slate-400 font-bold text-xs italic tracking-widest uppercase">
                                        Nincs találat.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <UserDetailsModal
                key={selectedUser?.id || 'empty'}
                user={selectedUser}
                isOpen={!!selectedUser}
                onClose={() => setSelectedUser(null)}
                onReload={handleReload}
            />
        </div>
    );
}

export default UsersPage;