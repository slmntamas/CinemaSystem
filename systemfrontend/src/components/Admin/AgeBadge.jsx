const getBadge = (rating) => {
    if (typeof rating !== 'number' || rating < 0) {
        return { label: '?', color: 'border-slate-300 text-slate-400', title: 'Korhatár ismeretlen' };
    }
    if (rating === 0) {
        return { label: 'KN', color: 'border-emerald-600 text-emerald-600', title: 'Korhatár nélkül megtekinthető' };
    }
    if (rating >= 18) {
        return { label: rating, color: 'border-red-600 text-red-600', title: `${rating} éven aluliak számára nem ajánlott` };
    }
    return { label: rating, color: 'border-amber-500 text-amber-500', title: `${rating} éven aluliak számára nem ajánlott` };
};

function AgeBadge({ rating }) {
    const { label, color, title } = getBadge(rating);

    return (
        <div title={title} className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-black text-xs ${color}`}>
            {label}
        </div>
    );
}

export default AgeBadge;