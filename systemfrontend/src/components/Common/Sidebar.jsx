import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const MENU_ITEMS = [
    { path: '/admin', label: 'Vezérlőpult' },
    { path: '/admin/movies', label: 'Filmek kezelése' },
    { path: '/admin/screenings', label: 'Vetítések' },
    { path: '/admin/pricing', label: 'Árak és kedvezmények' },
    { path: '/admin/halls', label: 'Termek és székek' },
    { path: '/admin/bookings', label: 'Foglalások' },
    { path: '/admin/users', label: 'Felhasználók' },
    { path: '/admin/reviews', label: 'Vélemények' },
];

function Sidebar() {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    // A főoldal pontos egyezésre aktív, a többi aloldalakra is
    const isActive = (path) => path === '/admin'
        ? location.pathname === path
        : location.pathname.startsWith(path);

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    return (
        <div className="fixed left-0 top-0 h-screen w-64 bg-slate-950 text-white flex flex-col border-r border-white/10 shadow-2xl z-50">

            {/* LOGÓ */}
            <div className="px-8 pt-8 pb-6">
                <h2 className="font-black text-2xl tracking-tighter text-white uppercase">
                    Mozi<span className="text-blue-500">.</span>
                </h2>
                <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em] font-black mt-1">Adminisztráció</p>
            </div>

            <div className="mx-6 h-px bg-white/10"></div>

            {/* MENÜ */}
            <nav className="flex-1 px-4 py-6 space-y-1.5">
                {MENU_ITEMS.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`block px-5 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 ${isActive(item.path)
                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40'
                            : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                    >
                        {item.label}
                    </Link>
                ))}
            </nav>

            {/* FELHASZNÁLÓ */}
            <div className="p-6 border-t border-white/10 space-y-4">
                <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center text-sm font-black uppercase shrink-0">
                        {user?.userName?.[0] || 'A'}
                    </span>
                    <div className="min-w-0">
                        <p className="text-xs font-black text-white uppercase truncate">{user?.userName || 'Admin'}</p>
                        <p className="text-[9px] font-bold text-blue-400 uppercase tracking-widest">Rendszergazda</p>
                    </div>
                </div>

                <button
                    onClick={handleLogout}
                    className="w-full py-3 rounded-2xl border-2 border-white/10 hover:border-red-500 text-slate-400 hover:text-red-400 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95"
                >
                    Kijelentkezés
                </button>
            </div>
        </div>
    );
}

export default Sidebar;