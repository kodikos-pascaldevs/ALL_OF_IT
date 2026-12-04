import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import RoomDetailsContent from "../components/rooms/RoomDetailsContent";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";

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

      <PageHeader
        title={`${room.id} — ${room.name} (${room.crop_group})`}
        subtitle={`${room.temp_c} °C · ${room.rh}% RH${
          room.ethylene_ppm != null ? ` · ${room.ethylene_ppm} ppm C₂H₄` : ""
        } · ${room.used_m3} / ${room.capacity_m3} m³ (${room.occupancy_pct}%)`}
        actions={
          <StatusBadge tone={room.status === "STALE" ? "navy" : "subtle"} className="px-3.5 py-1">
            {room.status}
          </StatusBadge>
        }
      />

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
