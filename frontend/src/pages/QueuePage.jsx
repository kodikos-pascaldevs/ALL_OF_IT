import { useEffect, useState } from "react";
import { AlertCircle, ClipboardCheck, X } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";

function lotTone(lot) {
  if (lot.status_class === "CRITICAL" || lot.blocked) return "primary";
  if (lot.status_class === "WARNING") return "navy";
  return "subtle";
}

export default function QueuePage({
  queue,
  heldLots,
  transitH,
  onTransitChange,
  role,
  offline,
  onProposeOrder,
  onOpenLot,
  onOrderProposed,
}) {
  const [selectedIds, setSelectedIds] = useState(
    queue.find((l) => !l.blocked) ? [queue.find((l) => !l.blocked).id] : []
  );
  const [proposeOpen, setProposeOpen] = useState(false);
  const [buyerCode, setBuyerCode] = useState("B-03");
  const [truck, setTruck] = useState("T-01");
  const [plannedDate, setPlannedDate] = useState("2026-12-05");
  const [reasonOutOrder, setReasonOutOrder] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const validIds = new Set(queue.filter((l) => !l.blocked).map((l) => l.id));
    setSelectedIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      if (filtered.length > 0) return filtered;
      const firstDispatchable = queue.find((l) => !l.blocked);
      return firstDispatchable ? [firstDispatchable.id] : [];
    });
  }, [queue]);

  useEffect(() => {
    if (!proposeOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setProposeOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [proposeOpen]);

  useEffect(() => {
    if (!errorMsg) return;
    const timer = setTimeout(() => setErrorMsg(""), 4500);
    return () => clearTimeout(timer);
  }, [errorMsg]);

  const dispatchableIds = queue.filter((l) => !l.blocked).map((l) => l.id);
  const allSelected =
    dispatchableIds.length > 0 && dispatchableIds.every((id) => selectedIds.includes(id));

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : dispatchableIds);
  };

  const handleOpenPropose = () => {
    setErrorMsg("");
    setProposeOpen(true);
  };

  const handlePropose = (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setErrorMsg("Select at least one lot.");
      return;
    }
    const res = onProposeOrder({
      lot_ids: selectedIds,
      buyer_code: buyerCode,
      truck,
      planned_date: plannedDate,
      reason_if_out_of_order: reasonOutOrder,
    });
    if (!res.ok) {
      setErrorMsg(res.detail);
      return;
    }
    setErrorMsg("");
    setReasonOutOrder("");
    setProposeOpen(false);
    onOrderProposed();
  };

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="Dispatch queue"
          subtitle="Ranked by estimated remaining commercial life. Expired lots are blocked (write off only)."
          actions={
            <>
              <label className="form-control w-36">
                <span className="label-text mb-1 text-xs font-semibold text-[#0F2942]">
                  Transit hours (1–72)
                </span>
                <input
                  type="number"
                  min={1}
                  max={72}
                  value={transitH}
                  onChange={(e) =>
                    onTransitChange(Math.min(72, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="input input-bordered h-11 border-[#0F2942]/25 bg-white font-bold tabular-nums"
                />
              </label>

              <button
                type="button"
                onClick={handleOpenPropose}
                aria-label="Open propose dispatch order dialog"
                className="btn btn-primary h-11 px-5 text-sm font-semibold"
              >
                <ClipboardCheck className="h-4 w-4" />
                Propose order
                {selectedIds.length > 0 && (
                  <span className="tabular-nums rounded-full bg-white px-2 py-0.5 text-xs font-bold text-[#0F2942]">
                    {selectedIds.length}
                  </span>
                )}
              </button>
            </>
          }
        />

        {/* Ranked Queue Data Table */}
        <div className="overflow-hidden rounded-2xl border border-[#0F2942]/15 bg-white">
          <div className="overflow-x-auto">
            <table className="table w-full text-sm">
              <thead className="bg-[#F3F6FA] text-xs uppercase tracking-wide text-[#0F2942]/75">
                <tr>
                  <th className="w-12">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      disabled={dispatchableIds.length === 0}
                      onChange={toggleAll}
                      aria-label="Select all available lots"
                      className="checkbox checkbox-primary checkbox-sm disabled:cursor-not-allowed disabled:opacity-40"
                    />
                  </th>
                  <th>Rank</th>
                  <th>Lot</th>
                  <th>Room</th>
                  <th>Value</th>
                  <th>Remaining</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {queue.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-sm text-[#0F2942]/70">
                      No active lots in queue.
                    </td>
                  </tr>
                ) : (
                  queue.map((lot) => {
                    const isSelected = !lot.blocked && selectedIds.includes(lot.id);
                    return (
                      <tr
                        key={lot.id}
                        className="border-t border-[#0F2942]/10 hover:bg-[#F3F6FA]/50"
                      >
                        <td className="w-12">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={lot.blocked}
                            onChange={() => !lot.blocked && toggleSelect(lot.id)}
                            aria-label={`Select ${lot.id}`}
                            className="checkbox checkbox-primary checkbox-sm disabled:cursor-not-allowed disabled:opacity-40"
                          />
                        </td>
                        <td>
                          <span className="font-display tabular-nums inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3F6FA] text-sm font-bold text-[#0F2942]">
                            {lot.rank}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => onOpenLot(lot.id)}
                            className="text-left font-bold text-[#0F2942] hover:text-[#0284C7] hover:underline"
                          >
                            {lot.id}
                          </button>
                          <div className="text-xs text-[#0F2942]/70">{lot.crop_key}</div>
                        </td>
                        <td className="font-medium text-[#0F2942]/85">{lot.room_id}</td>
                        <td className="tabular-nums text-[#0F2942]/85">
                          <div>{lot.value_dzd.toLocaleString()} DZD</div>
                          {lot.unconfirmed && (
                            <div className="text-xs font-semibold text-[#0284C7]">
                              estimate unconfirmed
                            </div>
                          )}
                        </td>
                        <td className="font-display tabular-nums font-bold text-[#0F2942]">
                          {lot.remaining_days} d
                        </td>
                        <td>
                          <StatusBadge tone={lotTone(lot)}>
                            {lot.blocked ? "Expired — write off" : lot.status_class}
                          </StatusBadge>
                        </td>
                        <td className="text-right">
                          {lot.blocked ? (
                            <button
                              type="button"
                              onClick={() => onOpenLot(lot.id)}
                              className="btn btn-neutral btn-xs h-8 px-3 font-semibold"
                            >
                              Write off
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenLot(lot.id)}
                              className="btn btn-outline btn-xs h-8 border-[#0F2942]/25 px-3 text-[#0F2942]"
                            >
                              Details
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {heldLots.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-[#0F2942]/15 bg-white p-5">
            <h2 className="font-display text-lg font-bold text-[#0F2942]">
              On Hold (excluded from proposal)
            </h2>
            {heldLots.map((h) => (
              <div key={h.id} className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => onOpenLot(h.id)}
                  className="font-semibold text-[#0F2942] hover:text-[#0284C7] hover:underline"
                >
                  {h.id} · {h.crop_key} ({h.room_id})
                </button>
                <StatusBadge tone="held">HELD</StatusBadge>
              </div>
            ))}
          </div>
        )}

        {proposeOpen && (
          <div
            className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-[#0F2942]/45 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="propose-order-dialog-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setProposeOpen(false);
            }}
          >
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#0F2942]/15 bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4 border-b border-[#0F2942]/10 pb-4">
                <div>
                  <h2
                    id="propose-order-dialog-title"
                    className="font-display text-2xl font-bold text-[#0F2942]"
                  >
                    Propose dispatch order
                  </h2>
                  <p className="mt-0.5 text-sm text-[#0F2942]/75">
                    PENDING — no lot moves until a named manager approves.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProposeOpen(false)}
                  aria-label="Close propose order dialog"
                  className="btn btn-ghost btn-sm h-9 w-9 p-0 text-[#0F2942]/70 hover:text-[#0F2942]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handlePropose} className="mt-5 space-y-4">
                <div className="rounded-xl bg-[#F3F6FA] px-4 py-3 text-sm text-[#0F2942]">
                  <span className="font-semibold">Selected lots: </span>
                  <span className="tabular-nums font-bold text-[#0284C7]">
                    {selectedIds.length > 0 ? selectedIds.join(", ") : "None selected"}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="form-control">
                    <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                      Buyer code
                    </span>
                    <input
                      type="text"
                      maxLength={32}
                      required
                      value={buyerCode}
                      onChange={(e) => setBuyerCode(e.target.value)}
                      className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA]"
                    />
                  </label>

                  <label className="form-control">
                    <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                      Truck
                    </span>
                    <input
                      type="text"
                      maxLength={16}
                      required
                      value={truck}
                      onChange={(e) => setTruck(e.target.value)}
                      className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA]"
                    />
                  </label>

                  <label className="form-control">
                    <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                      Planned date
                    </span>
                    <input
                      type="date"
                      required
                      value={plannedDate}
                      onChange={(e) => setPlannedDate(e.target.value)}
                      className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA]"
                    />
                  </label>
                </div>

                <label className="form-control">
                  <span className="label-text mb-1 text-sm font-semibold text-[#0F2942]">
                    Out-of-order reason (required if skipping a lower-life lot)
                  </span>
                  <input
                    type="text"
                    value={reasonOutOrder}
                    onChange={(e) => setReasonOutOrder(e.target.value)}
                    placeholder="Optional unless skipping a more urgent lot..."
                    className="input input-bordered h-11 w-full border-[#0F2942]/25 bg-[#F3F6FA] text-sm"
                  />
                </label>

                <div className="flex items-center justify-end gap-3 border-t border-[#0F2942]/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setProposeOpen(false)}
                    className="btn btn-outline h-11 border-[#0F2942]/25 text-[#0F2942]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={offline || role !== "manager" || selectedIds.length === 0}
                    className="btn btn-primary h-11 px-7 text-sm font-semibold"
                  >
                    Propose order
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-6 right-6 z-[60] !mt-0 flex w-[calc(100vw-2rem)] max-w-md items-start gap-3 rounded-xl border-2 border-[#0F2942] bg-white p-4 shadow-xl"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#0284C7]" />
          <div className="flex-1 text-sm font-semibold text-[#0F2942]">{errorMsg}</div>
          <button
            type="button"
            onClick={() => setErrorMsg("")}
            aria-label="Dismiss error toast"
            className="btn btn-ghost btn-xs h-7 w-7 p-0 text-[#0F2942]/60 hover:text-[#0F2942]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
