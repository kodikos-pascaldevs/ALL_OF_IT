import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import DashboardLayout from "./components/layout/DashboardLayout";
import { useSmartStock } from "./hooks/useSmartStock";
import LandingPage from "./pages/LandingPage";
import TodayPage from "./pages/TodayPage";
import RoomsPage from "./pages/RoomsPage";
import RoomDetailPage from "./pages/RoomDetailPage";
import QueuePage from "./pages/QueuePage";
import LotDetailPage from "./pages/LotDetailPage";
import CertificatePage from "./pages/CertificatePage";

const DASHBOARD_PREFIXES = [
  "/dashboard",
  "/rooms",
  "/queue",
  "/lots",
  "/orders",
  "/certificate",
];

export default function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isDashboardRoute = DASHBOARD_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const s = useSmartStock({ enabled: isDashboardRoute });

  const atRiskCount = s.queue.filter((l) =>
    ["WARNING", "CRITICAL", "EXPIRED"].includes(l.status_class)
  ).length;
  const pendingCount = s.orders.filter((o) => o.status === "PENDING").length;

  const openRoomDetail = (roomId) => {
    navigate(`/rooms/${roomId}`);
  };

  const openLot = (lotId) => {
    navigate(`/lots/${lotId}`);
  };

  const footer = (
    <footer className="border-t border-[#0F2942]/10 pt-4 text-xs text-[#0F2942]/65">
      Source: {s.health.telemetry_source} · Last checked {s.lastCheckedSec}s ago
    </footer>
  );

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route
        element={
          <DashboardLayout
            atRiskCount={atRiskCount}
            pendingCount={pendingCount}
            footer={footer}
            offline={s.offline}
            telemetrySource={s.health.telemetry_source}
            role={s.role}
            datasetName={s.datasetName}
            seed={s.seed}
            onRefresh={s.refreshHealth}
          />
        }
      >
        <Route
          path="/dashboard"
          element={
            <TodayPage
              rooms={s.rooms}
              cropProfiles={s.cropProfiles}
              selectedRoomId={s.selectedRoomId}
              queue={s.queue}
              alerts={s.alerts}
              transitH={s.transitH}
              onTransitChange={s.setTransitH}
              roomFilter={s.roomFilter}
              onRoomFilterChange={s.setRoomFilter}
              role={s.role}
              offline={s.offline}
              onRefresh={s.refreshHealth}
              onAckAlert={s.acknowledgeAlert}
              onCreateLot={s.createLot}
              onOpenRoomDetail={openRoomDetail}
              onOpenLot={openLot}
            />
          }
        />
        <Route
          path="/rooms"
          element={
            <RoomsPage
              rooms={s.rooms}
              lots={s.lots}
              cropProfiles={s.cropProfiles}
              selectedRoomId={s.selectedRoomId}
              onSelectRoom={s.setSelectedRoomId}
              readingsRange={s.readingsRange}
              onRangeChange={s.setReadingsRange}
              onOpenLot={openLot}
              offline={s.offline}
              onCreateLot={s.createLot}
              footer={footer}
            />
          }
        />
        <Route
          path="/rooms/:roomId"
          element={
            <RoomDetailPage
              rooms={s.rooms}
              lots={s.lots}
              readingsRange={s.readingsRange}
              onRangeChange={s.setReadingsRange}
              onSelectRoom={s.setSelectedRoomId}
              onBack={() => navigate("/rooms")}
              onOpenLot={openLot}
            />
          }
        />
        <Route
          path="/queue"
          element={
            <QueuePage
              queue={s.queue}
              heldLots={s.heldLots}
              transitH={s.transitH}
              onTransitChange={s.setTransitH}
              role={s.role}
              offline={s.offline}
              onProposeOrder={s.proposeOrder}
              onOpenLot={openLot}
              onOrderProposed={() => navigate("/orders")}
            />
          }
        />
        <Route
          path="/lots/:lotId"
          element={
            <LotDetailPage
              lots={s.lots}
              role={s.role}
              offline={s.offline}
              onHold={s.holdLot}
              onRelease={s.releaseLot}
              onWriteOff={s.writeOffLot}
              onBack={() => navigate("/queue")}
            />
          }
        />
        <Route
          path="/orders"
          element={
            <CertificatePage
              orders={s.orders}
              certificates={s.certificates}
              role={s.role}
              offline={s.offline}
              onApproveOrder={s.approveOrder}
              onRejectOrder={s.rejectOrder}
              onConfirmReceipt={s.confirmReceipt}
            />
          }
        />
        <Route path="/certificate" element={<Navigate to="/orders" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
