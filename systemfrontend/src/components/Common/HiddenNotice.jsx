function HiddenNotice() {
    return (
        <p className="px-4 py-3 rounded-2xl border border-red-500/30 bg-red-500/10 text-[10px] font-black text-red-400 uppercase tracking-widest">
            Az adminisztrátor elrejtette ezt a véleményt, mások nem látják. Az értékelés nem módosítható.
        </p>
    );
}

export default HiddenNotice;