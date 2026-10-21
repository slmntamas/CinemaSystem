import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    const linkClass = ({ isActive }) =>
        `text-[10px] font-black uppercase tracking-widest transition-colors ${isActive ? 'text-blue-600' : 'text-slate-400 hover:text-slate-900'}`;

    return (
        <nav className="bg-white border-b border-slate-100 px-8 py-4 flex justify-between items-center sticky top-0 z-[100] shadow-sm">
            <Link to="/" className="text-2xl font-black tracking-tighter text-slate-900 uppercase">
                Mozi<span className="text-blue-600"></span>
            </Link>

            <div className="flex items-center gap-8">
                <NavLink to="/" end className={linkClass}>Kezdőlap</NavLink>
                <NavLink to="/filmek" className={linkClass}>Filmek</NavLink>
                <NavLink to="/jegyarak" className={linkClass}>Jegyárak</NavLink>
                <NavLink to="/foglalasaim" className={linkClass}>Foglalásaim</NavLink>
            </div>

            <div className="flex items-center gap-3">
                {user?.role === 'Admin' && (
                    <Link to="/admin" className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200 transition-all" title="Admin Panel">⚙️</Link>
                )}

                {!user ? (
                    <>
                        <Link to="/regisztracio" className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-900 px-4 py-2 transition-colors">
                            Regisztráció
                        </Link>
                        <Link to="/login" className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-blue-200">
                            Belépés
                        </Link>
                    </>
                ) : (
                    <>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-900">{user.userName}</span>
                        <button onClick={handleLogout} className="text-[10px] font-black uppercase text-red-500 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-xl transition-all">
                            Kijelentkezés
                        </button>
                    </>
                )}
            </div>
        </nav>
    );
}

export default Navbar;