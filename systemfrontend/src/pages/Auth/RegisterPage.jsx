import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';

const inputClass = "w-full bg-white/5 border-2 border-white/10 rounded-2xl py-3 px-5 text-sm font-bold text-white outline-none focus:border-amber-400 transition-all [color-scheme:dark]";
const labelClass = "text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2";
const PasswordToggle = ({ shown, onToggle }) => (
    <button type="button" onClick={onToggle}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-amber-400 transition-colors">
        {shown ? 'Elrejt' : 'Mutat'}
    </button>
);

function RegisterPage() {
    const [form, setForm] = useState({
        lastName: '',
        firstName: '',
        birthDate: '',
        userName: '',
        email: '',
        password: '',
        passwordAgain: ''
    });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [today] = useState(() => new Date().toLocaleDateString('sv-SE'));
    const { login } = useAuth();
    const navigate = useNavigate();

    const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (form.password.length < 6) return setError('A jelszó legalább 6 karakter legyen!');
        if (form.password !== form.passwordAgain) return setError('A két jelszó nem egyezik!');

        setSubmitting(true);
        try {
            const data = await authService.register(
                form.userName.trim(),
                form.email.trim(),
                form.password,
                form.firstName.trim(),
                form.lastName.trim(),
                form.birthDate
            );
            login(data);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Szerver hiba történt!');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="bg-slate-950 min-h-[80vh] flex items-center justify-center p-6">
            <form onSubmit={handleSubmit} className="bg-white/5 backdrop-blur border border-white/10 p-10 rounded-[2rem] w-full max-w-lg space-y-6">
                <h2 className="text-3xl font-black text-white uppercase tracking-tighter text-center">Regisztráció</h2>

                {error && (
                    <div className="bg-red-500/10 text-red-400 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-500/30">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className={labelClass}>Vezetéknév</label>
                        <input type="text" className={inputClass} value={form.lastName} onChange={set('lastName')} maxLength={100} required />
                    </div>
                    <div className="space-y-2">
                        <label className={labelClass}>Keresztnév</label>
                        <input type="text" className={inputClass} value={form.firstName} onChange={set('firstName')} maxLength={100} required />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className={labelClass}>Születési dátum</label>
                    <input type="date" className={inputClass} value={form.birthDate} onChange={set('birthDate')} max={today} min="1900-01-01" required />
                </div>

                <div className="space-y-2">
                    <label className={labelClass}>Felhasználónév</label>
                    <input type="text" className={inputClass} value={form.userName} onChange={set('userName')} maxLength={50} required />
                </div>

                <div className="space-y-2">
                    <label className={labelClass}>Email</label>
                    <input type="email" className={inputClass} value={form.email} onChange={set('email')} required />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className={labelClass}>Jelszó</label>
                        <div className="relative">
                            <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" className={`${inputClass} pr-24`} value={form.password} onChange={set('password')} required />
                            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword(s => !s)} />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className={labelClass}>Jelszó újra</label>
                        <div className="relative">
                            <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" className={`${inputClass} pr-24`} value={form.passwordAgain} onChange={set('passwordAgain')} required />
                            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword(s => !s)} />
                        </div>
                    </div>
                </div>

                <button type="submit" disabled={submitting} className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black py-4 rounded-2xl text-[11px] tracking-widest uppercase transition-all shadow-lg shadow-amber-500/20 active:scale-95 disabled:opacity-50 disabled:cursor-default">
                    {submitting ? 'Regisztráció...' : 'Fiók létrehozása'}
                </button>

                <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Már van fiókod? <Link to="/login" className="text-amber-400 hover:underline">Belépés</Link>
                </p>
            </form>
        </div>
    );
}

export default RegisterPage;