import { useState } from "react";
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
        onOpenIntake={() => setIntakeOpen(true)}
        footer={footer}
      />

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
