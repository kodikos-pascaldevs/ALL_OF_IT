import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { fetchRoomLots } from "../../api/coldchain";
import Badge from "./Badge";

const URGENCY_VARIANT = { CRITICAL: "critical", WARNING: "warning", SAFE: "safe" };

/**
 * The lots physically inside one room.
 *
 * Fetched on demand (only when the row is opened) so the rooms list stays light.
 * The list is the detail behind the card's "N lots in storage" count - same
 * IN_STORAGE/HELD rule, same order, so the two can never disagree. Nothing here
 * controls equipment; it is a read-only view for deciding what to dispatch.
 */
export default function RoomLots({ roomId, lotCount }) {
  const [open, setOpen] = useState(false);
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Refetch when the room's lot count changes while open, so an intake or a
  // dispatch is reflected without collapsing the row.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setError("");
    fetchRoomLots(roomId)
      .then((data) => alive && setLots(data))
      .catch((err) => alive && setError(err.message || "Could not load the lots"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, roomId, lotCount]);

  return (
    <div className="mt-3 border-t border-slate-800 pt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-1 text-[11px] font-semibold text-slate-300 hover:text-white"
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        {open ? "Hide lots" : `Show lots (${lotCount})`}
      </button>

      {open && (
        <div className="mt-2 space-y-1">
          {loading && <p className="text-[11px] text-slate-500">Loading…</p>}
          {error && <p className="text-[11px] text-rose-400">{error}</p>}
          {!loading && !error && lots.length === 0 && (
            <p className="text-[11px] text-slate-500">No lots in this room.</p>
          )}
          {lots.map((lot) => (
            <div
              key={lot.lot_id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-200">
                  {lot.lot_id}
                  <span className="ml-1 font-normal text-slate-400">
                    · {lot.crop} · {lot.weight_kg} kg
                  </span>
                </p>
                <p className="text-[10px] text-slate-500">
                  {lot.safe_days_remaining} d left · {lot.days_in_storage} d stored
                  {lot.status === "HELD" && " · on hold"}
                  {lot.estimate_unconfirmed && " · estimate unconfirmed"}
                </p>
              </div>
              <Badge variant={URGENCY_VARIANT[lot.urgency] || "neutral"}>
                {lot.urgency}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
