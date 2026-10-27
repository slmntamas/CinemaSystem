import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';

function LoginPage() {
    const [email, setEmail] = useState('');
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
        <div className="min-h-[80vh] flex items-center justify-center p-6">
            <form onSubmit={handleSubmit} className="bg-white p-10 rounded-[3rem] shadow-2xl border border-slate-100 w-full max-w-md space-y-6">
                <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter text-center">Belépés</h2>

                {error && (
                    <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-100">
                        {error}
                    </div>
                )}

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2">Email</label>
                    <input
                        type="email"
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 text-sm font-bold outline-none focus:border-blue-600 transition-all"
                        value={email} onChange={(e) => setEmail(e.target.value)} required
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2">Jelszó</label>
                    <input
                        type="password"
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 text-sm font-bold outline-none focus:border-blue-600 transition-all"
                        value={password} onChange={(e) => setPassword(e.target.value)} required
                    />
                </div>

                <button type="submit" className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl text-[10px] tracking-widest uppercase hover:bg-blue-700 transition-all shadow-lg">
                    Bejelentkezés
                </button>

                <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Nincs még fiókod? <Link to="/regisztracio" className="text-blue-600 hover:underline">Regisztráció</Link>
                </p>
            </form>
        </div>
    );
}

export default LoginPage;