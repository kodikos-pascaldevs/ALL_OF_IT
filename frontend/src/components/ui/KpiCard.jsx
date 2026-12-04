/**
 * Elevated KPI summary card matching Figma KpiCard component.
 */
export default function KpiCard({ title, value, subtext, valueClassName = "text-[#0F2942]" }) {
  return (
    <div className="rounded-xl border border-[#0F2942]/15 bg-white px-5 py-4">
      <div className="text-sm font-semibold text-[#0F2942]/65">{title}</div>
      <div className={`font-display tabular-nums mt-1.5 text-2xl font-bold ${valueClassName}`}>
        {value}
      </div>
      <div className="mt-1 text-xs font-medium text-[#0F2942]/72">{subtext}</div>
    </div>
  );
}
