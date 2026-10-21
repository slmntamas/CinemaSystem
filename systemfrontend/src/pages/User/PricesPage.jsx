import { useState, useEffect } from 'react';
import pricingService from '../../services/pricingService';

const VIP_SEAT_TYPE_ID = 4; // ugyanaz, mint a terem szerkesztőben és a foglalásnál

const formatFt = (value) => `${Math.round(value).toLocaleString('hu-HU')} Ft`;

function PriceTable({ title, seatMultiplier, screeningTypes, ticketTypes, basePrice }) {
    return (
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-50 bg-slate-50/50">
                <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{title}</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50/50">
                        <tr>
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Jegytípus</th>
                            {screeningTypes.map(st => (
                                <th key={st.id} className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">
                                    {st.typeName}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {ticketTypes.map(tt => (
                            <tr key={tt.id} className="hover:bg-slate-50/50 transition-all">
                                <td className="p-5">
                                    <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{tt.name}</h5>
                                    {tt.discountMultiplier < 1 && (
                                        <p className="text-[9px] font-bold text-emerald-600 uppercase tracking-widest mt-0.5">
                                            -{Math.round((1 - tt.discountMultiplier) * 100)}% kedvezmény
                                        </p>
                                    )}
                                </td>
                                {screeningTypes.map(st => (
                                    <td key={st.id} className="p-5 text-center">
                                        <span className="text-sm font-black text-slate-900">
                                            {formatFt(basePrice * st.multiplier * seatMultiplier * tt.discountMultiplier)}
                                        </span>
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function PricesPage() {
    const [pricing, setPricing] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [selectedBase, setSelectedBase] = useState(null);

    useEffect(() => {
        let isMounted = true;

        const load = async () => {
            try {
                const data = await pricingService.getPricing();
                if (!isMounted) return;
                setPricing(data);
                setSelectedBase(data.basePrices[0] ?? null);
            } catch {
                if (isMounted) setError(true);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        load();
        return () => { isMounted = false; };
    }, []);

    if (loading) {
        return (
            <div className="py-40 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                Adatok betöltése...
            </div>
        );
    }

    if (error || !pricing) {
        return (
            <div className="py-40 text-center">
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">Az árak jelenleg nem tölthetők be.</p>
            </div>
        );
    }

    const { seatTypes, ticketTypes, basePrices } = pricing;
    const vip = seatTypes.find(t => t.id === VIP_SEAT_TYPE_ID);
    const standard = seatTypes.find(t => t.multiplier === Math.min(...seatTypes.map(t => t.multiplier)));
    const screeningTypes = seatTypes.filter(t => t.id !== VIP_SEAT_TYPE_ID);

    const hasData = ticketTypes.length > 0 && selectedBase !== null;

    return (
        <div className="max-w-5xl mx-auto px-8 py-12 space-y-10">
            <header>
                <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Jegyárak</h1>
                <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3">
                    A végső ár a vetítés típusától, a szék kategóriájától és a jegytípustól függ
                </p>
            </header>

            {!hasData ? (
                <div className="py-24 text-center bg-white rounded-[2.5rem] border border-dashed border-slate-200">
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">
                        Jelenleg nincs megjeleníthető árlista.
                    </p>
                </div>
            ) : (
                <>
                    {basePrices.length > 1 && (
                        <div className="flex flex-wrap items-center gap-4">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Alapár:</span>
                            <div className="flex flex-wrap p-1 bg-slate-100 rounded-2xl w-fit shadow-inner">
                                {basePrices.map(p => (
                                    <button key={p} type="button"
                                        onClick={() => setSelectedBase(p)}
                                        className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${selectedBase === p ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                        {formatFt(p)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <PriceTable
                        title="Normál székek"
                        seatMultiplier={standard?.multiplier ?? 1}
                        screeningTypes={screeningTypes}
                        ticketTypes={ticketTypes}
                        basePrice={selectedBase}
                    />

                    {vip && (
                        <PriceTable
                            title="VIP székek"
                            seatMultiplier={vip.multiplier}
                            screeningTypes={screeningTypes}
                            ticketTypes={ticketTypes}
                            basePrice={selectedBase}
                        />
                    )}

                    <div className="bg-slate-50 rounded-[2rem] border border-slate-100 p-6 space-y-2">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tudnivalók</p>
                        <ul className="text-xs font-medium text-slate-500 leading-relaxed list-disc list-inside space-y-1">
                            <li>A kedvezményes jegyekhez (diák, nyugdíjas, gyermek) belépéskor igazolvány vagy életkor igazolása szükséges.</li>
                            <li>Az árak forintban értendők, a kiírt vetítés alapára alapján számolva.</li>
                        </ul>
                    </div>
                </>
            )}
        </div>
    );
}

export default PricesPage;