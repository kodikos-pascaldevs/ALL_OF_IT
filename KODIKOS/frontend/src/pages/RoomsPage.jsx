import { useState } from "react";
import { Plus } from "lucide-react";
import RoomGridMatrix from "../components/rooms/RoomGridMatrix";
import LotIntakeModal from "../components/rooms/LotIntakeModal";

export default function RoomsPage({
  rooms,
  lots,
  cropProfiles,
  selectedRoomId,
  onSelectRoom,
  readingsRange,
  onRangeChange,
  onOpenLot,
  offline,
  onCreateLot,
  footer,
}) {
  const [intakeOpen, setIntakeOpen] = useState(false);

  return (
    <>
      <RoomGridMatrix
        rooms={rooms}
        lots={lots}
        selectedRoomId={selectedRoomId}
        onSelectRoom={onSelectRoom}
        readingsRange={readingsRange}
        onRangeChange={onRangeChange}
        onOpenLot={onOpenLot}
        footer={footer}
      />

      <button
        type="button"
        onClick={() => setIntakeOpen(true)}
        aria-label="Open lot intake dialog"
        className="btn btn-primary fixed bottom-6 right-6 z-40 h-12 rounded-full px-5 text-sm font-semibold shadow-lg"
      >
        <Plus className="h-5 w-5" />
        Lot intake
      </button>

      <LotIntakeModal
        open={intakeOpen}
        onClose={() => setIntakeOpen(false)}
        cropProfiles={cropProfiles}
        rooms={rooms}
        defaultRoomId={selectedRoomId}
        offline={offline}
        onCreateLot={onCreateLot}
      />
    </>
  );
}
