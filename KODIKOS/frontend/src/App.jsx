import { useState } from "react";
import Navbar from "./components/layout/Navbar";
import Spinner from "./components/ui/Spinner";
import { useColdChain } from "./hooks/useColdChain";
import RoomsPage from "./pages/RoomsPage";
import DispatchPage from "./pages/DispatchPage";
import IntakePage from "./pages/IntakePage";
import BenchmarkPage from "./pages/BenchmarkPage";

export default function App() {
  const [activeTab, setActiveTab] = useState("rooms");
  const {
    health,
    rooms,
    queue,
    orders,
    benchmark,
    loading,
    error,
    handleExcursion,
    handleReset,
    handleFeed,
    handleCreateLot,
    handleProposeOrder,
    handleApproveOrder,
    handleRejectOrder,
  } = useColdChain();

  const criticalCount = queue.filter((l) => l.urgency === "CRITICAL").length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        health={health}
        criticalCount={criticalCount}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            Backend connection issue: {error}. Make sure FastAPI is running on{" "}
            <code className="font-mono">http://localhost:8000</code>.
          </div>
        )}

        {loading ? (
          <Spinner label="Connecting to SmartStock Agro backend..." />
        ) : (
          <>
            {activeTab === "rooms" && (
              <RoomsPage
                rooms={rooms}
                health={health}
                onExcursion={handleExcursion}
                onReset={handleReset}
                onFeed={handleFeed}
                onGoToDispatch={() => setActiveTab("dispatch")}
              />
            )}
            {activeTab === "dispatch" && (
              <DispatchPage
                queue={queue}
                orders={orders}
                onProposeOrder={handleProposeOrder}
                onApproveOrder={handleApproveOrder}
                onRejectOrder={handleRejectOrder}
              />
            )}
            {activeTab === "intake" && (
              <IntakePage
                rooms={rooms}
                onCreateLot={handleCreateLot}
                onCreated={() => setActiveTab("dispatch")}
              />
            )}
            {activeTab === "benchmark" && <BenchmarkPage benchmark={benchmark} />}
          </>
        )}
      </main>
    </div>
  );
}
