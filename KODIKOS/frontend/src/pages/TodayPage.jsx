import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Plus, RefreshCw } from "lucide-react";
import LotIntakeModal from "../components/rooms/LotIntakeModal";
import KpiCard from "../components/ui/KpiCard";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";

function statusTone(statusClass) {
  if (statusClass === "CRITICAL" || statusClass === "EXPIRED") return "primary";
  if (statusClass === "WARNING") return "navy";
  return "subtle";
}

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
    <div className="rounded-2xl border border-[#0F2942]/15 bg-white p-6">
      <div className="space-y-2.5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2942]">
            Shelf-Life Countdown &amp; Q10 Loss Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-[#0F2942]/70">
            Remaining safe life vs {transitH} h ({transitDays.toFixed(1)} d) transit cutoff and consumed losses.
          </p>
        </div>

        {/* 4-item Legend matching Figma 02 · Dashboard */}
        <div className="flex flex-wrap items-center gap-3.5 text-xs font-medium text-[#0F2942]/80">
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
        <div className="mt-7">
          <div className="relative">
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

            <div className="relative space-y-2 pt-1.5">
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
                    <div className="flex w-full shrink-0 items-center gap-2 sm:w-44 sm:pr-3">
                      <span className="font-display tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F3F6FA] text-xs font-bold text-[#0F2942]">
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
  cropProfiles = [],
  selectedRoomId,
  queue,
  alerts,
  transitH,
  role,
  offline,
  onRefresh,
  onAckAlert,
  onCreateLot,
  onOpenRoomDetail,
  onOpenLot,
}) {
  const [expandedWhy, setExpandedWhy] = useState(null);
  const [intakeOpen, setIntakeOpen] = useState(false);

  const liveCount = rooms.filter((r) => r.status === "LIVE").length;
  const staleRooms = rooms.filter((r) => r.status === "STALE");
  const atRisk = queue.filter((l) => ["WARNING", "CRITICAL", "EXPIRED"].includes(l.status_class));
  const valueAtRiskDzd = atRisk.reduce((sum, l) => sum + l.value_dzd, 0);
  const headLot = queue[0];
  const openAlerts = alerts.filter((a) => !a.acknowledged_at);

  const staleSummary =
    staleRooms.length === 0
      ? "All rooms live"
      : `${staleRooms.length} stale — ${staleRooms.map((r) => r.name).join(", ")}`;

  return (
    <div className="space-y-5">
      <PageHeader
        size="md"
        title="Operations Dashboard"
        subtitle="Today's cold-chain health, Q10 remaining life, and immediate dispatch priorities."
        actions={
          <>
            <StatusBadge tone="subtle" className="tabular-nums">
              Transit cutoff: {transitH} h
            </StatusBadge>
            <button
              type="button"
              onClick={onRefresh}
              className="btn btn-outline btn-sm h-9 border-[#0F2942]/25 bg-white text-[#0F2942]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setIntakeOpen(true)}
              className="btn btn-primary btn-sm h-9 px-3.5 font-semibold"
            >
              <Plus className="h-4 w-4" />
              Lot intake
            </button>
          </>
        }
      />

      {/* Top: 4 KpiCard Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Rooms" value={`${liveCount} live`} subtext={staleSummary} />
        <KpiCard
          title="Lots at risk"
          value={atRisk.length}
          subtext={`of ${queue.length} active lots`}
          valueClassName="text-[#0284C7]"
        />
        <KpiCard
          title="Value at risk"
          value={`${(valueAtRiskDzd / 1000000).toFixed(2)}M`}
          subtext="DZD — at risk, not saved"
        />
        <KpiCard
          title="Next dispatch"
          value={headLot ? headLot.id : "None"}
          subtext={headLot ? `${headLot.remaining_days} d · ${headLot.status_class}` : "—"}
          valueClassName="text-[#0284C7]"
        />
      </div>

      {/* Main Content + Right Rail */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <ShelfLifeBreakdownChart queue={queue} transitH={transitH} onOpenLot={onOpenLot} />

        <div className="space-y-4">
          <section className="space-y-2.5">
            <h2 className="font-display text-base font-bold text-[#0F2942]">Needs attention</h2>
            {openAlerts.length === 0 ? (
              <div className="rounded-xl border border-[#0F2942]/15 bg-white px-4 py-3 text-xs text-[#0F2942]/75">
                Nothing needs attention.
              </div>
            ) : (
              <div className="space-y-2.5">
                {openAlerts.map((a) => (
                  <div
                    key={a.id}
                    className="space-y-2.5 rounded-xl border border-[#0F2942]/20 bg-white p-4"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#0F2942]">
                        {a.room_id} · {a.kind}
                      </div>
                      <div className="mt-0.5 text-xs text-[#0F2942]/75">{a.recommended_action}</div>
                    </div>
                    <div className="flex gap-2">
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

          <section className="space-y-2.5">
            <h2 className="font-display text-base font-bold text-[#0F2942]">Next to ship</h2>
            <div className="space-y-2.5">
              {queue.slice(0, 3).map((lot) => {
                const isOpen = expandedWhy === lot.id;
                return (
                  <div key={lot.id} className="rounded-xl border border-[#0F2942]/15 bg-white p-3.5">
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
                        <StatusBadge tone={statusTone(lot.status_class)}>
                          {lot.status_class}
                        </StatusBadge>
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

      <LotIntakeModal
        open={intakeOpen}
        onClose={() => setIntakeOpen(false)}
        cropProfiles={cropProfiles}
        rooms={rooms}
        defaultRoomId={selectedRoomId}
        offline={offline}
        onCreateLot={onCreateLot}
      />
    </div>
  );
}
