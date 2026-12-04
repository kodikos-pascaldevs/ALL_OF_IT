import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  Snowflake,
} from "lucide-react";

export function BrandMark({ className = "h-8 w-8" }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="32" height="32" rx="6" fill="#F3F6FA" />
      <rect x="7" y="9" width="6" height="6" fill="#0284C7" />
      <rect x="14" y="9" width="6" height="6" fill="#0284C7" />
      <rect x="7" y="16" width="6" height="6" fill="#0284C7" />
      <rect x="14" y="16" width="6" height="6" fill="#0284C7" />
      <rect x="21" y="16" width="6" height="6" fill="#0284C7" />
      <rect x="7" y="23" width="6" height="6" fill="#0284C7" />
      <rect x="14" y="23" width="6" height="6" fill="#0284C7" />
      <rect x="21" y="23" width="6" height="6" fill="#0284C7" />
      <rect x="23" y="6" width="7" height="7" fill="#0F2942" stroke="#F3F6FA" strokeWidth="1" />
    </svg>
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
}) {
  const { pathname } = useLocation();

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between bg-[#0F2942] text-white md:h-screen md:w-64 md:overflow-y-auto">
      <div className="p-5">
        <Link
          to="/"
          className="flex items-center gap-3 text-left"
        >
          <BrandMark className="h-9 w-9 shrink-0" />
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
    </aside>
  );
}
