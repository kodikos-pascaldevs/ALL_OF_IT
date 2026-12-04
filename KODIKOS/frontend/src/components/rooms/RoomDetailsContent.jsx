import { useEffect, useRef, useState } from "react";

function TemperatureLineChart({ readings }) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(560);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!readings || readings.length === 0) {
    return (
      <div className="rounded-xl bg-[#F3F6FA] p-4 text-sm text-[#0F2942]/75">
        No temperature readings available.
      </div>
    );
  }

  const height = 160;
  const padX = 14;
  const padTop = 28;
  const padBottom = 26;
  const plotW = Math.max(40, width - padX * 2);
  const plotH = height - padTop - padBottom;

  const temps = readings.map((r) => r.temp_c);
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const spanPad = Math.max(0.5, (maxT - minT) * 0.25);
  const yMin = minT - spanPad;
  const yMax = maxT + spanPad;

  const points = readings.map((pt, i) => {
    const x =
      readings.length === 1 ? width / 2 : padX + (i / (readings.length - 1)) * plotW;
    const y = padTop + (1 - (pt.temp_c - yMin) / (yMax - yMin)) * plotH;
    return { ...pt, x, y };
  });

  const linePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const baselineY = padTop + plotH;
  const areaPoints = `${points[0].x},${baselineY} ${linePoints} ${points[points.length - 1].x},${baselineY}`;

  // Show at most ~6 evenly spaced point markers/labels so dense simulator history stays readable
  const maxLabels = 6;
  const step = points.length <= maxLabels ? 1 : Math.ceil((points.length - 1) / (maxLabels - 1));
  const labeledIndices = new Set();
  for (let i = 0; i < points.length; i += step) labeledIndices.add(i);
  labeledIndices.add(points.length - 1);

  return (
    <div className="w-full rounded-xl bg-[#F3F6FA] p-3">
      <div ref={containerRef} className="w-full">
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block w-full overflow-visible"
          role="img"
          aria-label="Temperature history line chart"
        >
          {[0, 0.5, 1].map((t) => {
            const gy = padTop + t * plotH;
            return (
              <line
                key={t}
                x1={0}
                y1={gy}
                x2={width}
                y2={gy}
                stroke="#0F2942"
                strokeOpacity="0.1"
                strokeDasharray="3 3"
              />
            );
          })}

          {points.length > 1 && (
            <polygon points={areaPoints} fill="#0284C7" fillOpacity="0.12" />
          )}

          <polyline
            fill="none"
            stroke="#0284C7"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={linePoints}
          />

          {points.map((p, i) => {
            if (!labeledIndices.has(i)) return null;
            const isFirst = points.length > 1 && i === 0;
            const isLast = points.length > 1 && i === points.length - 1;
            const anchor = isFirst ? "start" : isLast ? "end" : "middle";
            const labelX = isFirst ? p.x - 4 : isLast ? p.x + 4 : p.x;
            return (
              <g key={i}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="4"
                  fill="#FFFFFF"
                  stroke="#0284C7"
                  strokeWidth="2.5"
                />
                <text
                  x={labelX}
                  y={p.y - 10}
                  textAnchor={anchor}
                  fill="#0F2942"
                  fontSize="11"
                  fontWeight="700"
                  className="tabular-nums"
                >
                  {p.temp_c}°
                </text>
                <text
                  x={labelX}
                  y={height - 6}
                  textAnchor={anchor}
                  fill="#0F2942"
                  fillOpacity="0.7"
                  fontSize="10"
                  className="tabular-nums"
                >
                  {p.ts}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Shared room telemetry history and excursion records panel.
 */
export default function RoomDetailsContent({
  room,
  lots = [],
  readingsRange,
  onRangeChange,
  onOpenLot,
  showLots = false,
}) {
  const [localRange, setLocalRange] = useState("24h");
  const range = readingsRange ?? localRange;
  const setRange = onRangeChange ?? setLocalRange;

  if (!room) return null;

  const roomLots = showLots
    ? lots.filter(
        (l) => l.room_id === room.id && (l.state === "IN_STORAGE" || l.state === "HELD")
      )
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-5">
        {/* Temperature/Humidity History */}
        <div className="space-y-4 rounded-2xl border border-[#0F2942]/15 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[#0F2942]">Temperature History</h3>
            <div className="join">
              {["24h", "7d"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`btn btn-xs join-item h-8 px-3 ${
                    range === r ? "btn-primary" : "bg-[#F3F6FA] text-[#0F2942]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <TemperatureLineChart readings={room.readings_24h} />
        </div>

        {/* Excursion Records */}
        <div className="space-y-4 rounded-2xl border border-[#0F2942]/15 bg-white p-5">
          <h3 className="font-display text-lg font-bold text-[#0F2942]">Excursion Records</h3>
          {room.excursions.length === 0 ? (
            <div className="rounded-xl bg-[#F3F6FA] p-4 text-sm text-[#0F2942]/75">
              No excursions recorded.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm text-sm">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Peak</th>
                    <th>Duration</th>
                    <th>Penalty</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {room.excursions.map((ex) => (
                    <tr key={ex.id}>
                      <td className="font-bold">{ex.id}</td>
                      <td className="font-bold text-[#0284C7]">{ex.peak_temp_c} °C</td>
                      <td>{ex.duration_min === 0 ? "<1 min" : `${ex.duration_min} min`}</td>
                      <td>{ex.penalty_days != null ? `-${ex.penalty_days} d` : "—"}</td>
                      <td>
                        <span className="badge badge-sm bg-[#0F2942] text-white">{ex.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Lots in this room (only shown on RoomDetailPage) */}
      {showLots && (
        <div className="space-y-3 rounded-2xl border border-[#0F2942]/15 bg-white p-5">
          <h3 className="font-display text-lg font-bold text-[#0F2942]">Lots in {room.name}</h3>
          {roomLots.length === 0 ? (
            <p className="text-sm text-[#0F2942]/75">No active lots in this room.</p>
          ) : (
            <div className="divide-y divide-[#0F2942]/10">
              {roomLots.map((l) => (
                <div key={l.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenLot && onOpenLot(l.id)}
                      className="font-bold text-[#0F2942] hover:text-[#0284C7] hover:underline"
                    >
                      {l.id} · {l.crop_key}
                    </button>
                    <div className="tabular-nums text-sm text-[#0F2942]/75">
                      {l.quantity_kg.toLocaleString()} kg · {l.volume_m3} m³ · {l.state}
                    </div>
                  </div>
                  <span className="tabular-nums font-bold text-[#0284C7]">{l.remaining_days} d</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
