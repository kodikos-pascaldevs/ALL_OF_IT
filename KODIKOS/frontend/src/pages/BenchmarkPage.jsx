import { BarChart3, TrendingDown } from "lucide-react";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Spinner from "../components/ui/Spinner";
import { formatDzd, formatKg } from "../utils/formatters";

export default function BenchmarkPage({ benchmark }) {
  if (!benchmark) {
    return <Spinner label="Loading 50-lot AI vs FIFO simulation..." />;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <TrendingDown className="h-4 w-4" />
            SAVED VS. STANDARD FIFO SPREADSHEET
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-400">
            {formatDzd(benchmark.saved_vs_fifo_dzd)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Measured on {benchmark.sample_size} synthetic Algerian cold-storage lots
          </p>
        </Card>

        <Card className="border-cyan-500/30 bg-cyan-500/5">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <BarChart3 className="h-4 w-4" />
            SAVED VS. AD-HOC ("WHOEVER CALLS FIRST")
          </div>
          <p className="mt-2 text-3xl font-extrabold text-cyan-400">
            {formatDzd(benchmark.saved_vs_adhoc_dzd)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Direct spoilage reduction from dynamic shelf-life prioritization
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="text-base font-bold text-white">
          Model vs. Simple-Rules Baseline ({benchmark.sample_size} Lots)
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Proof for Kodikos Evidence Pack: Dynamic FEFO catches heat-stressed newer lots that a static FIFO rule leaves in storage until they rot.
        </p>

        <div className="mt-5 space-y-4">
          {benchmark.results.map((row) => {
            const isBest = row.strategy === "DYNAMIC_FEFO";
            return (
              <div
                key={row.strategy}
                className={`rounded-xl border p-4 ${
                  isBest
                    ? "border-emerald-500/50 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-950/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{row.strategy}</span>
                    {isBest && <Badge variant="safe">OUR ENGINE</Badge>}
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-white">
                      {row.spoilage_pct}% Spoilage
                    </span>
                    <span className="ml-2 text-xs text-slate-400">
                      ({row.spoiled_lots}/{row.total_lots} lots • {formatKg(row.spoiled_kg)} lost)
                    </span>
                  </div>
                </div>

                <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      isBest ? "bg-emerald-400" : row.strategy === "FIFO" ? "bg-amber-400" : "bg-rose-500"
                    }`}
                    style={{ width: `${Math.min(100, row.spoilage_pct * 3)}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  Lost Value: <span className="font-semibold text-slate-200">{formatDzd(row.spoiled_value_dzd)}</span>
                </p>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
