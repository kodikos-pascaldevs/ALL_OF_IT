import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  Snowflake,
} from "lucide-react";
import brandMarkUrl from "../../assets/brand-mark.svg";

export function BrandMark({ className = "h-9 w-9" }) {
  return (
    <img
      src={brandMarkUrl}
      width={36}
      height={36}
      alt=""
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    />
  );
}

const NAV = [
  { id: "today", to: "/dashboard", end: true, label: "Dashboard", icon: LayoutDashboard },
  { id: "rooms", to: "/rooms", label: "Rooms", icon: Snowflake },
  { id: "queue", to: "/queue", label: "Queue", icon: ClipboardList },
  { id: "certificate", to: "/orders", label: "Orders & Verify", icon: FileCheck2 },
];

export default function Sidebar({
  atRiskCount,
  pendingCount,
  telemetrySource = "Offline dataset",
  offline = false,
  role = "manager",
  seed = 42,
}) {
  const { pathname } = useLocation();
  const formattedRole = role ? role.charAt(0).toUpperCase() + role.slice(1) : "Operator";

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between bg-[#0F2942] text-white md:h-screen md:w-64 md:overflow-y-auto">
      <div className="p-5">
        <Link to="/" className="flex items-center gap-3 text-left">
          <BrandMark className="h-9 w-9" />
          <div>
            <div className="font-display text-lg font-bold leading-tight text-white">
              SmartStock Agro
            </div>
            <div className="text-xs text-white/70">Cold-Chain Operations</div>
          </div>
        </Link>

        <nav className="mt-7 flex flex-row gap-1.5 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
          {NAV.map((item) => {
            const Icon = item.icon;
            const count =
              item.id === "queue" && atRiskCount > 0
                ? atRiskCount
                : item.id === "certificate" && pendingCount > 0
                ? pendingCount
                : null;
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end={Boolean(item.end)}
                className={({ isActive }) => {
                  const active =
                    isActive || (item.id === "queue" && pathname.startsWith("/lots"));
                  return `flex min-h-[44px] shrink-0 items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-semibold transition ${
                    active ? "bg-[#0284C7] text-white" : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`;
                }}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {count !== null && (
                  <span className="tabular-nums ml-2 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-[#0F2942]">
                    {count}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom telemetry & operator status card matching Figma Sidebar */}
      <div className="hidden p-5 pt-0 md:block">
        <div className="rounded-xl border border-white/15 bg-white/8 px-3.5 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                offline ? "bg-white/50" : "bg-[#0284C7]"
              }`}
            />
            <span className="truncate">
              {telemetrySource} · {offline ? "Offline" : "Live"}
            </span>
          </div>
          <div className="mt-1 tabular-nums text-[11px] font-medium text-white/70">
            Role: {formattedRole} · Seed {seed}
          </div>
        </div>
      </div>
    </aside>
  );
}
