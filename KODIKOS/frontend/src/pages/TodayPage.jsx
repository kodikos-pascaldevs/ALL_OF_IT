import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

function ShelfLifeBreakdownChart({ queue, transitH, onOpenLot }) {
  const [hoveredId, setHoveredId] = useState(null);

  const transitDays = Number((transitH / 24).toFixed(2));

  const { rows, maxScaleDays, ticks } = useMemo(() => {
    const computed = queue.map((lot) => {
      const c = lot.components || {};
      const rem = Math.max(0, Number(lot.remaining_days ?? c.remaining_days ?? 0));
      const temp = Math.max(0, Number(c.temperature_loss ?? 0));
      const storage = Math.max(0, Number(c.storage_loss ?? 0));
      const intakeDelay = Math.max(
        0,
        Number(((c.quality_loss ?? 0) + (c.delay_loss ?? 0)).toFixed(1))
      );
      const total = Number((rem + temp + storage + intakeDelay).toFixed(1));
      return { lot, rem, temp, storage, intakeDelay, total };
    });

    const maxTotal = computed.reduce(
      (max, r) => Math.max(max, r.total, r.lot.components?.base_life ?? 0),
      Math.max(10, transitDays + 2)
    );
    const scale = Math.ceil(maxTotal / 5) * 5;
    const step = scale <= 15 ? 3 : 5;
    const axisTicks = [];
    for (let d = 0; d <= scale; d += step) axisTicks.push(d);
    if (axisTicks[axisTicks.length - 1] !== scale) axisTicks.push(scale);

    return { rows: computed, maxScaleDays: scale, ticks: axisTicks };
  }, [queue, transitDays]);

  const pct = (val) => `${Math.min(100, Math.max(0, (val / maxScaleDays) * 100)).toFixed(2)}%`;
  const hoveredRow = rows.find((r) => r.lot.id === hoveredId) || null;
  const transitLeftPct = Math.min(100, (transitDays / maxScaleDays) * 100);

  return (
    <div className="rounded-xl border border-[#0F2942]/15 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2942]">
            Shelf-Life Countdown &amp; Q10 Loss Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-[#0F2942]/70">
            Remaining safe life compared against the {transitH} h ({transitDays.toFixed(1)} d) transit cutoff and consumed losses.
          </p>
        </div>

        {/* 3-color Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#0F2942]/80">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0284C7]" />
            Remaining
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0F2942]" />
            Temp excursion
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0F2942]/45" />
            Storage
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0F2942]/15" />
            Quality &amp; delay
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mt-4 rounded-lg bg-[#F3F6FA] p-6 text-sm text-[#0F2942]/75">
          No lots currently in storage.
        </div>
      ) : (
        <div className="mt-8">
          {/* Bar area with vertical transit cutoff marker */}
          <div className="relative">
            {/* Axis Grid & Transit Line aligned to the bar track (sm:pl-44 sm:pr-12) */}
            <div className="pointer-events-none absolute inset-y-0 left-0 right-0 hidden sm:block sm:pl-44 sm:pr-12">
              <div className="relative h-full w-full">
                {ticks.map((t) => (
                  <div
                    key={t}
                    style={{ left: `${(t / maxScaleDays) * 100}%` }}
                    className="absolute inset-y-0 border-l border-[#0F2942]/8"
                  />
                ))}
                <div
                  style={{ left: `${transitLeftPct}%` }}
                  className="absolute inset-y-0 z-10 border-l-2 border-dashed border-[#0284C7]"
                >
                  <span className="absolute -top-6 -translate-x-1/2 whitespace-nowrap rounded bg-[#0284C7] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                    Transit {transitH}h
                  </span>
                </div>
              </div>
            </div>

            <div className="relative space-y-1.5 pt-1.5">
              {rows.map(({ lot, rem, temp, storage, intakeDelay }) => {
                const isHovered = hoveredId === lot.id;
                return (
                  <button
                    key={lot.id}
                    type="button"
                    onClick={() => onOpenLot(lot.id)}
                    onMouseEnter={() => setHoveredId(lot.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`flex w-full flex-col gap-1.5 rounded-lg px-2 py-1 text-left transition sm:flex-row sm:items-center sm:gap-0 ${
                      isHovered ? "bg-[#F3F6FA]" : "hover:bg-[#F3F6FA]/70"
                    }`}
                  >
                    {/* Lot label */}
                    <div className="flex w-full shrink-0 items-center gap-2 sm:w-44 sm:pr-3">
                      <span className="font-display tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#F3F6FA] text-xs font-bold text-[#0F2942]">
                        {lot.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[#0F2942]">
                          {lot.id} · {lot.room_id}
                        </div>
                        <div className="truncate text-[11px] text-[#0F2942]/65">
                          {lot.crop_key}
                        </div>
                      </div>
                    </div>

                    {/* Stacked horizontal bar track */}
                    <div className="flex h-5 w-full flex-1 overflow-hidden rounded-md bg-[#F3F6FA]">
                      {rem > 0 && (
                        <div
                          style={{ width: pct(rem) }}
                          className="h-full bg-[#0284C7] transition-all"
                          title={`Remaining: ${rem} d`}
                        />
                      )}
                      {temp > 0 && (
                        <div
                          style={{ width: pct(temp) }}
                          className="h-full bg-[#0F2942] transition-all"
                          title={`Temp excursion loss: ${temp} d`}
                        />
                      )}
                      {storage > 0 && (
                        <div
                          style={{ width: pct(storage) }}
                          className="h-full bg-[#0F2942]/45 transition-all"
                          title={`Storage elapsed: ${storage} d`}
                        />
                      )}
                      {intakeDelay > 0 && (
                        <div
                          style={{ width: pct(intakeDelay) }}
                          className="h-full bg-[#0F2942]/15 transition-all"
                          title={`Quality + delay loss: ${intakeDelay} d`}
                        />
                      )}
                    </div>

                    {/* Remaining value & badge */}
                    <div className="flex w-full shrink-0 items-center justify-between gap-1.5 sm:w-12 sm:justify-end sm:pl-2">
                      <span
                        className={`font-display tabular-nums text-xs font-bold ${
                          lot.status_class === "EXPIRED" || lot.status_class === "CRITICAL"
                            ? "text-[#0284C7]"
                            : "text-[#0F2942]"
                        }`}
                      >
                        {rem} d
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* X-axis ticks */}
          <div className="mt-2 hidden sm:block sm:pl-44 sm:pr-12">
            <div className="relative h-5 border-t border-[#0F2942]/10">
              {ticks.map((t, idx) => (
                <span
                  key={t}
                  style={{ left: `${(t / maxScaleDays) * 100}%` }}
                  className={`absolute top-1 whitespace-nowrap tabular-nums text-[11px] font-medium text-[#0F2942]/60 ${
                    idx === 0
                      ? "translate-x-0"
                      : idx === ticks.length - 1
                      ? "-translate-x-full"
                      : "-translate-x-1/2"
                  }`}
                >
                  {t} d
                </span>
              ))}
            </div>
          </div>

          {/* Hover breakdown footer */}
          <div className="mt-3 rounded-lg bg-[#F3F6FA] px-3.5 py-2.5 text-xs tabular-nums text-[#0F2942]">
            {hoveredRow ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {hoveredRow.lot.id} ({hoveredRow.lot.status_class}):{" "}
                  <span className="font-normal text-[#0F2942]/80">{hoveredRow.lot.why}</span> ={" "}
                  <strong className="text-[#0284C7]">{hoveredRow.rem} d</strong>
                </span>
                <span className="font-semibold text-[#0F2942]/80">
                  {hoveredRow.lot.value_dzd.toLocaleString()} DZD · Click to open lot
                </span>
              </div>
            ) : (
              <span className="text-[#0F2942]/70">
                Hover a lot bar to inspect its Q10 arithmetic; click any row to open lot details.
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TodayPage({
  rooms,
  queue,
  alerts,
  transitH,
  role,
  offline,
  onAckAlert,
  onOpenRoomDetail,
  onOpenLot,
}) {
  const [expandedWhy, setExpandedWhy] = useState(null);

  const liveCount = rooms.filter((r) => r.status === "LIVE").length;
  const staleCount = rooms.filter((r) => r.status === "STALE").length;
  const atRisk = queue.filter((l) => ["WARNING", "CRITICAL", "EXPIRED"].includes(l.status_class));
  const valueAtRiskDzd = atRisk.reduce((sum, l) => sum + l.value_dzd, 0);
  const headLot = queue[0];
  const openAlerts = alerts.filter((a) => !a.acknowledged_at);

  return (
    <div className="space-y-5">
      {/* Top: 4 KPI Strip */}
      <div className="stats stats-vertical w-full border border-[#0F2942]/15 bg-white lg:stats-horizontal">
        <div className="stat px-6 py-4">
          <div className="stat-title text-sm text-[#0F2942]/70">Rooms</div>
          <div className="stat-value font-display tabular-nums text-2xl font-bold text-[#0F2942]">
            {liveCount} live
          </div>
          <div className="stat-desc text-sm text-[#0F2942]/75">{staleCount} stale</div>
        </div>
        <div className="stat px-6 py-4">
          <div className="stat-title text-sm text-[#0F2942]/70">Lots at risk</div>
          <div className="stat-value font-display tabular-nums text-2xl font-bold text-[#0284C7]">
            {atRisk.length}
          </div>
          <div className="stat-desc text-sm text-[#0F2942]/75">of {queue.length} lots</div>
        </div>
        <div className="stat px-6 py-4">
          <div className="stat-title text-sm text-[#0F2942]/70">Value at risk</div>
          <div className="stat-value font-display tabular-nums text-2xl font-bold text-[#0F2942]">
            {(valueAtRiskDzd / 1000000).toFixed(2)}M
          </div>
          <div className="stat-desc text-sm text-[#0F2942]/75">DZD — at risk, not saved</div>
        </div>
        <div className="stat px-6 py-4">
          <div className="stat-title text-sm text-[#0F2942]/70">Next dispatch</div>
          <div className="stat-value font-display tabular-nums text-2xl font-bold text-[#0284C7]">
            {headLot ? headLot.id : "None"}
          </div>
          <div className="stat-desc text-sm text-[#0F2942]/75">
            {headLot ? `${headLot.remaining_days} d · ${headLot.status_class}` : "—"}
          </div>
        </div>
      </div>

      {/* Main Content (Left: Shelf-Life Chart) + Compact Right Side (Needs Attention & Next to Ship) */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <ShelfLifeBreakdownChart queue={queue} transitH={transitH} onOpenLot={onOpenLot} />

        {/* Right Side: Compact Needs Attention & Next to Ship */}
        <div className="space-y-4">
          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-[#0F2942]">Needs attention</h2>
            {openAlerts.length === 0 ? (
              <div className="rounded-xl border border-[#0F2942]/15 bg-white px-4 py-3 text-xs text-[#0F2942]/75">
                Nothing needs attention.
              </div>
            ) : (
              <div className="space-y-2">
                {openAlerts.map((a) => (
                  <div
                    key={a.id}
                    className="space-y-2 rounded-xl border border-[#0F2942]/20 bg-white p-3.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#0F2942]">
                        {a.room_id} · {a.kind}
                      </div>
                      <div className="mt-0.5 text-xs text-[#0F2942]/75">{a.recommended_action}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={offline || role !== "manager"}
                        onClick={() => onAckAlert(a.id)}
                        className="btn btn-outline btn-xs h-7 border-[#0F2942]/30 text-[#0F2942]"
                      >
                        Acknowledge
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRoomDetail(a.room_id)}
                        className="btn btn-primary btn-xs h-7"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-[#0F2942]">Next to ship</h2>
            <div className="space-y-2">
              {queue.slice(0, 3).map((lot) => {
                const isOpen = expandedWhy === lot.id;
                return (
                  <div key={lot.id} className="rounded-xl border border-[#0F2942]/15 bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="font-display tabular-nums flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F3F6FA] text-sm font-bold text-[#0F2942]">
                          {lot.rank}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onOpenLot(lot.id)}
                            className="block truncate text-left text-xs font-bold text-[#0F2942] hover:text-[#0284C7] hover:underline"
                          >
                            {lot.id} · {lot.crop_key}
                          </button>
                          <div className="tabular-nums text-[11px] text-[#0F2942]/70">
                            {lot.value_dzd.toLocaleString()} DZD ·{" "}
                            {lot.unconfirmed && (
                              <span className="font-semibold text-[#0284C7]">unconfirmed · </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedWhy(isOpen ? null : lot.id)}
                              className="inline-flex items-center gap-0.5 font-semibold text-[#0284C7]"
                            >
                              Why
                              {isOpen ? (
                                <ChevronDown className="h-3 w-3" />
                              ) : (
                                <ChevronRight className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`badge badge-xs font-semibold ${
                            lot.status_class === "CRITICAL" || lot.status_class === "EXPIRED"
                              ? "bg-[#0284C7] text-white"
                              : lot.status_class === "WARNING"
                              ? "bg-[#0F2942] text-white"
                              : "border border-[#0F2942]/20 bg-[#F3F6FA] text-[#0F2942]"
                          }`}
                        >
                          {lot.status_class}
                        </span>
                        <span className="font-display tabular-nums text-xs font-bold text-[#0F2942]">
                          {lot.remaining_days} d
                        </span>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="mt-2 rounded-md bg-[#F3F6FA] p-2 text-[11px] tabular-nums text-[#0F2942]">
                        {lot.why} = <strong className="text-[#0284C7]">{lot.remaining_days} d</strong>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
