import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { RefreshCw, WifiOff, X } from "lucide-react";
import Sidebar from "./Sidebar";

/**
 * Shared application shell with persistent sidebar, main content outlet,
 * telemetry footer, and offline status banner for dashboard routes.
 */
export default function DashboardLayout({
  atRiskCount,
  pendingCount,
  footer,
  offline,
  telemetrySource,
  role,
  datasetName,
  seed,
  onRefresh,
}) {
  const { pathname } = useLocation();
  const isRoomsRoute = pathname === "/rooms";
  const [offlineToastDismissed, setOfflineToastDismissed] = useState(false);

  useEffect(() => {
    if (!offline) {
      setOfflineToastDismissed(false);
    }
  }, [offline]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F6FA] text-[#0F2942] md:h-screen md:flex-row md:overflow-hidden">
      <Sidebar
        atRiskCount={atRiskCount}
        pendingCount={pendingCount}
        telemetrySource={telemetrySource}
        offline={offline}
        role={role}
        seed={seed}
      />

      <main
        className={
          isRoomsRoute
            ? "flex min-h-0 flex-1 flex-col md:overflow-y-auto"
            : "min-h-0 flex-1 px-4 py-6 sm:px-8 md:overflow-y-auto"
        }
      >
        <div
          className={
            isRoomsRoute ? "flex min-h-full flex-1 flex-col" : "mx-auto max-w-6xl space-y-5"
          }
        >
          <Outlet />

          {!isRoomsRoute && footer}
        </div>
      </main>

      {offline && !offlineToastDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-md rounded-xl border border-[#0F2942]/20 bg-white p-4 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
            <div className="flex-1 space-y-2.5">
              <p className="text-sm font-medium text-[#0F2942]">
                <strong>Offline dataset — not live data</strong> ({datasetName}, seed {seed}).
                Writes disabled.
              </p>
              <button
                type="button"
                onClick={onRefresh}
                className="btn btn-xs btn-primary h-8"
              >
                <RefreshCw className="h-3 w-3" />
                Retry connection
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOfflineToastDismissed(true)}
              aria-label="Dismiss offline notice"
              className="btn btn-ghost btn-xs h-7 w-7 p-0 text-[#0F2942]/60 hover:text-[#0F2942]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
