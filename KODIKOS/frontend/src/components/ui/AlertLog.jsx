import { useState } from "react";
import { BellRing, Check, ShieldAlert, ThermometerSnowflake } from "lucide-react";
import { acknowledgeAlert } from "../../api/coldchain";
import { useAlerts } from "../../hooks/useAlerts";
import { formatAge, formatTime } from "../../utils/formatters";

// Until hosted auth lands (TASK-37) the demo supplies the operator name. The
// backend still requires a name, so an acknowledgement is never anonymous.
const DEMO_ACTOR = "Shift Supervisor (demo)";

const KIND = {
  STALE_SENSOR: { label: "SENSOR STALE", icon: ThermometerSnowflake, tone: "amber" },
  EXCURSION: { label: "EXCURSION", icon: ShieldAlert, tone: "rose" },
};

/**
 * The open alert log.
 *
 * A room going hot or a sensor going quiet is a fact; the alert is the request for
 * a person to act on it. Each row carries the recommended action and a single
 * Acknowledge button, and an unacknowledged alert is marked ESCALATED once it has
 * waited too long. The action is advice - nothing here controls equipment.
 */
export default function AlertLog() {
  const { alerts, error, refresh } = useAlerts();
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");

  const handleAck = async (alertId) => {
    setBusyId(alertId);
    setActionError("");
    try {
      await acknowledgeAlert(alertId, DEMO_ACTOR);
      await refresh();
    } catch (err) {
      setActionError(err.message || "Could not acknowledge the alert");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <BellRing className="h-4 w-4 text-amber-400" />
          Alerts
        </h2>
        <span className="text-[11px] text-slate-400">
          {alerts.length === 0 ? "none open" : `${alerts.length} open`}
        </span>
      </div>

      {error ? (
        <p className="mt-2 text-[11px] text-rose-300">Alert log unavailable: {error}</p>
      ) : alerts.length === 0 ? (
        <p className="mt-2 text-[11px] text-slate-500">
          No open alerts. A silent sensor or an excursion will appear here for someone
          to acknowledge.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {alerts.map((alert) => {
            const kind = KIND[alert.kind] || {
              label: alert.kind,
              icon: BellRing,
              tone: "neutral",
            };
            const Icon = kind.icon;
            const toneClass =
              kind.tone === "rose"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                : "border-amber-500/40 bg-amber-500/10 text-amber-300";

            return (
              <li
                key={alert.alert_id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold tracking-wide ${toneClass}`}
                    >
                      <Icon className="h-3 w-3" /> {kind.label}
                    </span>
                    <span className="text-xs font-semibold text-white">{alert.room_id}</span>
                    {alert.escalated && (
                      <span className="rounded-full border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[9px] font-bold tracking-wide text-rose-200">
                        ESCALATED
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-200">{alert.message}</p>
                  <p className="text-[11px] text-slate-500">
                    {formatAge(alert.age_s)} ago · opened {formatTime(alert.opened_at)} ·{" "}
                    <span className="text-slate-400">{alert.recommended_action}</span>
                  </p>
                </div>

                <button
                  onClick={() => handleAck(alert.alert_id)}
                  disabled={busyId === alert.alert_id}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {busyId === alert.alert_id ? "Acknowledging…" : "Acknowledge"}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {actionError && <p className="mt-2 text-[11px] text-rose-300">{actionError}</p>}
    </div>
  );
}
