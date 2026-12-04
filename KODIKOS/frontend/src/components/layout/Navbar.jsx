import { Snowflake, Wifi, WifiOff } from "lucide-react";
import Badge from "../ui/Badge";

const TABS = [
  { id: "rooms", label: "Cold Rooms & IoT" },
  { id: "dispatch", label: "FEFO Dispatch Queue" },
  { id: "intake", label: "Lot Intake" },
  { id: "benchmark", label: "Proof vs Baseline" },
];

export default function Navbar({ activeTab, onTabChange, health, criticalCount }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <Snowflake className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              SmartStock Agro
            </h1>
            <p className="text-xs text-slate-400">
              Algeria Cold-Chain IoT & Dynamic FEFO
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800/80"
                }`}
              >
                {tab.label}
                {tab.id === "dispatch" && criticalCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">
                    {criticalCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {health?.simulator_paused ? (
            <Badge variant="critical">
              <WifiOff className="h-3.5 w-3.5" /> Feed Paused
            </Badge>
          ) : (
            <Badge variant={health?.wokwi_live ? "safe" : "warning"}>
              {health?.wokwi_live ? (
                <>
                  <Wifi className="h-3.5 w-3.5" /> Wokwi ESP32 Live
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Simulator Mode
                </>
              )}
            </Badge>
          )}
        </div>
      </div>
    </header>
  );
}
