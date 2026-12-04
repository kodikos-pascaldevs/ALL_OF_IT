import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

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

  const [holdReason, setHoldReason] = useState("inspection needed");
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
        Back
      </button>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#0F2942]">
            {lot.id} — {lot.crop_key}
          </h1>
          <p className="mt-1 tabular-nums text-base text-[#0F2942]/75">
            {lot.room_id} · {lot.quantity_kg.toLocaleString()} kg ({lot.volume_m3} m³) ·{" "}
            {lot.value_dzd.toLocaleString()} DZD · State: <strong>{lot.state}</strong>
          </p>
        </div>

        <div className="flex gap-2">
          {lot.state === "IN_STORAGE" && (
            <button
              type="button"
              disabled={offline || role === "anonymous"}
              onClick={async () => {
                const res = await onHold(lot.id, holdReason);
                if (res && !res.ok) setMsg(res.detail);
              }}
              className="btn btn-outline border-[#0F2942]/30 text-[#0F2942]"
            >
              Hold lot
            </button>
          )}
          {lot.state === "HELD" && (
            <button
              type="button"
              disabled={offline || role !== "manager"}
              onClick={async () => {
                const res = await onRelease(lot.id);
                if (res && !res.ok) setMsg(res.detail);
              }}
              className="btn btn-primary"
            >
              Release hold
            </button>
          )}
        </div>
      </div>

      {/* 5-Component Shelf-Life Breakdown (§7.6) */}
      <div className="space-y-2 rounded-2xl border border-[#0F2942]/15 bg-white p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          {[
            ["Base life", `${c.base_life} d`],
            ["− Quality", `${c.quality_loss} d`],
            ["− Delay", `${c.delay_loss} d`],
            ["− Storage", `${c.storage_loss} d`],
            ["− Temp loss", `${c.temperature_loss} d`],
            ["Remaining (backend)", `${c.remaining_days} d`],
          ].map(([lbl, val], idx) => (
            <div
              key={lbl}
              className={`rounded-xl p-3 text-center ${
                idx === 5 ? "bg-[#0284C7] text-white" : "bg-[#F3F6FA] text-[#0F2942]"
              }`}
            >
              <div className="text-xs opacity-80">{lbl}</div>
              <div className="font-display tabular-nums text-xl font-bold">{val}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-[#0F2942]/70">
          Source: {c.source_note}. Estimated remaining commercial life — not an AI prediction.
          Components are rounded to 0.1 d; the remaining figure comes from the backend and is
          authoritative, so the parts can differ from it by 0.1 d.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Derived event timeline (the tamper-evident hash chain is TASK-27/28) */}
        <div className="rounded-2xl border border-[#0F2942]/15 bg-white p-6 space-y-3 lg:col-span-2">
          <h2 className="font-display text-xl font-bold text-[#0F2942]">Lot event timeline</h2>
          <p className="text-xs text-[#0F2942]/60">
            Derived from the lot record. The tamper-evident hash chain is not built yet (TASK-27/28).
          </p>
          <div className="divide-y divide-[#0F2942]/10">
            {lot.events.length === 0 ? (
              <p className="py-3 text-sm text-[#0F2942]/60">No events recorded for this lot yet.</p>
            ) : (
              lot.events.map((ev) => (
                <div key={ev.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row">
                  <div>
                    <div className="font-bold text-[#0F2942]">{ev.type}</div>
                    <div className="text-xs text-[#0F2942]/70">
                      actor: {ev.actor} · ref: <span className="tabular-nums">{ev.ref}</span>
                    </div>
                  </div>
                  <span className="tabular-nums text-xs font-medium text-[#0F2942]/75">{ev.ts}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Write-off (§7.11) */}
        <div className="rounded-2xl border border-[#0F2942]/15 bg-white p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F2942]">Write-off</h2>
          {msg && <div className="text-sm font-semibold text-[#0284C7]">{msg}</div>}
          {lot.state !== "IN_STORAGE" && lot.state !== "HELD" ? (
            <p className="text-sm text-[#0F2942]/75">Lot is {lot.state} and cannot be written off.</p>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await onWriteOff(lot.id, writeOffKg, writeOffReason);
                setMsg(res.ok ? "Write-off recorded." : res.detail);
              }}
              className="space-y-3"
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
