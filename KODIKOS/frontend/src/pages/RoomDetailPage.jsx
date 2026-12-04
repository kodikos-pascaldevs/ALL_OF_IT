import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import RoomDetailsContent from "../components/rooms/RoomDetailsContent";

export default function RoomDetailPage({
  rooms,
  room: roomProp,
  lots,
  readingsRange,
  onRangeChange,
  onSelectRoom,
  onBack,
  onOpenLot,
}) {
  const { roomId } = useParams();
  const room = roomProp || rooms?.find((r) => r.id === roomId);

  useEffect(() => {
    if (roomId && onSelectRoom) {
      onSelectRoom(roomId);
    }
  }, [roomId, onSelectRoom]);

  if (!room) {
    return (
      <div className="rounded-xl border border-[#0F2942]/15 bg-white p-6">
        <p>Room not found.</p>
        <button type="button" onClick={onBack} className="btn btn-primary mt-3">
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="btn btn-outline btn-sm h-10 border-[#0F2942]/25 bg-white text-[#0F2942]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Rooms
      </button>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#0F2942]">
            {room.id} — {room.name} ({room.crop_group})
          </h1>
          <p className="mt-1 tabular-nums text-base text-[#0F2942]/75">
            {room.temp_c} °C · {room.rh}% RH
            {room.ethylene_ppm != null ? ` · ${room.ethylene_ppm} ppm C₂H₄` : ""} ·{" "}
            {room.used_m3} / {room.capacity_m3} m³ ({room.occupancy_pct}%)
          </p>
        </div>
        <span className="badge badge-lg bg-[#0F2942] text-white font-semibold">{room.status}</span>
      </div>

      <RoomDetailsContent
        room={room}
        lots={lots}
        readingsRange={readingsRange}
        onRangeChange={onRangeChange}
        onOpenLot={onOpenLot}
        showLots
      />
    </div>
  );
}
