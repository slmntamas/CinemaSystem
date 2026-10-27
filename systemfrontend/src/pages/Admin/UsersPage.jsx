import { useState, useEffect, useCallback } from 'react';
import userAdminService from '../../services/userAdminService';
import UserDetailsModal from '../../components/Admin/UserDetailsModal';

const ROLE_FILTERS = [['all', 'Összes'], ['Customer', 'Customer'], ['SuspendedCustomer', 'Felfüggesztett'], ['Admin', 'Admin']];
const SORTS = [['registered', 'Regisztráció'], ['login', 'Utolsó belépés']];
const DAY_MS = 24 * 60 * 60 * 1000;

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

const fullName = (u) => [u.lastName, u.firstName].filter(Boolean).join(' ');

function UsersPage() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [sortBy, setSortBy] = useState('registered');
    const [selectedUser, setSelectedUser] = useState(null);
    const [now] = useState(() => Date.now());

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
        .filter(u => roleFilter === 'all' || u.role === roleFilter)
        .filter(u => !term
            || u.userName.toLowerCase().includes(term)
            || u.email.toLowerCase().includes(term)
            || fullName(u).toLowerCase().includes(term))
        .sort((a, b) => {
            const key = sortBy === 'login' ? 'lastLogin' : 'registrationDate';
            return (new Date(b[key] || 0)) - (new Date(a[key] || 0));
        });

    const adminCount = users.filter(u => u.role === 'Admin').length;
    const suspendedCount = users.filter(u => u.role === 'SuspendedCustomer').length;
    const customerCount = users.filter(u => u.role === 'Customer').length;
    const activeCount = users.filter(u => u.lastLogin && now - new Date(u.lastLogin).getTime() <= 30 * DAY_MS).length;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="mb-4">
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Felhasználók</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
            </header>

            {/* KÁRTYÁK */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-6">
                {[
                    ['Összes felhasználó', users.length],
                    ['Admin', adminCount],
                    ['Customer', customerCount],
                    ['Felfüggesztett', suspendedCount],
                    ['Aktív (30 nap)', activeCount],
                ].map(([label, count]) => (
                    <div key={label} className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
                        <h4 className="text-2xl font-black text-slate-900">{count} fő</h4>
                    </div>
                ))}
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">

                {/* SZŰRŐ SÁV */}
                <div className="p-8 border-b border-slate-50 bg-slate-50/30 space-y-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ml-1">Szerepkör</label>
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

                        <div className="space-y-3 md:text-right">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block mr-1">Rendezés</label>
                            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit shadow-inner md:ml-auto">
                                {SORTS.map(([value, label]) => (
                                    <button key={value} type="button"
                                        onClick={() => setSortBy(value)}
                                        className={`px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${sortBy === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="relative group max-w-md transition-all">
                        <input
                            type="text"
                            placeholder="KERESÉS NÉV, FELHASZNÁLÓNÉV, EMAIL..."
                            className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3.5 px-5 text-xs font-bold outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all uppercase placeholder:text-slate-300 shadow-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                {/* TÁBLÁZAT */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/50">
                            <tr>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Felhasználó</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Szerepkör</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Idővonal</th>
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Foglalások</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="4" className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">Adatok szinkronizálása...</td>
                                </tr>
                            ) : filtered.length > 0 ? (
                                filtered.map(user => (
                                    <tr key={user.id}
                                        onClick={() => handleRowClick(user)}
                                        className="hover:bg-slate-50/50 transition-all cursor-pointer active:scale-[0.99]">
                                        <td className="p-5">
                                            <div className="flex items-center gap-4">
                                                <span className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center text-sm font-black uppercase">
                                                    {user.userName?.[0] || '?'}
                                                </span>
                                                <div>
                                                    <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{user.userName}</h5>
                                                    {fullName(user) && (
                                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{fullName(user)}</p>
                                                    )}
                                                    <p className="text-[9px] font-bold text-blue-600 tracking-widest mt-0.5">{user.email}</p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="p-5">
                                            <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${user.role === 'Admin'
                                                ? 'bg-blue-50 text-blue-600 border-blue-100'
                                                : user.role === 'SuspendedCustomer'
                                                    ? 'bg-red-50 text-red-600 border-red-100'
                                                    : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                                {user.role === 'SuspendedCustomer' ? 'Felfüggesztve' : (user.role || '—')}
                                            </span>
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
                                            </div>
                                        </td>

                                        <td className="p-5 text-center">
                                            <span className="text-sm font-black text-slate-900">{user.bookingCount}</span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="4" className="py-20 text-center text-slate-400 font-bold text-xs italic tracking-widest uppercase">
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