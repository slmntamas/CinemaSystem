import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';

const inputClass = "w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 text-sm font-bold outline-none focus:border-blue-600 transition-all";
const labelClass = "text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2";

function RegisterPage() {
    const [userName, setUserName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordAgain, setPasswordAgain] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (password.length < 6) return setError('A jelszó legalább 6 karakter legyen!');
        if (password !== passwordAgain) return setError('A két jelszó nem egyezik!');

        setSubmitting(true);
        try {
            const data = await authService.register(userName, email, password);
            login(data);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Szerver hiba történt!');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-[80vh] flex items-center justify-center p-6">
            <form onSubmit={handleSubmit} className="bg-white p-10 rounded-[3rem] shadow-2xl border border-slate-100 w-full max-w-md space-y-6">
                <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter text-center">Regisztráció</h2>

                {error && (
                    <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-100">
                        {error}
                    </div>
                )}

                <div className="space-y-2">
                    <label className={labelClass}>Felhasználónév</label>
                    <input type="text" className={inputClass} value={userName} onChange={(e) => setUserName(e.target.value)} maxLength={50} required />
                </div>

                <div className="space-y-2">
                    <label className={labelClass}>Email</label>
                    <input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>

                <div className="space-y-2">
                    <label className={labelClass}>Jelszó</label>
                    <input type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>

                <div className="space-y-2">
                    <label className={labelClass}>Jelszó újra</label>
                    <input type="password" className={inputClass} value={passwordAgain} onChange={(e) => setPasswordAgain(e.target.value)} required />
                </div>

                <button type="submit" disabled={submitting} className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl text-[10px] tracking-widest uppercase hover:bg-blue-700 transition-all shadow-lg disabled:opacity-50">
                    {submitting ? 'Regisztráció...' : 'Fiók létrehozása'}
                </button>

                <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Már van fiókod? <Link to="/login" className="text-blue-600 hover:underline">Belépés</Link>
                </p>
            </form>
        </div>
    );
}

export default RegisterPage;