import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";

const REASONS = [
  "soft rot after excursion",
  "chilling injury",
  "handling damage",
  "commercial expiry exceeded",
];

export default function LotDetailPage({
  lots,
  lot: lotProp,
  role,
  offline,
  onHold,
  onRelease,
  onWriteOff,
  onBack,
}) {
  const { lotId } = useParams();
  const lot = lotProp || lots?.find((l) => l.id === lotId);

  const [holdReason] = useState("inspection needed");
  const [writeOffKg, setWriteOffKg] = useState(lot ? Math.min(400, lot.quantity_kg) : 100);
  const [writeOffReason, setWriteOffReason] = useState(REASONS[0]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (lot) {
      setWriteOffKg(Math.min(400, lot.quantity_kg));
      setMsg("");
    }
  }, [lot?.id]);

  if (!lot) {
    return (
      <div className="rounded-xl border border-[#0F2942]/15 bg-white p-6">
        <p>Lot not found.</p>
        <button type="button" onClick={onBack} className="btn btn-primary mt-3">
          Back
        </button>
      </div>
    );
  }

  const c = lot.components;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="btn btn-outline btn-sm h-10 border-[#0F2942]/25 bg-white text-[#0F2942]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Queue
      </button>

      <PageHeader
        title={`${lot.id} — ${lot.crop_key}`}
        subtitle={`${lot.room_id} · ${lot.quantity_kg.toLocaleString()} kg (${lot.volume_m3} m³) · ${lot.value_dzd.toLocaleString()} DZD · State: ${lot.state}`}
        actions={
          <>
            {lot.state === "IN_STORAGE" && (
              <button
                type="button"
                disabled={offline || role === "anonymous"}
                onClick={() => {
                  const res = onHold(lot.id, holdReason);
                  if (res && !res.ok) setMsg(res.detail);
                }}
                className="btn btn-outline h-11 border-[#0F2942]/30 bg-white text-[#0F2942]"
              >
                Hold lot
              </button>
            )}
            {lot.state === "HELD" && (
              <button
                type="button"
                disabled={offline || role !== "manager"}
                onClick={() => {
                  const res = onRelease(lot.id);
                  if (res && !res.ok) setMsg(res.detail);
                }}
                className="btn btn-primary h-11"
              >
                Release hold
              </button>
            )}
          </>
        }
      />

      {/* 6-Tile Q10 Shelf-Life Breakdown */}
      <div className="space-y-3 rounded-2xl border border-[#0F2942]/15 bg-white p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          {[
            ["Base life", `${c.base_life} d`],
            ["− Quality", `${c.quality_loss} d`],
            ["− Delay", `${c.delay_loss} d`],
            ["− Storage", `${c.storage_loss} d`],
            ["− Temp loss", `${c.temperature_loss} d`],
            ["= Remaining", `${c.remaining_days} d`],
          ].map(([lbl, val], idx) => (
            <div
              key={lbl}
              className={`rounded-xl p-3.5 text-center ${
                idx === 5 ? "bg-[#0284C7] text-white" : "bg-[#F3F6FA] text-[#0F2942]"
              }`}
            >
              <div className="text-xs opacity-80">{lbl}</div>
              <div className="font-display tabular-nums mt-0.5 text-xl font-bold">{val}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-[#0F2942]/70">
          Source: {c.source_note}. Estimated remaining commercial life — not an AI prediction.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-2xl border border-[#0F2942]/15 bg-white p-6 lg:col-span-2">
          <h2 className="font-display text-xl font-bold text-[#0F2942]">Lot event timeline</h2>
          <div className="divide-y divide-[#0F2942]/10">
            {lot.events.map((ev) => (
              <div key={ev.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row">
                <div>
                  <div className="font-bold text-[#0F2942]">{ev.type}</div>
                  <div className="text-xs text-[#0F2942]/70">
                    actor: {ev.actor} · hash: <span className="tabular-nums">{ev.hash}</span>
                  </div>
                </div>
                <span className="tabular-nums text-xs font-medium text-[#0F2942]/75">{ev.ts}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#0F2942]/15 bg-white p-6">
          <h2 className="font-display text-xl font-bold text-[#0F2942]">Write-off</h2>
          {msg && <div className="text-sm font-semibold text-[#0284C7]">{msg}</div>}
          {lot.state !== "IN_STORAGE" && lot.state !== "HELD" ? (
            <p className="text-sm text-[#0F2942]/75">Lot is {lot.state} and cannot be written off.</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = onWriteOff(lot.id, writeOffKg, writeOffReason);
                setMsg(res.ok ? "Write-off recorded." : res.detail);
              }}
              className="space-y-3.5"
            >
              <label className="form-control block">
                <span className="label-text mb-1 block text-sm font-semibold">
                  kg (max {lot.quantity_kg})
                </span>
                <input
                  type="number"
                  min={1}
                  max={lot.quantity_kg}
                  value={writeOffKg}
                  onChange={(e) => setWriteOffKg(Number(e.target.value))}
                  className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA] tabular-nums"
                />
              </label>

              <label className="form-control block">
                <span className="label-text mb-1 block text-sm font-semibold">Reason</span>
                <select
                  value={writeOffReason}
                  onChange={(e) => setWriteOffReason(e.target.value)}
                  className="select select-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA]"
                >
                  {REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                disabled={offline || role !== "manager"}
                className="btn btn-neutral h-11 w-full"
              >
                Record write-off
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
