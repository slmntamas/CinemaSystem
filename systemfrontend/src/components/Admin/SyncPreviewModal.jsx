import { useState, useEffect } from 'react';
import movieService from '../../services/movieService';

const Chips = ({ items, sign, color }) => items.length > 0 && (
    <div className="flex flex-wrap gap-2">
        {items.map(name => (
            <span key={`${sign}${name}`} className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-tighter border ${color}`}>
                {sign} {name}
            </span>
        ))}
    </div>
);

const Value = ({ field, side }) => {
    const value = side === 'current' ? field.current : field.tmdb;

    if (field.group === 'image') {
        return value
            ? <img src={value} alt="" className="h-28 rounded-xl border border-slate-100 shadow-sm object-cover" />
            : <span className="text-[10px] font-bold text-slate-300 uppercase italic">Nincs</span>;
    }

    return value
        ? <p className="text-xs font-bold text-slate-700 leading-relaxed break-words line-clamp-6">{value}</p>
        : <span className="text-[10px] font-bold text-slate-300 uppercase italic">Üres</span>;
};

function SyncPreviewModal({ movieId, movieTitle, onClose, onApplied }) {
    const [preview, setPreview] = useState(null);
    const [selected, setSelected] = useState(() => new Set());
    const [loading, setLoading] = useState(true);
    const [applying, setApplying] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;

        const load = async () => {
            try {
                const data = await movieService.getSyncPreview(movieId);
                if (!isMounted) return;
                setPreview(data);
                setSelected(new Set(data.fields.filter(f => f.differs).map(f => f.key)));
            } catch (err) {
                if (isMounted) setError(typeof err.response?.data === 'string' ? err.response.data : 'Az összehasonlítás nem sikerült.');
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        load();
        return () => { isMounted = false; };
    }, [movieId]);

    const differing = preview?.fields.filter(f => f.differs) || [];
    const same = preview?.fields.filter(f => !f.differs) || [];
    const allSelected = differing.length > 0 && differing.every(f => selected.has(f.key));

    const toggle = (key) => {
        setSelected(prev => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const toggleAll = () => {
        setSelected(allSelected ? new Set() : new Set(differing.map(f => f.key)));
    };

    const handleApply = async () => {
        setApplying(true);
        setError('');
        try {
            const result = await movieService.applySync(movieId, [...selected]);
            await onApplied(result);
        } catch (err) {
            setError(typeof err.response?.data === 'string' ? err.response.data : 'Az alkalmazás nem sikerült.');
            setApplying(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[120] flex items-center justify-center p-4 overflow-y-auto leading-relaxed text-left">
            <div className="bg-white w-full max-w-4xl rounded-[3rem] shadow-2xl overflow-hidden my-auto border border-slate-200">

                {/* FEJLÉC */}
                <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                    <div className="min-w-0">
                        <h2 className="font-black tracking-tighter text-2xl text-slate-900 uppercase">TMDB szinkronizálás</h2>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 truncate">{movieTitle}</p>
                    </div>
                    <button onClick={onClose}
                        className="w-10 h-10 shrink-0 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all font-bold text-xl">
                        ✕
                    </button>
                </div>

                <div className="p-8 space-y-6">
                    {loading ? (
                        <div className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                            Összehasonlítás a TMDB-vel...
                        </div>
                    ) : error && !preview ? (
                        <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-100">{error}</div>
                    ) : (
                        <>
                            {differing.length === 0 ? (
                                <div className="py-12 text-center bg-slate-50 rounded-[2rem] border border-dashed border-slate-200">
                                    <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">
                                        A film adatai megegyeznek a TMDB-vel.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            {differing.length} eltérő mező • {selected.size} kijelölve
                                        </p>
                                        <button type="button" onClick={toggleAll}
                                            className="px-4 py-2 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-500 hover:text-blue-600 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
                                            {allSelected ? 'Kijelölés törlése' : 'Mind kijelöl'}
                                        </button>
                                    </div>

                                    <div className="space-y-4">
                                        {differing.map(field => (
                                            <label key={field.key}
                                                className={`block rounded-[2rem] border-2 p-6 cursor-pointer transition-all ${selected.has(field.key) ? 'border-blue-200 bg-blue-50/30' : 'border-slate-100 bg-white'}`}>
                                                <div className="flex items-center gap-4 mb-4">
                                                    <input type="checkbox" checked={selected.has(field.key)} onChange={() => toggle(field.key)}
                                                        className="w-5 h-5 accent-blue-600 cursor-pointer" />
                                                    <h4 className="font-black text-xs uppercase tracking-[0.15em] text-slate-700">{field.label}</h4>
                                                    {field.note && (
                                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{field.note}</span>
                                                    )}
                                                </div>

                                                {field.group === 'list' && (
                                                    <div className="space-y-3 pl-9">
                                                        <Chips items={field.added} sign="+" color="bg-emerald-50 text-emerald-600 border-emerald-100" />
                                                        <Chips items={field.removed} sign="−" color="bg-red-50 text-red-500 border-red-100" />
                                                    </div>
                                                )}

                                                {field.group !== 'list' && (
                                                    <div className="grid md:grid-cols-2 gap-6 pl-9">
                                                        <div className="space-y-2">
                                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Jelenlegi</p>
                                                            <Value field={field} side="current" />
                                                        </div>
                                                        <div className="space-y-2">
                                                            <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest">TMDB</p>
                                                            <Value field={field} side="tmdb" />
                                                        </div>
                                                    </div>
                                                )}
                                            </label>
                                        ))}
                                    </div>
                                </>
                            )}

                            {same.length > 0 && (
                                <details className="group">
                                    <summary className="cursor-pointer text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-700">
                                        {same.length} mező egyezik
                                    </summary>
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        {same.map(f => (
                                            <span key={f.key} className="px-3 py-1 bg-slate-100 text-slate-500 rounded-lg text-[10px] font-black uppercase tracking-tighter border border-slate-200">
                                                {f.label}
                                            </span>
                                        ))}
                                    </div>
                                </details>
                            )}

                            {error && (
                                <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-100">{error}</div>
                            )}
                        </>
                    )}
                </div>

                {/* LÁBLÉC */}
                {!loading && preview && (
                    <div className="px-8 py-6 border-t border-slate-100 bg-slate-50/80 flex gap-4">
                        <button type="button" onClick={onClose}
                            className="flex-1 py-4 rounded-2xl bg-white border-2 border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-900 hover:border-slate-300 transition-all active:scale-95">
                            Mégse
                        </button>
                        <button type="button" disabled={applying || selected.size === 0} onClick={handleApply}
                            className="flex-[2] py-4 rounded-2xl bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
                            {applying ? 'Alkalmazás...' : `Alkalmazás (${selected.size})`}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default SyncPreviewModal;