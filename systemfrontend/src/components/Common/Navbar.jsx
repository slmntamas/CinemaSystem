import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!menuOpen) return;

        const handleClick = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
        };
        const handleKey = (e) => {
            if (e.key === 'Escape') setMenuOpen(false);
        };

        document.addEventListener('mousedown', handleClick);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleClick);
            document.removeEventListener('keydown', handleKey);
        };
    }, [menuOpen]);

    const handleLogout = () => {
        setMenuOpen(false);
        logout();
        navigate('/');
    };

    const linkClass = ({ isActive }) =>
        `text-[10px] font-black uppercase tracking-widest transition-colors ${isActive ? 'text-blue-600' : 'text-slate-400 hover:text-slate-900'}`;

    const menuItemClass = "block w-full text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 hover:text-blue-600 transition-all";

    return (
        <nav className="bg-white border-b border-slate-100 px-8 py-4 flex justify-between items-center sticky top-0 z-[100] shadow-sm">
            <Link to="/" className="text-2xl font-black tracking-tighter text-slate-900 uppercase">
                Mozi<span className="text-blue-600"></span>
            </Link>

            <div className="flex items-center gap-8">
                <NavLink to="/" end className={linkClass}>Kezdőlap</NavLink>
                <NavLink to="/filmek" className={linkClass}>Filmek</NavLink>
                <NavLink to="/jegyarak" className={linkClass}>Jegyárak</NavLink>
            </div>

            <div className="flex items-center gap-3">
                {!user ? (
                    <>
                        <Link to="/regisztracio" className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-900 px-4 py-2 transition-colors">
                            Regisztráció
                        </Link>
                        <Link to="/login" className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-blue-200">
                            Belépés
                        </Link>
                    </>
                ) : user.role === 'Admin' ? (
                    <>
                        <Link to="/admin" className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200 transition-all" title="Admin Panel">⚙️</Link>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-900">{user.userName}</span>
                        <button onClick={handleLogout} className="text-[10px] font-black uppercase text-red-500 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-xl transition-all">
                            Kijelentkezés
                        </button>
                    </>
                ) : (
                    <div className="relative" ref={menuRef}>
                        <button
                            type="button"
                            onClick={() => setMenuOpen(open => !open)}
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            className={`flex items-center gap-3 pl-1.5 pr-4 py-1.5 rounded-2xl border-2 transition-all ${menuOpen ? 'border-blue-600 bg-blue-50/40' : 'border-slate-100 hover:border-slate-200'}`}
                        >
                            <span className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center text-xs font-black uppercase">
                                {user.userName?.[0] || '?'}
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-900">{user.userName}</span>
                            <span className={`inline-block w-0 h-0 border-x-[4px] border-x-transparent border-t-[5px] border-t-slate-900 transition-transform ${menuOpen ? 'rotate-180' : ''}`}></span>
                        </button>

                        {menuOpen && (
                            <div role="menu" className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-100 shadow-2xl overflow-hidden animate-in fade-in duration-150">
                                <Link to="/foglalasaim" role="menuitem" onClick={() => setMenuOpen(false)} className={menuItemClass}>
                                    Foglalásaim
                                </Link>
                                <Link to="/profil" role="menuitem" onClick={() => setMenuOpen(false)} className={menuItemClass}>
                                    Profilom
                                </Link>
                                <div className="h-px bg-slate-100"></div>
                                <button type="button" role="menuitem" onClick={handleLogout}
                                    className="block w-full text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 transition-all">
                                    Kijelentkezés
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </nav>
    );
}

export default Navbar;