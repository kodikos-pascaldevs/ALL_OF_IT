import { useMemo } from "react";
import { useRoomReadings } from "../../hooks/useRoomReadings";

const W = 100;
const H = 34;

/**
 * A small SVG line chart of the room's temperature over the last 24 h.
 *
 * No chart library: one polyline is all the demo needs, and a dependency would
 * cost more than it saves. The target temperature is drawn as a dashed reference
 * line so "in range" is visible without reading the axis.
 */
export default function RoomHistoryChart({ room }) {
  const { readings, error } = useRoomReadings(room.room_id);

  const chart = useMemo(() => {
    if (readings.length < 2) return null;

    const temps = readings.map((reading) => reading.temp_c);
    const observedLow = Math.min(...temps, room.target_temp_c);
    const observedHigh = Math.max(...temps, room.target_temp_c);
    const span = Math.max(0.8, observedHigh - observedLow);
    const low = observedLow - span * 0.15;
    const high = observedHigh + span * 0.15;

    const x = (index) => (index / (readings.length - 1)) * W;
    const y = (temp) => H - ((temp - low) / (high - low)) * H;

    return {
      points: readings
        .map((reading, index) => `${x(index).toFixed(2)},${y(reading.temp_c).toFixed(2)}`)
        .join(" "),
      targetY: y(room.target_temp_c).toFixed(2),
      min: Math.min(...temps).toFixed(1),
      max: Math.max(...temps).toFixed(1),
      last: readings[readings.length - 1].temp_c,
      count: readings.length,
    };
  }, [readings, room.target_temp_c]);

  const lastIsHot = chart !== null && chart.last > room.target_temp_c + 1.5;

  // The API returns the newest `limit` points inside the 24 h window, so on a
  // long-running demo the line may cover less than a day. Say what it covers
  // instead of claiming 24 h and showing two hours.
  const spanLabel = useMemo(() => {
    if (readings.length < 2) return "last 24 h";
    const spanMs =
      new Date(readings[readings.length - 1].ts).getTime() - new Date(readings[0].ts).getTime();
    const minutes = Math.round(spanMs / 60000);
    if (minutes >= 60 * 23) return "last 24 h";
    if (minutes >= 60) return `last ${Math.floor(minutes / 60)} h`;
    return `last ${Math.max(1, minutes)} min`;
  }, [readings]);

  return (
    <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Temperature · {spanLabel}</span>
        <span>{chart ? `${chart.count} readings` : "collecting"}</span>
      </div>

      {error ? (
        <p className="mt-2 text-[11px] text-rose-300">History unavailable: {error}</p>
      ) : chart ? (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="mt-2 h-14 w-full"
            role="img"
            aria-label={`Temperature history for ${room.room_id}`}
          >
            <line
              x1="0"
              y1={chart.targetY}
              x2={W}
              y2={chart.targetY}
              stroke="#334155"
              strokeWidth="0.7"
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
            <polyline
              points={chart.points}
              fill="none"
              stroke={lastIsHot ? "#fb7185" : "#22d3ee"}
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>min {chart.min}°C</span>
            <span className={lastIsHot ? "text-rose-300" : "text-slate-300"}>
              now {chart.last}°C
            </span>
            <span>max {chart.max}°C</span>
          </div>
        </>
      ) : (
        <p className="mt-2 text-[11px] text-slate-500">
          No readings yet — the simulator is collecting.
        </p>
      )}
    </div>
  );
}
