import { useState } from "react";
import { Plus } from "lucide-react";
import RoomDetailsContent from "./RoomDetailsContent";
import StatusBadge from "../ui/StatusBadge";

const STATUS_FILL = {
  CRITICAL: "border border-[#0284C7] bg-[#0284C7]",
  EXPIRED: "border border-[#0F2942] bg-[#0F2942]",
  WARNING: "border border-[#0284C7]/70 bg-[#0284C7]/60",
  OK: "border border-[#0284C7]/35 bg-[#0284C7]/25",
  HELD: "border border-[#0F2942]/50 bg-white",
  EMPTY: "border border-[#0F2942]/15 bg-[#F3F6FA]",
};

const LEGEND_ITEMS = [
  { key: "EMPTY", label: "Empty" },
  { key: "OK", label: "OK" },
  { key: "WARNING", label: "Warning" },
  { key: "CRITICAL", label: "Critical" },
  { key: "EXPIRED", label: "Expired" },
  { key: "HELD", label: "Held" },
];

export default function RoomGridMatrix({
  rooms,
  lots,
  selectedRoomId,
  onSelectRoom,
  readingsRange,
  onRangeChange,
  onOpenLot,
  onOpenIntake,
  footer,
}) {
  const [hoveredSlot, setHoveredSlot] = useState(null);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];
  const roomLots = lots.filter(
    (l) => l.room_id === selectedRoom?.id && (l.state === "IN_STORAGE" || l.state === "HELD")
  );

  const slots = Array.from({ length: 24 }, (_, idx) => {
    const lot = roomLots.find((l) => l.slot_indices?.includes(idx));
    const slotStatus = !lot
      ? "EMPTY"
      : lot.state === "HELD"
      ? "HELD"
      : lot.status_class;
    return {
      idx,
      code: `S-${String(idx + 1).padStart(2, "0")}`,
      status: slotStatus,
      lot,
    };
  });

  return (
    <section className="flex min-h-full flex-1 flex-col lg:flex-row lg:items-stretch">
      {/* Left: Full-height Muted Surface Room List */}
      <div className="w-full shrink-0 space-y-3 border-b border-[#0F2942]/12 bg-[#E9EFF6] p-3.5 lg:w-96 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-base font-bold text-[#0F2942]">Cold Chambers</h2>
          <StatusBadge tone="subtle" className="tabular-nums">
            {rooms.length} rooms
          </StatusBadge>
        </div>

        <div className="space-y-2.5">
          {rooms.map((room) => {
            const isSelected = room.id === selectedRoom?.id;
            const isStale = room.status === "STALE";
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                className={`block w-full rounded-xl p-4 text-left transition ${
                  isSelected
                    ? "border border-[#0284C7]/60 bg-white shadow-sm ring-1 ring-[#0284C7]/20"
                    : "border border-[#0F2942]/8 bg-[#F4F7FB]/70 hover:border-[#0F2942]/15 hover:bg-white/80"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0F2942]">{room.name}</h3>
                      <p className="text-sm text-[#0F2942]/70">{room.crop_group}</p>
                    </div>
                    <StatusBadge tone={isStale ? "navy" : "subtle"}>
                      {isStale ? "Stale — inspect" : room.status}
                    </StatusBadge>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <span className="font-display tabular-nums text-2xl font-bold text-[#0F2942]">
                      {room.temp_c.toFixed(1)} °C
                    </span>
                    <span className="tabular-nums text-sm font-medium text-[#0F2942]/75">
                      {room.rh}% RH
                    </span>
                  </div>

                  <div className="space-y-1">
                    <progress
                      className="progress progress-primary h-2 w-full bg-[#DCE5F0]"
                      value={room.occupancy_pct}
                      max="100"
                    />
                    <div className="tabular-nums flex justify-between text-xs font-medium text-[#0F2942]/75">
                      <span>
                        {room.used_m3} / {room.capacity_m3} m³ ({room.occupancy_pct}%)
                      </span>
                      <span>{room.available_m3} m³ free</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Selected Room Slots Heatmap + Inline Room Details */}
      {selectedRoom && (
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-5 p-5 sm:p-6">
          <div className="space-y-5">
            <div className="rounded-2xl border border-[#0F2942]/15 bg-white p-5">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#0F2942]">
                  Slots — {selectedRoom.name} (24 positions)
                </h3>
                <span className="text-xs text-[#0F2942]/65">
                  Hover any square for slot details
                </span>
              </div>

              <div className="grid w-full grid-cols-8 gap-1.5 sm:grid-cols-12 lg:grid-cols-[repeat(24,minmax(0,1fr))] lg:gap-1">
                {slots.map((slot) => (
                  <div
                    key={slot.idx}
                    className="relative"
                    onMouseEnter={() => setHoveredSlot(slot)}
                    onMouseLeave={() => setHoveredSlot(null)}
                  >
                    <button
                      type="button"
                      aria-label={`Slot ${slot.code} ${slot.status}`}
                      onClick={() => slot.lot && onOpenLot && onOpenLot(slot.lot.id)}
                      className={`block aspect-square w-full rounded-[3px] transition hover:ring-1 hover:ring-[#0F2942]/50 ${STATUS_FILL[slot.status]}`}
                    />

                    {hoveredSlot?.idx === slot.idx && (
                      <div
                        className={`pointer-events-none absolute top-full z-40 mt-2 w-48 rounded-lg border border-[#0F2942]/20 bg-[#0F2942] p-2.5 text-xs text-white shadow-lg ${
                          slot.idx <= 2
                            ? "left-0"
                            : slot.idx >= 21
                            ? "right-0"
                            : "left-1/2 -translate-x-1/2"
                        }`}
                      >
                        <div className="font-bold">
                          {slot.code} · {slot.status}
                        </div>
                        {slot.lot ? (
                          <div className="mt-1 space-y-0.5 text-white/85">
                            <div>
                              {slot.lot.id} · {slot.lot.crop_key}
                            </div>
                            <div className="tabular-nums">
                              {slot.lot.quantity_kg.toLocaleString()} kg · {slot.lot.remaining_days} d left
                            </div>
                          </div>
                        ) : (
                          <div className="mt-0.5 text-white/75">Empty slot</div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#0F2942]/10 pt-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#0F2942]/70">
                  {LEGEND_ITEMS.map((item) => (
                    <span key={item.key} className="inline-flex items-center gap-1.5">
                      <span
                        className={`inline-block h-3 w-3 rounded-[2px] ${STATUS_FILL[item.key]}`}
                      />
                      <span>{item.label}</span>
                    </span>
                  ))}
                </div>

                {onOpenIntake && (
                  <button
                    type="button"
                    onClick={onOpenIntake}
                    aria-label="Open lot intake dialog"
                    className="btn btn-primary btn-sm h-9 px-3.5 text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" />
                    Lot intake
                  </button>
                )}
              </div>
            </div>

            <RoomDetailsContent
              room={selectedRoom}
              lots={lots}
              readingsRange={readingsRange}
              onRangeChange={onRangeChange}
              onOpenLot={onOpenLot}
            />
          </div>

          {footer}
        </div>
      )}
    </section>
  );
}
