import { useState, useEffect } from 'react';
import profileService from '../../services/profileService';

const inputClass = "w-full bg-white/5 border-2 border-white/10 rounded-2xl py-3 px-5 text-sm font-bold text-white outline-none focus:border-amber-400 transition-all [color-scheme:dark]";
const labelClass = "text-[10px] font-black text-slate-400 uppercase tracking-widest block text-left ml-2";
const saveClass = "px-6 py-3 bg-amber-400 text-slate-950 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-300 transition-all shadow-lg shadow-amber-500/20 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed";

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
    const [account, setAccount] = useState({ userName: '', email: '' });

    const [form, setForm] = useState({ firstName: '', lastName: '', birthDate: '' });
    const [savedForm, setSavedForm] = useState({ firstName: '', lastName: '', birthDate: '' });
    const [personalMsg, setPersonalMsg] = useState(null);
    const [savingPersonal, setSavingPersonal] = useState(false);
    const [today] = useState(() => new Date().toLocaleDateString('sv-SE'));

    const [passwords, setPasswords] = useState({ current: '', next: '', again: '' });
    const [passwordMsg, setPasswordMsg] = useState(null);
    const [savingPassword, setSavingPassword] = useState(false);

    const [allGenres, setAllGenres] = useState([]);
    const [selectedGenres, setSelectedGenres] = useState([]);
    const [savedGenres, setSavedGenres] = useState([]);
    const [genreSearch, setGenreSearch] = useState('');
    const [genreMsg, setGenreMsg] = useState(null);
    const [savingGenres, setSavingGenres] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const load = async () => {
            try {
                const [profile, genres] = await Promise.all([
                    profileService.getProfile(),
                    profileService.getGenres()
                ]);
                if (!isMounted) return;

                const personal = {
                    firstName: profile.firstName || '',
                    lastName: profile.lastName || '',
                    birthDate: profile.birthDate || ''
                };
                setAccount({ userName: profile.userName, email: profile.email });
                setForm(personal);
                setSavedForm(personal);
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

    const personalChanged =
        form.firstName !== savedForm.firstName ||
        form.lastName !== savedForm.lastName ||
        form.birthDate !== savedForm.birthDate;

    const genresChanged = !sameIds(selectedGenres, savedGenres);

    const visibleGenres = allGenres.filter(g =>
        g.name.toLowerCase().includes(genreSearch.trim().toLowerCase())
    );

    const handleSavePersonal = async (e) => {
        e.preventDefault();
        setSavingPersonal(true);
        setPersonalMsg(null);
        try {
            await profileService.updateProfile(
                form.firstName.trim(),
                form.lastName.trim(),
                form.birthDate || null
            );
            const trimmed = { ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim() };
            setForm(trimmed);
            setSavedForm(trimmed);
            setPersonalMsg({ type: 'ok', text: 'A személyes adatok elmentve.' });
        } catch (err) {
            setPersonalMsg({ type: 'error', text: getErrorMessage(err, 'A mentés nem sikerült!') });
        } finally {
            setSavingPersonal(false);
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
                <Section title="Személyes adatok">
                    <form onSubmit={handleSavePersonal} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className={labelClass}>Felhasználónév</label>
                                <div className="w-full bg-white/5 rounded-2xl py-3 px-5 text-sm font-bold text-slate-400">{account.userName}</div>
                            </div>
                            <div className="space-y-2">
                                <label className={labelClass}>Email</label>
                                <div className="w-full bg-white/5 rounded-2xl py-3 px-5 text-sm font-bold text-slate-400 truncate">{account.email}</div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className={labelClass}>Keresztnév</label>
                                <input type="text" maxLength={100} className={inputClass}
                                    value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <label className={labelClass}>Vezetéknév</label>
                                <input type="text" maxLength={100} className={inputClass}
                                    value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                            </div>
                        </div>

                        <div className="space-y-2 md:w-1/2">
                            <label className={labelClass}>Születési dátum</label>
                            <input type="date" max={today} className={inputClass}
                                value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
                        </div>

                        <Message message={personalMsg} />

                        <div className="flex justify-end">
                            <button type="submit" disabled={savingPersonal || !personalChanged} className={saveClass}>
                                {savingPersonal ? 'Mentés...' : 'Mentés'}
                            </button>
                        </div>
                    </form>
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
            </div>
        </div>
    );
}

export default ProfilePage;