import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ActiveHoldBar from './ActiveHoldBar';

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
        `text-[10px] font-black uppercase tracking-widest transition-colors ${isActive ? 'text-amber-400' : 'text-slate-400 hover:text-white'}`;

    const menuItemClass = "block w-full text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/5 hover:text-amber-400 transition-all";

    return (
        <nav className="bg-slate-950 border-b border-white/10 px-8 py-4 grid grid-cols-[1fr_auto_1fr] items-center sticky top-0 z-[100]">
            <Link to="/" className="text-2xl font-black tracking-tighter text-white uppercase">
                Mozi<span className="text-amber-400">.</span>
            </Link>

            <div className="flex items-center gap-8">
                <NavLink to="/" end className={linkClass}>Kezdőlap</NavLink>
                <NavLink to="/filmek" className={linkClass}>Filmek</NavLink>
                <NavLink to="/jegyarak" className={linkClass}>Jegyárak</NavLink>
                <NavLink to="/velemenyek" className={linkClass}>Vélemények</NavLink>
            </div>

            <div className="flex items-center justify-end gap-3">
                {!user ? (
                    <>
                        <Link to="/regisztracio" className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white px-4 py-2 transition-colors">
                            Regisztráció
                        </Link>
                        <Link to="/login" className="bg-amber-400 hover:bg-amber-300 text-slate-950 px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-amber-500/20">
                            Belépés
                        </Link>
                    </>
                ) : user.role === 'Admin' ? (
                    <>
                        <Link to="/admin" className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
                            Admin
                        </Link>
                        <span className="text-[10px] font-black uppercase tracking-widest text-white">{user.userName}</span>
                        <button onClick={handleLogout} className="text-[10px] font-black uppercase text-red-400 bg-red-500/10 hover:bg-red-500/20 px-4 py-2 rounded-xl transition-all">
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
                            className={`flex items-center gap-3 pl-1.5 pr-4 py-1.5 rounded-2xl border-2 transition-all ${menuOpen ? 'border-amber-400 bg-white/5' : 'border-white/10 hover:border-white/30'}`}
                        >
                            <span className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center text-xs font-black uppercase">
                                {user.userName?.[0] || '?'}
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-widest text-white">{user.userName}</span>
                            <span className={`inline-block w-0 h-0 border-x-[4px] border-x-transparent border-t-[5px] border-t-white transition-transform ${menuOpen ? 'rotate-180' : ''}`}></span>
                        </button>

                        {menuOpen && (
                            <div role="menu" className="absolute right-0 mt-2 w-56 bg-slate-900 rounded-2xl border border-white/10 shadow-2xl overflow-hidden animate-in fade-in duration-150">
                                <Link to="/foglalasaim" role="menuitem" onClick={() => setMenuOpen(false)} className={menuItemClass}>
                                    Foglalásaim
                                </Link>
                                <Link to="/ertekeleseim" role="menuitem" onClick={() => setMenuOpen(false)} className={menuItemClass}>
                                    Értékeléseim
                                </Link>
                                <Link to="/profil" role="menuitem" onClick={() => setMenuOpen(false)} className={menuItemClass}>
                                    Profilom
                                </Link>
                                <div className="h-px bg-white/10"></div>
                                <button type="button" role="menuitem" onClick={handleLogout}
                                    className="block w-full text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-red-400 hover:bg-red-500/10 transition-all">
                                    Kijelentkezés
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <ActiveHoldBar />
        </nav>
    );
}

export default Navbar;