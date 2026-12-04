import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "../components/layout/Sidebar";
import StatusBadge from "../components/ui/StatusBadge";

const QUICK_ROUTES = [
  {
    to: "/dashboard",
    tag: "/dashboard",
    title: "Operations Dashboard",
    desc: "KPI strip, Q10 countdown chart, open alerts & priority ship queue.",
  },
  {
    to: "/rooms",
    tag: "/rooms",
    title: "Cold Rooms",
    desc: "24-slot chamber heatmap, 24h/7d sensor history & excursion logs.",
  },
  {
    to: "/queue",
    tag: "/queue",
    title: "Dispatch Queue",
    desc: "Dynamic FEFO ranking by remaining safe life & transit cutoff.",
  },
  {
    to: "/orders",
    tag: "/orders",
    title: "Orders & Verify",
    desc: "Manager dispatch approvals & SHA-256 loading certificates.",
  },
];

/**
 * Clean SmartStock Agro operations launchpad matching Figma frame 01 · Landing (/).
 */
export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F3F6FA] text-[#0F2942]">
      <header className="border-b border-[#0F2942]/10 bg-white px-6 py-4 sm:px-12">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <BrandMark className="h-9 w-9" />
            <div>
              <div className="font-display text-lg font-bold leading-tight text-[#0F2942]">
                SmartStock Agro
              </div>
              <div className="text-xs text-[#0F2942]/65">Cold-Chain Operations</div>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <StatusBadge tone="subtle" className="hidden sm:inline-flex">
              Wokwi MQTT · Seed 42
            </StatusBadge>
            <Link to="/dashboard" className="btn btn-primary btn-sm h-9 px-4 text-sm font-semibold">
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-5xl space-y-7">
          <section className="rounded-2xl border border-[#0F2942]/15 bg-white p-8 sm:p-10">
            <div className="space-y-4">
              <StatusBadge tone="primary">
                DYNAMIC FEFO · Q10 SHELF-LIFE ENGINE
              </StatusBadge>

              <h1 className="font-display text-3xl font-bold text-[#0F2942] sm:text-4xl">
                Cold-Chain Storage &amp; Dispatch Control
              </h1>

              <p className="max-w-3xl text-base leading-relaxed text-[#0F2942]/75">
                Monitor chamber telemetry in real time, track remaining commercial shelf life across
                active lots, and issue manager-verified loading certificates.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to="/dashboard" className="btn btn-primary h-11 px-5 text-sm font-semibold">
                  Launch Operations Dashboard
                </Link>
                <Link
                  to="/rooms"
                  className="btn btn-outline h-11 border-[#0F2942]/25 px-5 text-sm font-semibold text-[#0F2942]"
                >
                  Inspect Cold Rooms
                </Link>
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_ROUTES.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group rounded-xl border border-[#0F2942]/15 bg-white p-5 transition hover:border-[#0284C7]/60 hover:shadow-sm"
              >
                <div className="text-xs font-semibold text-[#0284C7]">{item.tag}</div>
                <h2 className="font-display mt-2 text-base font-bold text-[#0F2942] group-hover:text-[#0284C7]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#0F2942]/72">{item.desc}</p>
              </Link>
            ))}
          </section>
        </div>
      </main>
    </div>
  );
}
