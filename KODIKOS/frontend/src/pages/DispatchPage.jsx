import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Lock,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import { formatDzd, formatKg, formatTime } from "../utils/formatters";

// Until hosted auth lands (TASK-37) the demo supplies names. The backend still
// refuses an anonymous approval, so these are convenience, not a bypass.
const PROPOSER = "Shift Supervisor (demo)";
const APPROVER = "Cold Store Manager (demo)";

const urgencyVariant = (urgency) =>
  urgency === "CRITICAL" ? "critical" : urgency === "WARNING" ? "warning" : "safe";

const isExpired = (lot) => lot.safe_days_remaining <= 0;
const isSelectable = (lot) => lot.status === "IN_STORAGE" && !isExpired(lot);

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function errorText(err, fallback) {
  return err?.response?.data?.detail || err?.message || fallback;
}

/**
 * Dispatch: propose an order, then have a named manager approve it.
 *
 * Selecting lots and pressing "Propose" moves nothing. Only Approve changes lot
 * state, and the backend refuses it without a name. That two-step is the whole
 * point of FR-17/FR-18, so the UI mirrors it rather than hiding it.
 */
export default function DispatchPage({
  queue,
  orders = [],
  onProposeOrder,
  onApproveOrder,
  onRejectOrder,
}) {
  const [selected, setSelected] = useState([]);
  const [form, setForm] = useState({
    buyer_code: "MADAR Holding",
    truck: "TRUCK-16",
    planned_date: todayIso(),
    transit_h: 6,
  });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  // Keep the selection valid as the queue changes, and pre-select the most urgent
  // eligible lot so the demo can propose in one click.
  useEffect(() => {
    const eligible = queue.filter(isSelectable).map((lot) => lot.lot_id);
    setSelected((prev) => {
      const kept = prev.filter((id) => eligible.includes(id));
      // Return the same reference when nothing changed so a poll does not force a
      // re-render. Only auto-select when the previous selection is now empty.
      if (kept.length) return kept.length === prev.length ? prev : kept;
      return eligible.length ? [eligible[0]] : [];
    });
  }, [queue]);

  const selectedLots = useMemo(
    () => queue.filter((lot) => selected.includes(lot.lot_id)),
    [queue, selected],
  );
  const selectedValue = selectedLots.reduce((sum, lot) => sum + lot.value_dzd, 0);
  const totalValueAtRisk = queue
    .filter((lot) => lot.urgency !== "SAFE")
    .reduce((sum, lot) => sum + lot.value_dzd, 0);

  const pendingOrders = orders.filter((order) => order.status === "PENDING");
  const decidedOrders = orders.filter((order) => order.status !== "PENDING").slice(0, 5);

  const toggle = (lotId) =>
    setSelected((prev) =>
      prev.includes(lotId) ? prev.filter((id) => id !== lotId) : [...prev, lotId],
    );

  const handlePropose = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!selected.length) {
      setError("Select at least one lot to dispatch.");
      return;
    }
    setBusy("propose");
    try {
      const order = await onProposeOrder({
        lot_ids: selected,
        buyer_code: form.buyer_code.trim(),
        truck: form.truck.trim(),
        planned_date: form.planned_date,
        transit_h: Number(form.transit_h),
        proposed_by: PROPOSER,
      });
      setNotice(
        `Order #${order.order_id} proposed — PENDING approval. No lot has moved yet.`,
      );
      setSelected([]);
    } catch (err) {
      setError(errorText(err, "Could not create the proposal"));
    } finally {
      setBusy("");
    }
  };

  const handleApprove = async (orderId) => {
    setError("");
    setNotice("");
    setBusy(`approve-${orderId}`);
    try {
      const order = await onApproveOrder(orderId, APPROVER);
      setNotice(
        `Order #${order.order_id} approved by ${order.approved_by}. ${order.lot_ids.length} lot(s) dispatched.`,
      );
    } catch (err) {
      setError(errorText(err, "Could not approve the order"));
    } finally {
      setBusy("");
    }
  };

  const handleReject = async (orderId) => {
    setError("");
    setNotice("");
    if (!rejectReason.trim()) {
      setError("A rejection needs a reason.");
      return;
    }
    setBusy(`reject-${orderId}`);
    try {
      await onRejectOrder(orderId, APPROVER, rejectReason.trim());
      setNotice(`Order #${orderId} rejected. No lot moved.`);
      setRejectingId(null);
      setRejectReason("");
    } catch (err) {
      setError(errorText(err, "Could not reject the order"));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-slate-400">Lots Currently in Cold Storage</p>
          <p className="mt-1 text-2xl font-bold text-white">{queue.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400">Urgent Lots (Critical / Warning)</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">
            {queue.filter((lot) => lot.urgency !== "SAFE").length}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-400">Value at Risk (Warning or worse)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">
            {formatDzd(totalValueAtRisk)}
          </p>
        </Card>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Queue with selection */}
        <Card className="overflow-hidden p-0 lg:col-span-2">
          <div className="border-b border-slate-800 px-5 py-4">
            <h2 className="text-base font-bold text-white">
              Morning Dispatch Queue (Ranked by Dynamic FEFO)
            </h2>
            <p className="text-xs text-slate-400">
              Select lots to propose a dispatch. Lowest Safe Days first — heat or
              ethylene stress overrides arrival order.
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
                    <th className="px-4 py-3"> </th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Lot &amp; Supplier</th>
                    <th className="px-4 py-3">Room</th>
                    <th className="px-4 py-3">Weight / Value</th>
                    <th className="px-4 py-3">Safe Days Left</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {queue.map((lot, idx) => {
                    const expired = isExpired(lot);
                    const selectable = isSelectable(lot);
                    return (
                      <tr
                        key={lot.lot_id}
                        className={`hover:bg-slate-800/30 ${selectable ? "" : "opacity-60"}`}
                      >
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${lot.lot_id}`}
                            checked={selected.includes(lot.lot_id)}
                            disabled={!selectable}
                            onChange={() => toggle(lot.lot_id)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-600 bg-slate-900 accent-emerald-500 disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-slate-400">
                              #{idx + 1}
                            </span>
                            <Badge variant={urgencyVariant(lot.urgency)}>
                              {lot.urgency}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-white">
                            {lot.lot_id} — {lot.crop}
                          </p>
                          <p className="text-xs text-slate-400">
                            {lot.supplier} • Quality{" "}
                            {Math.round(lot.intake_quality_score * 100)}% • Delay{" "}
                            {lot.pre_arrival_delay_hours}h
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-300">
                          {lot.room_id}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-white">{formatKg(lot.weight_kg)}</p>
                          <p className="text-xs text-slate-400">{formatDzd(lot.value_dzd)}</p>
                        </td>
                        <td className="px-4 py-3.5">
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
                          {expired && (
                            <p className="text-[11px] font-semibold text-rose-400">
                              EXPIRED — write off, cannot dispatch
                            </p>
                          )}
                          {!expired && lot.status === "HELD" && (
                            <p className="text-[11px] font-semibold text-amber-300">
                              HELD — release before dispatch
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Proposal form */}
        <Card className="h-fit">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Send className="h-4 w-4 text-emerald-400" /> Propose Dispatch
          </h2>
          <p className="mt-1 text-[11px] text-slate-400">
            {selected.length} lot(s) selected · {formatDzd(selectedValue)}
          </p>

          <form onSubmit={handlePropose} className="mt-4 space-y-3">
            <label className="block text-[11px] font-semibold text-slate-400">
              Buyer
              <input
                value={form.buyer_code}
                onChange={(e) => setForm({ ...form, buyer_code: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </label>
            <label className="block text-[11px] font-semibold text-slate-400">
              Truck
              <input
                value={form.truck}
                onChange={(e) => setForm({ ...form, truck: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[11px] font-semibold text-slate-400">
                Planned date
                <input
                  type="date"
                  value={form.planned_date}
                  onChange={(e) => setForm({ ...form, planned_date: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-[11px] font-semibold text-slate-400">
                Transit (h)
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={form.transit_h}
                  onChange={(e) => setForm({ ...form, transit_h: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500">
              Proposed by <span className="text-slate-300">{PROPOSER}</span>
            </p>
            <button
              type="submit"
              disabled={busy === "propose" || !selected.length}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {busy === "propose" ? "Proposing…" : "Propose (moves no lot)"}
            </button>
          </form>
        </Card>
      </div>

      {/* Pending orders — the approval gate */}
      <Card className="p-0">
        <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-4">
          <ShieldCheck className="h-4 w-4 text-cyan-400" />
          <h2 className="text-base font-bold text-white">Pending Approval</h2>
          <span className="text-xs text-slate-400">
            {pendingOrders.length === 0 ? "none" : `${pendingOrders.length} awaiting a manager`}
          </span>
        </div>

        {pendingOrders.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">
            No orders waiting. Propose a dispatch above; it will stay pending until a
            named manager approves it.
          </p>
        ) : (
          <ul className="divide-y divide-slate-800/80">
            {pendingOrders.map((order) => (
              <li key={order.order_id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">
                        ORDER #{order.order_id}
                      </span>
                      <Badge variant="warning">PENDING</Badge>
                      <span className="text-xs text-slate-400">
                        {order.buyer_code} · {order.truck} · {order.planned_date} ·{" "}
                        {order.transit_h}h transit
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      {order.lots.map((lot) => lot.lot_id).join(", ")}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Proposed by {order.proposed_by} · {formatTime(order.proposed_at)}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApprove(order.order_id)}
                        disabled={busy === `approve-${order.order_id}`}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {busy === `approve-${order.order_id}` ? "Approving…" : "Approve"}
                      </button>
                      <button
                        onClick={() =>
                          setRejectingId(
                            rejectingId === order.order_id ? null : order.order_id,
                          )
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                    <p className="flex items-center gap-1 text-[10px] text-slate-500">
                      <Lock className="h-3 w-3" /> Approving as {APPROVER}
                    </p>
                  </div>
                </div>

                {rejectingId === order.order_id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                    <input
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Reason for rejection (required)"
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white outline-none focus:border-rose-500"
                    />
                    <button
                      onClick={() => handleReject(order.order_id)}
                      disabled={busy === `reject-${order.order_id}`}
                      className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-rose-400 disabled:opacity-50 cursor-pointer"
                    >
                      {busy === `reject-${order.order_id}` ? "Rejecting…" : "Confirm reject"}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Recent decisions */}
      {decidedOrders.length > 0 && (
        <Card className="p-0">
          <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-4">
            <FileCheck2 className="h-4 w-4 text-slate-400" />
            <h2 className="text-base font-bold text-white">Recent Decisions</h2>
          </div>
          <ul className="divide-y divide-slate-800/80">
            {decidedOrders.map((order) => (
              <li
                key={order.order_id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-slate-400">#{order.order_id}</span>
                  <Badge variant={order.status === "APPROVED" ? "safe" : "neutral"}>
                    {order.status}
                  </Badge>
                  <span className="text-slate-300">
                    {order.lots.map((lot) => lot.lot_id).join(", ")}
                  </span>
                  <span className="text-slate-500">
                    {order.buyer_code} · {order.truck}
                  </span>
                </div>
                <span className="text-slate-500">
                  {order.status === "APPROVED"
                    ? `by ${order.approved_by} · ${formatTime(order.approved_at)}`
                    : `by ${order.rejected_by} · ${order.rejection_reason}`}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
