import { useState } from 'react';

const MAX_LENGTH = 1000;

const secondaryClass = "px-5 py-2.5 bg-transparent border-2 border-white/10 hover:border-white/30 text-slate-400 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40";
const dangerClass = "px-5 py-2.5 bg-transparent border-2 border-white/10 hover:border-red-500 text-slate-400 hover:text-red-400 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40";
const primaryClass = "px-6 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed";

function RatingForm({ initialScore = 0, initialText = '', busy = false, onSave, onDelete, onCancel }) {
    const [score, setScore] = useState(initialScore);
    const [text, setText] = useState(initialText);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (score < 1) return;
        onSave(score, text.trim());
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-wrap gap-2">
                {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
                    <button key={n} type="button" onClick={() => setScore(n)}
                        className={`w-10 h-10 rounded-xl text-sm font-black border-2 transition-all active:scale-95 ${n <= score
                            ? 'bg-amber-400 border-amber-400 text-slate-950'
                            : 'bg-transparent border-white/10 text-slate-400 hover:border-amber-400/60'}`}>
                        {n}
                    </button>
                ))}
            </div>

            <div className="space-y-1">
                <textarea rows={4} maxLength={MAX_LENGTH} value={text} onChange={(e) => setText(e.target.value)}
                    placeholder="Írd le a véleményed (nem kötelező)..."
                    className="w-full bg-white/5 border-2 border-white/10 rounded-2xl py-3 px-5 text-sm font-bold text-white outline-none focus:border-amber-400 transition-all resize-y placeholder:text-slate-500" />
                <p className="text-right text-[9px] font-bold text-slate-500 uppercase tracking-widest">{text.length} / {MAX_LENGTH}</p>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
                {onDelete && <button type="button" disabled={busy} onClick={onDelete} className={dangerClass}>Törlés</button>}
                {onCancel && <button type="button" disabled={busy} onClick={onCancel} className={secondaryClass}>Mégse</button>}
                <button type="submit" disabled={busy || score < 1} className={primaryClass}>
                    {busy ? 'Mentés...' : 'Mentés'}
                </button>
            </div>
        </form>
    );
}

export default RatingForm;