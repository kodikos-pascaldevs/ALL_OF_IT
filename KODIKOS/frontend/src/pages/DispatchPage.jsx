import { useState } from "react";
import { CheckCircle2, FileCheck2, Truck } from "lucide-react";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import { formatDzd, formatKg } from "../utils/formatters";

export default function DispatchPage({ queue, onDispatchLot }) {
  const [certificate, setCertificate] = useState(null);
  const [busyId, setBusyId] = useState("");

  const handleDispatch = async (lotId) => {
    setBusyId(lotId);
    try {
      const res = await onDispatchLot(lotId);
      setCertificate(res);
    } finally {
      setBusyId("");
    }
  };

  const totalValueAtRisk = queue
    .filter((l) => l.urgency !== "SAFE")
    .reduce((acc, l) => acc + l.value_dzd, 0);

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-slate-400">Lots Currently in Cold Storage</p>
          <p className="mt-1 text-2xl font-bold text-white">{queue.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400">Urgent Lots (Critical / Warning)</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">
            {queue.filter((l) => l.urgency !== "SAFE").length}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400">Value at Risk (Warning or worse)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">
            {formatDzd(totalValueAtRisk)}
          </p>
        </Card>
      </div>

      {certificate && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
          <div className="flex items-center gap-3">
            <FileCheck2 className="h-6 w-6 text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-emerald-200">
                Dispatch Order Issued: {certificate.certificate_id}
              </p>
              <p className="text-xs text-emerald-300/90">
                {certificate.lot.lot_id} ({certificate.lot.crop} — {formatKg(certificate.lot.weight_kg)}) cleared for loading from {certificate.lot.room_id}.
              </p>
            </div>
          </div>
          <button
            onClick={() => setCertificate(null)}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Queue Table */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-slate-800 px-5 py-4">
          <h2 className="text-base font-bold text-white">
            Morning Dispatch Queue (Ranked by Dynamic FEFO)
          </h2>
          <p className="text-xs text-slate-400">
            Ordered by lowest Safe Days Remaining—overrides arrival date (FIFO) when a lot experiences heat or ethylene stress.
          </p>
        </div>

        {!queue.length ? (
          <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
            <CheckCircle2 className="h-8 w-8 text-emerald-400" />
            <p className="text-sm">All lots have been dispatched.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-3">Priority</th>
                  <th className="px-5 py-3">Lot & Supplier</th>
                  <th className="px-5 py-3">Room</th>
                  <th className="px-5 py-3">Weight / Value</th>
                  <th className="px-5 py-3">Safe Days Left</th>
                  <th className="px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {queue.map((lot, idx) => {
                  const variant =
                    lot.urgency === "CRITICAL"
                      ? "critical"
                      : lot.urgency === "WARNING"
                      ? "warning"
                      : "safe";

                  return (
                    <tr key={lot.lot_id} className="hover:bg-slate-800/30">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-400">
                            #{idx + 1}
                          </span>
                          <Badge variant={variant}>{lot.urgency}</Badge>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-white">
                          {lot.lot_id} — {lot.crop}
                        </p>
                        <p className="text-xs text-slate-400">
                          {lot.supplier} • Quality {Math.round(lot.intake_quality_score * 100)}% • Delay {lot.pre_arrival_delay_hours}h
                        </p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                        {lot.room_id}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">{formatKg(lot.weight_kg)}</p>
                        <p className="text-xs text-slate-400">{formatDzd(lot.value_dzd)}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`text-base font-bold ${
                            lot.urgency === "CRITICAL"
                              ? "text-rose-400"
                              : lot.urgency === "WARNING"
                              ? "text-amber-300"
                              : "text-emerald-400"
                          }`}
                        >
                          {lot.safe_days_remaining} d
                        </span>
                        {lot.excursion_penalty_days > 0 && (
                          <p className="text-[11px] text-rose-400/90">
                            -{lot.excursion_penalty_days}d excursion penalty
                          </p>
                        )}
                        {lot.estimate_unconfirmed && (
                          <p className="text-[11px] text-amber-400/90">
                            estimate unconfirmed · room silent
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          disabled={busyId === lot.lot_id}
                          onClick={() => handleDispatch(lot.lot_id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          {busyId === lot.lot_id ? "Issuing..." : "Dispatch Order"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
