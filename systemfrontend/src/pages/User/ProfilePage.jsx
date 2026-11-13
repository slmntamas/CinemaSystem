import { useState, useEffect } from 'react';
import profileService from '../../services/profileService';
import { useAuth } from '../../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';

const inputClass = "w-full bg-white/5 border-2 border-white/10 rounded-2xl py-3 px-5 text-sm font-bold text-white outline-none focus:border-amber-400 transition-all [color-scheme:dark]";
const labelClass = "text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2";
const saveClass = "px-6 py-3 bg-amber-400 text-slate-950 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-300 transition-all shadow-lg shadow-amber-500/20 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed";
const readOnlyClass = "w-full bg-white/5 rounded-2xl py-3 px-5 text-sm font-bold text-slate-400 truncate";
const dangerClass = "bg-transparent border-2 border-white/10 hover:border-red-500 text-slate-400 hover:text-red-400 px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-white/10 disabled:hover:text-slate-400";
const secondaryClass = "bg-transparent border-2 border-white/10 hover:border-white/30 text-slate-400 hover:text-white px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40";

const getErrorMessage = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

const Section = ({ title, children }) => (
    <section className="bg-white/5 backdrop-blur border border-white/10 rounded-[2rem] p-8 space-y-6">
        <div className="flex items-center gap-4">
            <h2 className="font-black text-xs uppercase tracking-[0.2em] text-amber-400">{title}</h2>
            <div className="h-px flex-1 bg-white/10"></div>
        </div>
        {children}
    </section>
);

const Message = ({ message }) => {
    if (!message) return null;
    const color = message.type === 'ok'
        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
        : 'bg-red-500/10 text-red-400 border-red-500/30';
    return (
        <div className={`${color} p-4 rounded-2xl text-[10px] font-black uppercase text-center border`}>
            {message.text}
        </div>
    );
};

const sameIds = (a, b) => a.length === b.length && a.every(id => b.includes(id));

function ProfilePage() {
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const { user, login, logout } = useAuth();
    const navigate = useNavigate();
    const [account, setAccount] = useState({ userName: '', email: '' });
    const [accountForm, setAccountForm] = useState({ userName: '', email: '', password: '' });
    const [personal, setPersonal] = useState({ firstName: '', lastName: '', birthDate: '' });
    const [accountMsg, setAccountMsg] = useState(null);
    const [savingAccount, setSavingAccount] = useState(false);

    const [passwords, setPasswords] = useState({ current: '', next: '', again: '' });
    const [passwordMsg, setPasswordMsg] = useState(null);
    const [savingPassword, setSavingPassword] = useState(false);

    const [allGenres, setAllGenres] = useState([]);
    const [selectedGenres, setSelectedGenres] = useState([]);
    const [savedGenres, setSavedGenres] = useState([]);
    const [genreSearch, setGenreSearch] = useState('');
    const [genreMsg, setGenreMsg] = useState(null);
    const [savingGenres, setSavingGenres] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteMsg, setDeleteMsg] = useState(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const load = async () => {
            try {
                const [profile, genres] = await Promise.all([
                    profileService.getProfile(),
                    profileService.getGenres()
                ]);
                if (!isMounted) return;

                setAccount({ userName: profile.userName, email: profile.email });
                setAccountForm({ userName: profile.userName, email: profile.email, password: '' });
                setPersonal({
                    firstName: profile.firstName || '',
                    lastName: profile.lastName || '',
                    birthDate: profile.birthDate || ''
                });
                setAllGenres(genres);
                setSelectedGenres(profile.genreIds);
                setSavedGenres(profile.genreIds);
            } catch (err) {
                console.error("Hiba a profil betöltésekor:", err);
                if (isMounted) setLoadError(true);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        load();
        return () => { isMounted = false; };
    }, []);

    const accountChanged =
        accountForm.userName.trim() !== account.userName ||
        accountForm.email.trim() !== account.email;

    const genresChanged = !sameIds(selectedGenres, savedGenres);

    const visibleGenres = allGenres.filter(g =>
        g.name.toLowerCase().includes(genreSearch.trim().toLowerCase())
    );

    const handleSaveAccount = async (e) => {
        e.preventDefault();
        setSavingAccount(true);
        setAccountMsg(null);
        try {
            const result = await profileService.updateAccount(
                accountForm.userName.trim(),
                accountForm.email.trim(),
                accountForm.password
            );
            setAccount({ userName: result.userName, email: result.email });
            setAccountForm({ userName: result.userName, email: result.email, password: '' });
            login({ ...user, userName: result.userName, email: result.email, token: result.token });
            setAccountMsg({ type: 'ok', text: 'A fiókadatok elmentve.' });
        } catch (err) {
            setAccountMsg({ type: 'error', text: getErrorMessage(err, 'A mentés nem sikerült!') });
        } finally {
            setSavingAccount(false);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        setPasswordMsg(null);

        if (passwords.next.length < 6)
            return setPasswordMsg({ type: 'error', text: 'Az új jelszó legalább 6 karakter legyen!' });
        if (passwords.next !== passwords.again)
            return setPasswordMsg({ type: 'error', text: 'A két új jelszó nem egyezik!' });

        setSavingPassword(true);
        try {
            await profileService.changePassword(passwords.current, passwords.next);
            setPasswords({ current: '', next: '', again: '' });
            setPasswordMsg({ type: 'ok', text: 'A jelszó módosítva.' });
        } catch (err) {
            setPasswordMsg({ type: 'error', text: getErrorMessage(err, 'A jelszó módosítása nem sikerült!') });
        } finally {
            setSavingPassword(false);
        }
    };

    const toggleGenre = (id) => {
        setGenreMsg(null);
        setSelectedGenres(prev => prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]);
    };

    const handleSaveGenres = async () => {
        setSavingGenres(true);
        setGenreMsg(null);
        try {
            await profileService.updateGenres(selectedGenres);
            setSavedGenres(selectedGenres);
            setGenreMsg({ type: 'ok', text: 'A kedvelt műfajok elmentve.' });
        } catch (err) {
            setGenreMsg({ type: 'error', text: getErrorMessage(err, 'A mentés nem sikerült!') });
        } finally {
            setSavingGenres(false);
        }
    };

    const openDelete = () => {
        setDeleteMsg(null);
        setDeletePassword('');
        setDeleteOpen(true);
    };

    const closeDelete = () => {
        setDeleteOpen(false);
        setDeletePassword('');
        setDeleteMsg(null);
    };

    const handleDeleteAccount = async (e) => {
        e.preventDefault();
        if (!window.confirm('Biztosan véglegesen törlöd a fiókodat? Ez nem vonható vissza.')) return;
        setDeleting(true);
        setDeleteMsg(null);
        try {
            const result = await profileService.deleteAccount(deletePassword);
            const note = result.cancelledBookings > 0
                ? `\n\n${result.cancelledBookings} foglalásodat automatikusan lemondtuk.`
                : '';
            alert(`A fiókodat töröltük.${note}`);
            logout();
            navigate('/', { replace: true });
        } catch (err) {
            setDeleteMsg({ type: 'error', text: getErrorMessage(err, 'A törlés nem sikerült!') });
            setDeleting(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-slate-950 min-h-screen py-40 text-center font-bold text-slate-500 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                Adatok betöltése...
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="bg-slate-950 min-h-screen py-40 text-center">
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">A profil jelenleg nem tölthető be.</p>
            </div>
        );
    }

    return (
        <div className="bg-slate-950 text-white min-h-screen">
            <div className="max-w-3xl mx-auto px-8 py-14 space-y-8">
                <header>
                    <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Profilom</h1>
                </header>

                {/* SZEMÉLYES ADATOK */}
                <Section title="Fiókadatok">
                    <form onSubmit={handleSaveAccount} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className={labelClass}>Felhasználónév</label>
                                <input type="text" maxLength={50} className={inputClass}
                                    value={accountForm.userName}
                                    onChange={(e) => setAccountForm({ ...accountForm, userName: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <label className={labelClass}>Email</label>
                                <input type="email" maxLength={255} className={inputClass}
                                    value={accountForm.email}
                                    onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })} />
                            </div>
                        </div>

                        {accountChanged && (
                            <div className="space-y-2 md:w-1/2">
                                <label className={labelClass}>Jelenlegi jelszó a megerősítéshez</label>
                                <input type="password" autoComplete="current-password" className={inputClass}
                                    value={accountForm.password}
                                    onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })} />
                            </div>
                        )}

                        <Message message={accountMsg} />

                        <div className="flex justify-end">
                            <button type="submit"
                                disabled={savingAccount || !accountChanged || !accountForm.password}
                                className={saveClass}>
                                {savingAccount ? 'Mentés...' : 'Mentés'}
                            </button>
                        </div>
                    </form>
                </Section>

                <Section title="Személyes adatok">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className={labelClass}>Keresztnév</label>
                            <div className={readOnlyClass}>{personal.firstName || '—'}</div>
                        </div>
                        <div className="space-y-2">
                            <label className={labelClass}>Vezetéknév</label>
                            <div className={readOnlyClass}>{personal.lastName || '—'}</div>
                        </div>
                    </div>
                    <div className="space-y-2 md:w-1/2">
                        <label className={labelClass}>Születési dátum</label>
                        <div className={readOnlyClass}>
                            {personal.birthDate
                                ? new Date(`${personal.birthDate}T00:00:00`).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' })
                                : '—'}
                        </div>
                    </div>

                </Section>

                {/* JELSZÓ */}
                <Section title="Jelszó módosítása">
                    <form onSubmit={handleChangePassword} className="space-y-6">
                        <div className="space-y-2">
                            <label className={labelClass}>Jelenlegi jelszó</label>
                            <input type="password" autoComplete="current-password" className={inputClass}
                                value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className={labelClass}>Új jelszó</label>
                                <input type="password" autoComplete="new-password" className={inputClass}
                                    value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <label className={labelClass}>Új jelszó újra</label>
                                <input type="password" autoComplete="new-password" className={inputClass}
                                    value={passwords.again} onChange={(e) => setPasswords({ ...passwords, again: e.target.value })} />
                            </div>
                        </div>

                        <Message message={passwordMsg} />

                        <div className="flex justify-end">
                            <button type="submit"
                                disabled={savingPassword || !passwords.current || !passwords.next || !passwords.again}
                                className={saveClass}>
                                {savingPassword ? 'Mentés...' : 'Jelszó módosítása'}
                            </button>
                        </div>
                    </form>
                </Section>

                {/* KEDVELT MŰFAJOK */}
                <Section title="Kedvelt műfajok">
                    <div className="flex flex-col md:flex-row md:items-center gap-4">
                        <div className="relative flex-1 group">
                            <input
                                type="text"
                                placeholder="MŰFAJ KERESÉSE..."
                                className="w-full bg-white/5 border-2 border-white/10 rounded-2xl py-3 px-5 text-xs font-bold outline-none text-white focus:border-amber-400 transition-all uppercase placeholder:text-slate-500"
                                value={genreSearch}
                                onChange={(e) => setGenreSearch(e.target.value)}
                            />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">
                            {selectedGenres.length} kijelölve
                        </span>
                    </div>

                    {allGenres.length === 0 ? (
                        <p className="text-[10px] font-bold text-slate-300 uppercase italic">Még nincs elérhető műfaj.</p>
                    ) : visibleGenres.length === 0 ? (
                        <p className="text-[10px] font-bold text-slate-300 uppercase italic">Nincs a keresésnek megfelelő műfaj.</p>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {visibleGenres.map(g => {
                                const active = selectedGenres.includes(g.id);
                                return (
                                    <button
                                        key={g.id}
                                        type="button"
                                        onClick={() => toggleGenre(g.id)}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border-2 transition-all active:scale-95 ${active
                                            ? 'bg-amber-400 border-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                                            : 'bg-transparent border-white/10 text-slate-300 hover:border-amber-400/60 hover:text-amber-400'}`}
                                    >
                                        {g.name}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <Message message={genreMsg} />

                    <div className="flex justify-end">
                        <button type="button" onClick={handleSaveGenres} disabled={savingGenres || !genresChanged} className={saveClass}>
                            {savingGenres ? 'Mentés...' : 'Mentés'}
                        </button>
                    </div>
                </Section>
                <Section title="Fiók törlése">

                    {!deleteOpen ? (
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                A fiók törlése végleges, nem vonható vissza.
                            </p>
                            <button type="button" onClick={openDelete} className={dangerClass}>Fiók törlése</button>
                        </div>
                    ) : (
                        <form onSubmit={handleDeleteAccount} className="space-y-6">
                            <ul className="space-y-2 text-[11px] font-bold text-slate-300">
                                <li>A neved, a születési dátumod és a kedvelt műfajaid véglegesen törlődnek.</li>
                                <li>A foglalásaid és a véleményeid név nélkül megmaradnak.</li>
                                <li>
                                    A még lemondható foglalásaidat a{' '}
                                    <Link to="/foglalasaim" className="text-amber-400 hover:underline">Foglalásaim</Link>{' '}
                                    oldalon most is lemondhatod, de a fiók törlésekor automatikusan lemondjuk őket.
                                </li>
                                <li>A vetítés előtti 1 órán belüli foglalások már nem mondhatók le: ezek a jegyek érvényesek maradnak, de az árukat nem kapod vissza, és a törlés után nem fogod látni őket.</li>
                                <li>A törlés után nem tudsz többé belépni.</li>
                            </ul>

                            <div className="space-y-2 md:w-1/2">
                                <label className={labelClass}>Jelszó a megerősítéshez</label>
                                <input type="password" autoComplete="current-password" className={inputClass}
                                    value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
                            </div>

                            <div className="flex flex-wrap justify-end gap-3">
                                <button type="button" disabled={deleting} onClick={closeDelete} className={secondaryClass}>Mégse</button>
                                <button type="submit" disabled={deleting || !deletePassword} className={dangerClass}>
                                    {deleting ? 'Törlés...' : 'Fiók végleges törlése'}
                                </button>
                            </div>
                        </form>
                    )}

                    <Message message={deleteMsg} />
                </Section>
            </div>
        </div>
    );
}

export default ProfilePage;