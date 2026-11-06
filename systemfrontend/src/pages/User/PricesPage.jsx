import { useState, useEffect } from 'react';
import pricingService from '../../services/pricingService';

const VIP_SEAT_TYPE_ID = 4;

const formatFt = (value) => `${Math.round(value).toLocaleString('hu-HU')} Ft`;

function PriceTable({ title, seatMultiplier, screeningTypes, ticketTypes, basePrice }) {
    return (
        <div className="rounded-[2rem] bg-white/5 backdrop-blur border border-white/10 overflow-hidden">
            <div className="px-8 py-6 border-b border-white/10">
                <h3 className="font-black text-xs uppercase tracking-[0.2em] text-amber-400">{title}</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-white/10">
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Jegytípus</th>
                            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Kedvezmény</th>
                            {screeningTypes.map(st => (
                                <th key={st.id} className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">
                                    {st.typeName}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {ticketTypes.map(tt => (
                            <tr key={tt.id} className="hover:bg-white/5 transition-all">
                                <td className="p-5">
                                    <h5 className="font-black text-white text-sm uppercase tracking-tighter leading-tight">{tt.name}</h5>
                                </td>
                                <td className="p-5 text-center">
                                    <span className="text-sm font-black text-amber-400">
                                        {tt.discountMultiplier < 1 ? `-${Math.round((1 - tt.discountMultiplier) * 100)}%` : '—'}
                                    </span>
                                </td>
                                {screeningTypes.map(st => (
                                    <td key={st.id} className="p-5 text-center">
                                        <span className="text-sm font-black text-white">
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
            <div className="bg-slate-950 min-h-screen py-40 text-center font-bold text-slate-500 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                Adatok betöltése...
            </div>
        );
    }

    if (error || !pricing) {
        return (
            <div className="bg-slate-950 min-h-screen py-40 text-center">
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
        <div className="bg-slate-950 text-white min-h-screen">
            <div className="max-w-5xl mx-auto px-8 py-14 space-y-10">
                <header>
                    <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Jegyárak</h1>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2">
                        A végső ár a vetítés típusától, a szék kategóriájától és a jegytípustól függ
                    </p>
                </header>

                {!hasData ? (
                    <div className="py-24 text-center rounded-[2rem] border border-dashed border-white/15 bg-white/5">
                        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic">
                            Jelenleg nincs megjeleníthető árlista.
                        </p>
                    </div>
                ) : (
                    <>
                        {basePrices.length > 1 && (
                            <div className="flex flex-wrap items-center gap-4">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Alapár:</span>
                                <div className="flex flex-wrap p-1 bg-white/5 border border-white/10 rounded-2xl">
                                    {basePrices.map(p => (
                                        <button key={p} type="button"
                                            onClick={() => setSelectedBase(p)}
                                            className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${selectedBase === p ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'}`}>
                                            {formatFt(p)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <PriceTable
                            title="Normál székek"
                            accent="bg-blue-500"
                            seatMultiplier={standard?.multiplier ?? 1}
                            screeningTypes={screeningTypes}
                            ticketTypes={ticketTypes}
                            basePrice={selectedBase}
                        />

                        {vip && (
                            <PriceTable
                                title="VIP székek"
                                accent="bg-amber-400"
                                seatMultiplier={vip.multiplier}
                                screeningTypes={screeningTypes}
                                ticketTypes={ticketTypes}
                                basePrice={selectedBase}
                            />
                        )}

                        <div className="rounded-[2rem] bg-white/5 border border-white/10 p-6 space-y-2">
                            <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Tudnivalók</p>
                            <ul className="text-xs font-medium text-slate-400 leading-relaxed list-disc list-inside space-y-1">
                                <li>A kedvezményes jegyekhez (diák, nyugdíjas, gyermek) belépéskor igazolvány vagy életkor igazolása szükséges.</li>
                                <li>Az árak forintban értendők, a kiírt vetítés alapára alapján számolva.</li>
                            </ul>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

export default PricesPage;