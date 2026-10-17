import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function Sidebar() {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const isActive = (path) => {
        return location.pathname === path
            ? "bg-blue-600 text-white shadow-md"
            : "text-slate-400 hover:bg-slate-800 hover:text-white";
    };

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    const menuItems = [
        { path: '/admin', label: 'VEZÉRLŐPULT' },
        { path: '/admin/movies', label: 'FILMEK KEZELÉSE' },
        { path: '/admin/screenings', label: 'VETÍTÉSEK' },
        { path: '/admin/halls', label: 'TERMEK ÉS SZÉKEK' },
        { path: '/admin/bookings', label: 'FOGLALÁSOK' },
        { path: '/admin/users', label: 'FELHASZNÁLÓK' },
    ];

    return (
        <div className="fixed left-0 top-0 h-screen w-64 bg-slate-950 text-white flex flex-col border-r border-slate-800 shadow-2xl z-50">
            <div className="p-8 mb-4">
                <h2 className="font-black text-2xl tracking-tighter text-blue-500">Mozi</h2>
                <div className="h-1 w-12 bg-blue-600 mt-1"></div>
                <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em] font-bold mt-2">Adminisztráció</p>
            </div>

            <nav className="flex-1 px-4 space-y-2">
                {menuItems.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`block px-4 py-3 rounded-md transition-all duration-200 text-xs font-bold tracking-widest ${isActive(item.path)}`}
                    >
                        {item.label}
                    </Link>
                ))}
            </nav>

            <div className="p-6 border-t border-slate-900 bg-slate-950/50">
                <div className="flex flex-col gap-1">
                    {/* Dinamikus név megjelenítése */}
                    <p className="text-xs font-black text-white uppercase truncate">{user?.userName || 'ADMIN'}</p>
                    <p className="text-[9px] font-bold text-blue-500 uppercase tracking-widest">Rendszergazda</p>
                </div>
                <button
                    onClick={handleLogout}
                    className="mt-4 flex items-center gap-2 text-[10px] font-black text-red-500 hover:text-red-400 uppercase tracking-widest transition-all group"
                >
                    <span className="group-hover:scale-125 transition-transform"></span> Kijelentkezés
                </button>
            </div>
        </div>
    );
}

export default Sidebar;