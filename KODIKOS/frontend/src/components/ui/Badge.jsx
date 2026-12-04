export default function Badge({ variant = "neutral", children }) {
  const styles = {
    critical: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    warning: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    safe: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    info: "bg-cyan-500/15 text-cyan-300 border-cyan-500/40",
    neutral: "bg-slate-800 text-slate-300 border-slate-700",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        styles[variant] || styles.neutral
      }`}
    >
      {children}
    </span>
  );
}
