import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';

function LoginPage() {
    const [email, setEmail] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [password, setPassword] = useState('');
    const location = useLocation();
    const [error, setError] = useState(() =>
        new URLSearchParams(location.search).has('suspended')
            ? 'A fiókod fel van függesztve. Fordulj az ügyfélszolgálathoz.'
            : ''
    );

    const { login } = useAuth();
    const navigate = useNavigate();


    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const data = await authService.login(email, password);
            login(data);
            navigate(data.role === 'Admin' ? '/admin' : (location.state?.from || '/'));
        } catch (err) {
            setError(err.response?.data?.message || 'Szerver hiba történt!');
        }
    };

    return (
        <div className="bg-slate-950 min-h-[80vh] flex items-center justify-center p-6">
            <form onSubmit={handleSubmit} className="bg-white/5 backdrop-blur border border-white/10 p-10 rounded-[2rem] w-full max-w-md space-y-6">
                <h2 className="text-3xl font-black text-white uppercase tracking-tighter text-center">Belépés</h2>

                {error && (
                    <div className="bg-red-500/10 text-red-400 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-500/30">
                        {error}
                    </div>
                )}

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2">Email</label>
                    <input
                        type="email"
                        className="w-full bg-white/5 border-2 border-white/10 rounded-2xl py-3 px-5 text-sm font-bold text-white outline-none focus:border-amber-400 transition-all"
                        value={email} onChange={(e) => setEmail(e.target.value)} required
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2">Jelszó</label>
                    <div className="relative">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            className="w-full bg-white/5 border-2 border-white/10 rounded-2xl py-3 pl-5 pr-24 text-sm font-bold text-white outline-none focus:border-amber-400 transition-all"
                            value={password} onChange={(e) => setPassword(e.target.value)} required
                        />
                        <button type="button" onClick={() => setShowPassword(s => !s)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-amber-400 transition-colors">
                            {showPassword ? 'Elrejt' : 'Mutat'}
                        </button>
                    </div>
                </div>

                <button type="submit" className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black py-4 rounded-2xl text-[11px] tracking-widest uppercase transition-all shadow-lg shadow-amber-500/20 active:scale-95">
                    Bejelentkezés
                </button>

                <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Nincs még fiókod? <Link to="/regisztracio" className="text-amber-400 hover:underline">Regisztráció</Link>
                </p>
            </form>
        </div>
    );
}

export default LoginPage;