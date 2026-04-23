export default function BetCard({ label, value }) {
  return (
    <div className="rounded-3xl bg-slate-900/90 p-5 text-slate-200 shadow-xl shadow-slate-950/20">
      <p className="text-sm uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
    </div>
  );
}
