const SIZES = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-7 h-7 text-[10px]',
    md: 'w-8 h-8 text-xs',
};

const getBadge = (rating, isAdultOnly) => {
    if (isAdultOnly) {
        return { label: 'X', color: 'border-red-600 text-red-600', title: 'Csak nagykorúak számára (X)' };
    }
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

function AgeBadge({ rating, isAdultOnly = false, size = 'md' }) {
    const { label, color, title } = getBadge(rating, isAdultOnly);

    return (
        <span title={title} className={`${SIZES[size]} shrink-0 rounded-full border-2 flex items-center justify-center font-black ${color}`}>
            {label}
        </span>
    );
}

export default AgeBadge;