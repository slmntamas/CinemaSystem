import { useState, useEffect, useCallback } from 'react';
import pricingAdminService from '../../services/pricingAdminService';

const percentOf = (multiplier) => Math.round((1 - multiplier) * 100);

// Egész szám 0 és 100 között, különben null
const parsePercent = (text) => {
    const n = Number(text);
    return String(text).trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
};

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const SectionTitle = ({ children, action }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
        {action}
    </div>
);

const errorText = (err, fallback) =>
    typeof err.response?.data === 'string' ? err.response.data : fallback;

function PricingPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [basePrice, setBasePrice] = useState('');
    const [percents, setPercents] = useState({});
    const [busy, setBusy] = useState(null);

    const load = useCallback(async () => {
        try {
            const result = await pricingAdminService.get();
            setData(result);
            setBasePrice(String(result.defaultBasePrice));
            setPercents(Object.fromEntries(
                result.ticketTypes.map(t => [t.id, String(percentOf(t.discountMultiplier))])
            ));
            setError('');
        } catch (err) {
            console.error("Hiba az árak betöltésekor:", err);
            setError('Az árak nem tölthetők be.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const baseNumber = Number(basePrice);
    const baseValid = String(basePrice).trim() !== '' && baseNumber >= 0;
    const baseChanged = data && baseNumber !== Number(data.defaultBasePrice);

    const rows = data
        ? data.ticketTypes.map(type => {
            const current = percentOf(type.discountMultiplier);
            const next = parsePercent(percents[type.id] ?? '');
            return { type, current, next, invalid: next === null, changed: next !== null && next !== current };
        })
        : [];
    const discountsInvalid = rows.some(r => r.invalid);
    const changedRows = rows.filter(r => r.changed);
    const canSaveDiscounts = busy === null && !discountsInvalid && changedRows.length > 0;

    const handleSaveBase = async () => {
        if (!baseValid || !baseChanged) return;
        setNotice('');
        setBusy('base');
        try {
            const result = await pricingAdminService.updateBasePrice(baseNumber);
            setData(prev => ({ ...prev, defaultBasePrice: result.defaultBasePrice, updatedAt: result.updatedAt }));
            setBasePrice(String(result.defaultBasePrice));
            setNotice('Az alapár alapértéke elmentve. A következő új vetítésnél már ez töltődik elő.');
        } catch (err) {
            alert(errorText(err, 'A mentés nem sikerült.'));
        } finally {
            setBusy(null);
        }
    };

    const handleSaveDiscounts = async () => {
        if (!canSaveDiscounts) return;

        const lines = changedRows.map(r => `• ${r.type.name}: ${r.current}% → ${r.next}%`).join('\n');
        if (!window.confirm(
            `Biztosan módosítod a kedvezményeket?\n\n${lines}\n\n` +
            `Az új értékek azonnal érvényesek minden új vásárlásra, a már kiírt vetítésekre is. ` +
            `A korábban megvásárolt jegyeket nem érinti.`
        )) return;

        setNotice('');
        setBusy('discounts');
        try {
            const result = await pricingAdminService.updateDiscounts(
                changedRows.map(r => ({ id: r.type.id, discountPercent: r.next }))
            );
            setData(prev => ({
                ...prev,
                ticketTypes: prev.ticketTypes.map(t => {
                    const updated = result.find(x => x.id === t.id);
                    return updated ? { ...t, discountMultiplier: updated.discountMultiplier } : t;
                })
            }));
            setPercents(prev => {
                const next = { ...prev };
                result.forEach(u => { next[u.id] = String(percentOf(u.discountMultiplier)); });
                return next;
            });
            setNotice(`${result.length} kedvezmény elmentve.`);
        } catch (err) {
            alert(errorText(err, 'A mentés nem sikerült.'));
        } finally {
            setBusy(null);
        }
    };

    const screeningTypes = data ? data.screeningTypes : [];
    const seatTypes = data ? data.seatTypes : [];

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="mb-4">
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Árak és kedvezmények</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
            </header>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                {loading ? (
                    <div className="py-20 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                        Adatok szinkronizálása...
                    </div>
                ) : error || !data ? (
                    <div className="py-20 text-center text-slate-400 font-bold text-xs italic tracking-widest uppercase">
                        {error || 'Az árak nem tölthetők be.'}
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">

                        {notice && (
                            <div className="px-8 py-4 bg-emerald-50/60 text-emerald-600 text-[10px] font-black uppercase tracking-widest">
                                {notice}
                            </div>
                        )}

                        {/* VETÍTÉS TÍPUSOK (CSAK OLVASHATÓ) */}
                        <section className="p-8 space-y-6">
                            <SectionTitle>Vetítés típusok</SectionTitle>
                            <div className="overflow-x-auto">
                                <div className="flex divide-x divide-slate-200">
                                    {screeningTypes.map(st => (
                                        <div key={st.id} className="px-6 first:pl-0 shrink-0">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{st.typeName}</p>
                                            <p className="text-sm font-black text-slate-900 leading-tight">{st.multiplier}x</p>
                                        </div>
                                    ))}
                                    </div>
                            </div>

                            <SectionTitle>Szék kategóriák</SectionTitle>
                            <div className="overflow-x-auto">
                                <div className="flex divide-x divide-slate-200">
                                    {seatTypes.map(st => (
                                        <div key={st.id} className="px-6 first:pl-0 shrink-0">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{st.typeName}</p>
                                            <p className="text-sm font-black text-slate-900 leading-tight">{st.multiplier}x</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </section>

                        {/* KEDVEZMÉNYEK */}
                        <section>
                            <div className="p-8 pb-4">
                                <SectionTitle action={
                                    <div className="flex items-center gap-4">
                                        {(discountsInvalid || changedRows.length > 0) && (
                                            <span className={`text-[9px] font-bold uppercase tracking-widest ${discountsInvalid ? 'text-red-500' : 'text-slate-400'}`}>
                                                {discountsInvalid
                                                    ? 'Érvénytelen érték (0-100 közötti egész szám)'
                                                    : `${changedRows.length} módosítás`}
                                            </span>
                                        )}
                                        <button type="button"
                                            disabled={!canSaveDiscounts}
                                            onClick={handleSaveDiscounts}
                                            className="bg-blue-600 hover:bg-blue-700 text-white font-black py-2.5 px-6 rounded-xl transition-all shadow-lg text-[10px] tracking-widest uppercase active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed">
                                            {busy === 'discounts' ? 'Mentés...' : 'Mentés'}
                                        </button>
                                    </div>
                                }>
                                    Kedvezmények
                                </SectionTitle>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-slate-50/50">
                                        <tr>
                                            <th className="px-8 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">Jegytípus</th>
                                            <th className="px-8 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Jelenlegi</th>
                                            <th className="px-8 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Új kedvezmény (%)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {rows.map(({ type, current, invalid, changed }) => (
                                            <tr key={type.id} className="hover:bg-slate-50/50 transition-all">
                                                <td className="px-8 py-2.5">
                                                    <h5 className="font-black text-slate-900 text-xs uppercase tracking-tighter">{type.name}</h5>
                                                </td>
                                                <td className="px-8 py-2.5 text-center">
                                                    <span className="text-xs font-black text-emerald-600">
                                                        {current > 0 ? `-${current}%` : '—'}
                                                    </span>
                                                </td>
                                                <td className="px-8 py-2.5 text-center">
                                                    <input type="number" min="0" max="100" step="1"
                                                        className={`w-20 bg-slate-100/50 border-none rounded-lg px-2 py-1.5 text-xs font-bold text-center ${invalid ? 'ring-2 ring-red-300 text-red-500' : changed ? 'ring-2 ring-blue-300 text-blue-600' : 'text-slate-900'}`}
                                                        value={percents[type.id] ?? ''}
                                                        onChange={(e) => setPercents(prev => ({ ...prev, [type.id]: e.target.value }))} />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        {/* JEGYÁR (ALAPÁR ALAPÉRTÉKE) */}
                        <section className="p-8 space-y-6">
                            <SectionTitle>Jegyár</SectionTitle>
                            <div className="flex flex-wrap items-end gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Alapár alapértéke (Ft)</label>
                                    <input type="number" min="0"
                                        className="w-48 bg-slate-100/50 border-none rounded-2xl p-4 text-sm font-bold text-slate-900"
                                        value={basePrice} onChange={(e) => setBasePrice(e.target.value)} />
                                </div>
                                <button type="button"
                                    disabled={busy !== null || !baseValid || !baseChanged}
                                    onClick={handleSaveBase}
                                    className="bg-blue-600 hover:bg-blue-700 text-white font-black py-4 px-8 rounded-2xl transition-all shadow-lg text-[10px] tracking-widest uppercase active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed">
                                    {busy === 'base' ? 'Mentés...' : 'Mentés'}
                                </button>
                            </div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                                Utoljára módosítva: {formatDateTime(data.updatedAt)}
                            </p>
                        </section>
                    </div>
                )}
            </div>
        </div>
    );
}

export default PricingPage;