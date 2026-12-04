import { History } from "lucide-react";
import { useRoomExcursions } from "../../hooks/useRoomExcursions";
import { formatTime } from "../../utils/formatters";

function formatDuration(minutes) {
  if (minutes <= 0) return "<1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/**
 * The room's recorded out-of-range periods.
 *
 * This is the evidence behind the "Excursion Detected" banner: a banner says a
 * room is hot now, the log says it was hot for 40 minutes at 11 °C and what that
 * cost the fruit. An empty log says "nothing recorded", never "everything fine".
 */
export default function RoomExcursionLog({ room }) {
  const { excursions, error } = useRoomExcursions(room.room_id);
  const recent = excursions.slice(0, 3);

  return (
    <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <History className="h-3.5 w-3.5" /> Excursion log
        </span>
        <span>
          {excursions.length === 0
            ? "none recorded"
            : `${excursions.length} recorded`}
        </span>
      </div>

      {error ? (
        <p className="mt-2 text-[11px] text-rose-300">Log unavailable: {error}</p>
      ) : recent.length === 0 ? (
        <p className="mt-2 text-[11px] text-slate-500">
          No excursion recorded since this demo started.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {recent.map((record) => {
            const open = record.status === "OPEN";
            return (
              <li
                key={record.excursion_id}
                className="flex items-start justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <p className={open ? "font-semibold text-rose-300" : "text-slate-200"}>
                    {open
                      ? `Open since ${formatTime(record.started_at)}`
                      : `${formatDuration(record.duration_min)} · ${formatTime(record.started_at)}`}
                  </p>
                  <p className="text-slate-500">
                    peak {record.peak_temp_c} °C
                    {!open && record.penalty_days > 0
                      ? ` · charged ≈${record.penalty_days} days`
                      : ""}
                    {!open && record.penalty_days === 0 ? " · no life charged" : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold tracking-wide ${
                    open
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                      : "border-slate-700 bg-slate-800/60 text-slate-400"
                  }`}
                >
                  {open ? "OPEN" : "CLOSED"}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {recent.some((record) => record.status === "CLOSED") && (
        <p className="mt-2 text-[10px] text-slate-600">
          Life charged is an estimate, applied once when the event closes.
        </p>
      )}
    </div>
  );
}
