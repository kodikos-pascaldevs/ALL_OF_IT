import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Github,
  LayoutDashboard,
  Linkedin,
  Lock,
  PauseCircle,
  Snowflake,
  Thermometer,
  Truck,
  Twitter,
  Youtube,
} from "lucide-react";
import { BrandMark } from "../components/layout/Sidebar";
import StatusBadge from "../components/ui/StatusBadge";
import heroChamberUrl from "../assets/hero-cold-chamber.jpg";

// ---------------------------------------------------------------------------
// Frontend UI Showcase Data (purely client-side demo state)
// ---------------------------------------------------------------------------

const HERO_TITLE_WORDS = ["The", "refrigerated", "dispatch", "ledger."];

const HERO_BAR_SPECTRUM = [
  { h: "32%", active: true },
  { h: "48%", active: true },
  { h: "58%", active: true },
  { h: "42%", active: true },
  { h: "64%", active: true },
  { h: "52%", active: true },
  { h: "76%", active: true },
  { h: "92%", active: true },
  { h: "68%", active: false },
  { h: "54%", active: false },
  { h: "44%", active: false },
];

const CHAMBERS = [
  {
    id: "ROOM-1",
    name: "Room 1",
    crop: "Citrus / Clementine",
    temp: "4.5 °C",
    rh: "88% RH",
    capacity: "120 m³",
    occupancy: 72,
    status: "LIVE",
    tone: "subtle",
    cadence: "Updated 4 s ago",
    readings: [
      { ts: "04:00", temp: "4.3 °C", rh: "88%" },
      { ts: "06:00", temp: "4.4 °C", rh: "88%" },
      { ts: "08:00", temp: "4.6 °C", rh: "87%" },
      { ts: "10:00", temp: "4.5 °C", rh: "88%" },
      { ts: "11:00", temp: "4.5 °C", rh: "88%" },
    ],
    slots: [
      "WARNING", "WARNING", "WARNING", "WARNING", "WARNING", "WARNING",
      "OK", "OK", "OK", "OK", "HELD", "HELD",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
    ],
  },
  {
    id: "ROOM-2",
    name: "Room 2",
    crop: "Tomatoes / Greenhouse",
    temp: "18.4 °C",
    rh: "86% RH",
    capacity: "90 m³",
    occupancy: 48,
    status: "STALE — inspect",
    tone: "navy",
    cadence: "Excursion 95 min · +8 °C",
    readings: [
      { ts: "04:00", temp: "11.8 °C", rh: "87%" },
      { ts: "06:00", temp: "12.1 °C", rh: "86%" },
      { ts: "08:00", temp: "15.6 °C", rh: "86%" },
      { ts: "10:00", temp: "18.4 °C", rh: "86%" },
      { ts: "11:00", temp: "18.4 °C", rh: "86%" },
    ],
    slots: [
      "CRITICAL", "CRITICAL", "CRITICAL", "CRITICAL", "EXPIRED", "EXPIRED",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
    ],
  },
  {
    id: "ROOM-3",
    name: "Room 3",
    crop: "Potatoes / Ware",
    temp: "6.2 °C",
    rh: "91% RH",
    capacity: "150 m³",
    occupancy: 38,
    status: "LIVE",
    tone: "subtle",
    cadence: "Updated 3 s ago",
    readings: [
      { ts: "04:00", temp: "5.9 °C", rh: "91%" },
      { ts: "06:00", temp: "6.0 °C", rh: "91%" },
      { ts: "08:00", temp: "6.1 °C", rh: "90%" },
      { ts: "10:00", temp: "6.2 °C", rh: "91%" },
      { ts: "11:00", temp: "6.2 °C", rh: "91%" },
    ],
    slots: [
      "OK", "OK", "OK", "OK", "OK", "EMPTY",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
      "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY", "EMPTY",
    ],
  },
];

const QUEUE_LOTS = [
  {
    id: "LOT-103",
    crop: "Tomatoes / Greenhouse",
    room: "Room 2",
    remainingDays: 1.2,
    tempLoss: 5.2,
    storageLoss: 6.0,
    intakeLoss: 1.6,
    value: "280,000 DZD",
    mass: "2,400 kg",
    held: false,
  },
  {
    id: "LOT-101",
    crop: "Citrus / Clementine",
    room: "Room 1",
    remainingDays: 3.4,
    tempLoss: 0.4,
    storageLoss: 15.6,
    intakeLoss: 1.6,
    value: "350,000 DZD",
    mass: "4,200 kg",
    held: false,
  },
  {
    id: "LOT-104",
    crop: "Citrus / Clementine",
    room: "Room 1",
    remainingDays: 6.1,
    tempLoss: 0.3,
    storageLoss: 13.5,
    intakeLoss: 1.1,
    value: "308,000 DZD",
    mass: "3,360 kg",
    held: false,
  },
  {
    id: "LOT-107",
    crop: "Potatoes / Ware",
    room: "Room 3",
    remainingDays: 9.8,
    tempLoss: 0.2,
    storageLoss: 19.0,
    intakeLoss: 1.0,
    value: "190,000 DZD",
    mass: "5,000 kg",
    held: false,
  },
  {
    id: "LOT-105",
    crop: "Citrus / Clementine",
    room: "Room 1",
    remainingDays: 9.6,
    tempLoss: 0.2,
    storageLoss: 10.0,
    intakeLoss: 1.2,
    value: "195,000 DZD",
    mass: "2,100 kg",
    held: true,
  },
];

const SLOT_TILE_CLASSES = {
  CRITICAL: "border border-[#0284C7] bg-[#0284C7]",
  EXPIRED: "border border-[#0F2942] bg-[#0F2942]",
  WARNING: "border border-[#0284C7]/70 bg-[#0284C7]/60",
  OK: "border border-[#0284C7]/35 bg-[#0284C7]/25",
  HELD: "border border-[#0F2942]/50 bg-white",
  EMPTY: "border border-[#0F2942]/15 bg-[#F3F6FA]",
};

const MATRIX_LEGEND = [
  { key: "EMPTY", label: "Empty" },
  { key: "OK", label: "OK" },
  { key: "WARNING", label: "Warning" },
  { key: "CRITICAL", label: "Critical" },
  { key: "EXPIRED", label: "Expired" },
  { key: "HELD", label: "Held" },
];

const FOOTER_LINK_GROUPS = [
  {
    heading: "App Routes",
    links: [
      { label: "Operations Dashboard", to: "/dashboard" },
      { label: "Cold Rooms & Matrix", to: "/rooms" },
      { label: "Dynamic FEFO Queue", to: "/queue" },
      { label: "Orders & Dispatch", to: "/orders" },
    ],
  },
  {
    heading: "Interface Modules",
    links: [
      { label: "Q10 Countdown Chart", to: "/dashboard" },
      { label: "24-Slot Spatial Grid", to: "/rooms" },
      { label: "Transit-Cutoff Filter", to: "/queue" },
      { label: "Manager Order Review", to: "/orders" },
    ],
  },
  {
    heading: "Operations Guide",
    links: [
      { label: "Crop Storage Profiles", to: "/dashboard" },
      { label: "Excursion Inspection", to: "/rooms" },
      { label: "Hold & Release Controls", to: "/queue" },
      { label: "Loading Manifest View", to: "/orders" },
    ],
  },
];

const SOCIAL_LINKS = [
  { label: "LinkedIn", href: "#footer-social-linkedin", icon: Linkedin },
  { label: "Twitter", href: "#footer-social-twitter", icon: Twitter },
  { label: "GitHub", href: "#footer-social-github", icon: Github },
  { label: "YouTube", href: "#footer-social-youtube", icon: Youtube },
];

const BTN_OUTLINE =
  "inline-flex h-11 min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#0F2942]/30 bg-white px-5 text-sm font-semibold text-[#0F2942] transition hover:border-[#0F2942]";

// ---------------------------------------------------------------------------
// Zero-dependency scroll & reduced-motion hooks
// ---------------------------------------------------------------------------

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

function classifyLot(remainingDays, transitH, held) {
  if (held) return { label: "HELD", tone: "held" };
  const need = transitH / 24 + 1;
  if (remainingDays <= 0) return { label: "EXPIRED", tone: "navy" };
  if (remainingDays <= Math.max(2.5, need)) return { label: "CRITICAL", tone: "primary" };
  if (remainingDays <= Math.max(5.5, need + 3)) return { label: "WARNING", tone: "navy" };
  return { label: "OK", tone: "subtle" };
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

function useWindowScrollY(disabled) {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (disabled) {
      setScrollY(0);
      return undefined;
    }
    let rafId = 0;
    const update = () => {
      rafId = 0;
      setScrollY(window.scrollY || window.pageYOffset || 0);
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [disabled]);

  return scrollY;
}

function useElementScrollProgress(ref, disabled, restingValue = 0.5) {
  const [progress, setProgress] = useState(restingValue);

  useEffect(() => {
    if (disabled) {
      setProgress(restingValue);
      return undefined;
    }
    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const total = vh + rect.height;
      const raw = total > 0 ? (vh - rect.top) / total : restingValue;
      setProgress(clamp(raw, 0, 1));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [ref, disabled, restingValue]);

  return progress;
}

// ---------------------------------------------------------------------------
// Shared Primitives
// ---------------------------------------------------------------------------

function PrimaryButton({
  to,
  type = "button",
  onClick,
  surface = "light",
  className = "",
  children,
}) {
  const isDarkSurface = surface === "dark";
  const baseCls = `group relative inline-flex h-11 min-h-[44px] cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-lg bg-[#0369A1] px-5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] ${className}`;
  const slideBg = isDarkSurface ? "bg-white" : "bg-[#0F2942]";
  const contentCls = `relative z-10 inline-flex items-center gap-2 transition-colors duration-500 motion-reduce:transition-none ${isDarkSurface ? "group-hover:text-[#0F2942] group-focus-visible:text-[#0F2942]" : ""
    }`;

  const inner = (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -translate-x-full transition-transform duration-500 ease-out group-hover:translate-x-0 group-focus-visible:translate-x-0 motion-reduce:transition-none ${slideBg}`}
      />
      <span className={contentCls}>{children}</span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={baseCls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} className={baseCls}>
      {inner}
    </button>
  );
}

function PerspectiveFrostedCard({ children, reducedMotion, className = "" }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false });

  const handleMove = (e) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 12).toFixed(2)),
      ry: Number((nx * 12).toFixed(2)),
      hovered: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false });
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: reducedMotion
          ? undefined
          : `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.hovered ? 1.03 : 1
          })`,
        transformStyle: "preserve-3d",
      }}
      className={`rounded-2xl border border-white/20 bg-[#0F2942]/45 p-4 text-white backdrop-blur-xl transition-[transform,border-color,background-color] ${tilt.hovered
        ? "border-white/40 bg-[#0F2942]/55 duration-200 ease-out"
        : "duration-500 ease-out"
        } ${className}`}
    >
      {children}
    </div>
  );
}

function MiniChamberMatrix({ slots, columns = 12, activeSlot, onSelectSlot }) {
  return (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {slots.map((state, idx) => {
        const cls = SLOT_TILE_CLASSES[state] || SLOT_TILE_CLASSES.EMPTY;
        const isSelected = activeSlot === idx;
        if (onSelectSlot) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectSlot(idx)}
              title={`S-${String(idx + 1).padStart(2, "0")} · ${state}`}
              aria-label={`Slot ${idx + 1} status ${state}`}
              className={`aspect-square w-full cursor-pointer rounded-[3px] transition ${cls} ${isSelected ? "ring-2 ring-[#0F2942] ring-offset-1" : "hover:opacity-85"
                }`}
            />
          );
        }
        return (
          <span
            key={idx}
            title={`S-${String(idx + 1).padStart(2, "0")} · ${state}`}
            className={`aspect-square w-full rounded-[3px] ${cls}`}
          />
        );
      })}
    </div>
  );
}

function BrandLockup({ dark = false }) {
  return (
    <Link to="/" className="inline-flex min-h-[44px] items-center gap-3">
      <BrandMark className="h-9 w-9" />
      <div>
        <div
          className={`font-display text-lg font-bold leading-tight ${dark ? "text-white" : "text-[#0F2942]"
            }`}
        >
          SmartStock Agro
        </div>
        <div className={`text-xs font-medium ${dark ? "text-white/85" : "text-[#0F2942]/80"}`}>
          Cold-Chain Operations
        </div>
      </div>
    </Link>
  );
}

function FooterEmailForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-white/30 bg-white px-4 py-2 text-sm font-medium text-[#0F2942]">
        <Check className="h-4 w-4 shrink-0 text-[#0369A1]" />
        <span>Shift briefing digest queued for {email}.</span>
        <button
          type="button"
          onClick={() => {
            setEmail("");
            setSubmitted(false);
          }}
          className="ml-auto cursor-pointer text-xs font-semibold text-[#0369A1] underline underline-offset-4"
        >
          Reset
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
      <label className="sr-only" htmlFor="footer-briefing-email">
        Facility dispatch email
      </label>
      <input
        id="footer-briefing-email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="supervisor@packhouse.dz"
        className="h-11 min-h-[44px] flex-1 rounded-lg border border-white/25 bg-white px-3.5 text-sm text-[#0F2942] placeholder:text-[#0F2942]/75 outline-none transition focus:border-[#0284C7]"
      />
      <PrimaryButton type="submit" surface="dark" className="shrink-0">
        Request Digest
        <ArrowRight className="h-4 w-4" />
      </PrimaryButton>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Main LandingPage (Example 1 Ledger Editorial + Requested Refinements)
// ---------------------------------------------------------------------------

export default function LandingPage() {
  const reducedMotion = usePrefersReducedMotion();
  const scrollY = useWindowScrollY(reducedMotion);

  // Refs for scroll-linked sections
  const section2Ref = useRef(null);
  const matrixRef = useRef(null);
  const dashboardPreviewRef = useRef(null);
  const roomsPreviewRef = useRef(null);
  const queuePreviewRef = useRef(null);

  const section2Progress = useElementScrollProgress(section2Ref, reducedMotion, 0.5);
  const matrixProgress = useElementScrollProgress(matrixRef, reducedMotion, 0.5);
  const dashProgress = useElementScrollProgress(dashboardPreviewRef, reducedMotion, 0.55);
  const roomsProgress = useElementScrollProgress(roomsPreviewRef, reducedMotion, 0.5);
  const queueProgress = useElementScrollProgress(queuePreviewRef, reducedMotion, 0.5);

  // Interactive UI demonstration states (pure frontend, zero backend reliance)
  const [selectedDashLot, setSelectedDashLot] = useState("LOT-103");
  const [selectedRoomId, setSelectedRoomId] = useState("ROOM-1");
  const [selectedSlotIdx, setSelectedSlotIdx] = useState(0);
  const [demoTransitH, setDemoTransitH] = useState(18);
  const [demoOrderApproved, setDemoOrderApproved] = useState(false);

  // Parallax & scroll-driven transforms
  const heroBgY = reducedMotion ? 0 : clamp(scrollY * 0.22, 0, 140);
  const heroTitleY = reducedMotion ? 0 : clamp(scrollY * 0.12, 0, 84);
  const heroCardsY = reducedMotion ? 0 : clamp(scrollY * -0.07, -48, 0);

  const rulerScaleY = reducedMotion ? 1 : lerp(0.18, 1, section2Progress);
  const matrixShiftX = reducedMotion ? 0 : lerp(32, -16, matrixProgress);
  const matrixRotate = reducedMotion ? 0 : lerp(1.4, -0.8, matrixProgress);
  const barScale = reducedMotion ? 1 : clamp(lerp(0.45, 1.05, dashProgress), 0.45, 1);
  const roomsCardY = reducedMotion ? 0 : lerp(24, -20, roomsProgress);
  const queueCardY = reducedMotion ? 0 : lerp(20, -18, queueProgress);

  const activeRoom = CHAMBERS.find((r) => r.id === selectedRoomId) || CHAMBERS[0];
  const activeSlotState = activeRoom.slots[selectedSlotIdx] || "EMPTY";
  const activeDashLot = QUEUE_LOTS.find((l) => l.id === selectedDashLot) || QUEUE_LOTS[0];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F3F6FA] text-[#0F2942]">
      <style>{`
        @keyframes ssBlurWordIn {
          0% {
            opacity: 0;
            filter: blur(16px);
            transform: translate3d(0, 16px, 0);
          }
          100% {
            opacity: 1;
            filter: blur(0px);
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes ssFadeIn {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .ss-hero-anim {
            animation: none !important;
            opacity: 1 !important;
            filter: none !important;
            transform: none !important;
          }
        }
      `}</style>
      {/* =================================================================== */}
      {/* SECTION 1: FULL-HEIGHT PHOTO PARALLAX HEADER + FROSTED STAT CARDS   */}
      {/* =================================================================== */}
      <header className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#0F2942] text-white">
        {/* Parallax Cold-Chamber Background Photo */}
        <img
          src={heroChamberUrl}
          alt=""
          aria-hidden="true"
          style={{
            transform: `translate3d(0, ${heroBgY}px, 0) scale(1.08)`,
          }}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Flat calibrated maritime veil so white nav, display copy & frosted cards retain crisp contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#0F2942]/45"
        />

        {/* Integrated Top Navigation Bar */}
        <div className="relative z-10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5 sm:px-10">
            <BrandLockup dark />
            <nav className="flex flex-wrap items-center gap-2 sm:gap-5">
              <a
                href="#chamber-snapshot"
                className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-white/90 transition hover:text-white"
              >
                Overview
              </a>
              <Link
                to="/dashboard"
                className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-white/90 transition hover:text-white"
              >
                Dashboard
              </Link>
              <Link
                to="/rooms"
                className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-white/90 transition hover:text-white"
              >
                Cold Rooms
              </Link>
              <Link
                to="/queue"
                className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-white/90 transition hover:text-white"
              >
                Dispatch Queue
              </Link>
              <PrimaryButton to="/dashboard" surface="dark">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
            </nav>
          </div>
        </div>

        {/* Center-Left Display Headline over Dark Photo Space */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center px-6 py-14 sm:px-10">
          <div
            style={{ transform: `translate3d(0, ${heroTitleY}px, 0)` }}
            className="max-w-2xl space-y-6"
          >

            <h1 className="font-display text-balance text-5xl font-bold leading-[1.03] tracking-[-0.035em] text-white sm:text-6xl">
              {HERO_TITLE_WORDS.map((word, idx) => (
                <span
                  key={word}
                  style={
                    reducedMotion
                      ? undefined
                      : {
                          animation:
                            "ssBlurWordIn 1100ms cubic-bezier(0.22, 1, 0.36, 1) both",
                          animationDelay: `${idx * 240}ms`,
                        }
                  }
                  className="ss-hero-anim mr-[0.26em] inline-block last:mr-0"
                >
                  {word}
                </span>
              ))}
            </h1>

            <p
              style={
                reducedMotion
                  ? undefined
                  : {
                      animation: "ssFadeIn 1000ms cubic-bezier(0.22, 1, 0.36, 1) both",
                      animationDelay: "950ms",
                    }
              }
              className="ss-hero-anim max-w-[50ch] text-lg leading-relaxed text-white/90 [text-wrap:pretty]"
            >
              Monitor chamber temperatures in real time, track remaining commercial shelf life
              across active produce lots, and rank outbound dispatches by transit cutoff.
            </p>

            <div
              style={
                reducedMotion
                  ? undefined
                  : {
                      animation: "ssFadeIn 1000ms cubic-bezier(0.22, 1, 0.36, 1) both",
                      animationDelay: "1350ms",
                    }
              }
              className="ss-hero-anim flex flex-wrap items-center gap-3 pt-1"
            >
              <PrimaryButton to="/dashboard" surface="dark">
                Launch Operations Dashboard
                <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
              <Link
                to="/rooms"
                className="inline-flex h-11 min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/35 bg-[#0F2942]/70 px-5 text-sm font-semibold text-white backdrop-blur-md transition hover:border-white hover:bg-[#0F2942]/90"
              >
                Inspect Cold Rooms
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Compact Visual Frosted-Glass Telemetry Cards (3D Perspective Hover) */}
        <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-6 sm:px-10 sm:pb-8">
          <div
            style={{ transform: `translate3d(0, ${heroCardsY}px, 0)` }}
            className="grid gap-3.5 lg:grid-cols-3"
          >
            {/* Card 1: Cold Chambers Telemetry */}
            <PerspectiveFrostedCard
              reducedMotion={reducedMotion}
              className="flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10">
                    <Snowflake className="h-3.5 w-3.5 text-white" />
                  </span>
                  <div>
                    <div className="font-display text-xs font-semibold text-white">
                      Cold Chambers
                    </div>
                    <div className="text-xs text-white/75">Telemetry &amp; Config</div>
                  </div>
                </div>
                <Link
                  to="/rooms"
                  aria-label="Open Cold Rooms"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
                >
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-3 grid grid-cols-12 items-end gap-2.5">
                <div className="relative col-span-7 space-y-1 pb-1">
                  <div className="font-display text-2xl font-bold tracking-tight text-white">
                    Optimal
                  </div>
                  <div className="text-xs text-white/80">3 chambers active</div>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 180 28"
                    fill="none"
                    className="pointer-events-none h-5 w-full"
                  >
                    <path
                      d="M2 24 C 48 22, 92 17, 178 3"
                      stroke="rgba(255,255,255,0.85)"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M2 26 C 56 24, 114 21, 178 12"
                      stroke="rgba(255,255,255,0.3)"
                      strokeWidth="1.2"
                    />
                  </svg>
                  <div className="flex items-center gap-1">
                    <span className="h-1 w-3.5 rounded-full bg-white" />
                    <span className="h-1 w-2 rounded-full bg-white/35" />
                    <span className="h-1 w-2 rounded-full bg-white/35" />
                  </div>
                </div>

                <div className="col-span-5 space-y-2 border-l border-white/15 pl-3">
                  <div>
                    <div className="font-display tabular-nums text-sm font-bold text-white">
                      4.5 <span className="text-xs font-normal text-white/75">°C</span>
                    </div>
                    <div className="text-xs text-white/75">Room 1</div>
                  </div>
                  <div>
                    <div className="font-display tabular-nums text-sm font-bold text-white">
                      88 <span className="text-xs font-normal text-white/75">% RH</span>
                    </div>
                    <div className="tabular-nums text-xs text-white/75">360 m³</div>
                  </div>
                </div>
              </div>
            </PerspectiveFrostedCard>

            {/* Card 2: Dispatch Cutoff Ring */}
            <PerspectiveFrostedCard
              reducedMotion={reducedMotion}
              className="flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10">
                    <CalendarClock className="h-3.5 w-3.5 text-white" />
                  </span>
                  <div>
                    <div className="font-display text-xs font-semibold text-white">
                      Dispatch Cutoff
                    </div>
                    <div className="text-xs text-white/75">Shortest Safe Life</div>
                  </div>
                </div>
                <Link
                  to="/queue"
                  aria-label="Open Dispatch Queue"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
                >
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <div>
                    <div className="font-display tabular-nums text-2xl font-bold tracking-tight text-white">
                      1.2 <span className="text-sm font-medium text-white/85">Days</span>
                    </div>
                    <div className="text-xs text-white/80">LOT-103 cutoff</div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1">
                      <span className="h-1 w-8 rounded-full bg-white" />
                      <span className="h-1 w-6 rounded-full bg-white/45" />
                      <span className="h-1 w-5 rounded-full bg-white/25" />
                      <span className="h-1 flex-1 rounded-full bg-white/15" />
                    </div>
                    <div className="pl-9">
                      <span className="block h-1 w-2 rounded-t-full bg-white" />
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-center gap-1">
                  <div className="relative flex h-12 w-12 items-center justify-center">
                    <svg className="h-12 w-12 -rotate-90" viewBox="0 0 64 64" fill="none">
                      <circle
                        cx="32"
                        cy="32"
                        r="26"
                        stroke="rgba(255,255,255,0.2)"
                        strokeWidth="4"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r="26"
                        stroke="#FFFFFF"
                        strokeWidth="4"
                        strokeDasharray="163"
                        strokeDashoffset="114"
                        strokeLinecap="round"
                      />
                    </svg>
                    <CalendarClock className="absolute h-3.5 w-3.5 text-white/90" />
                  </div>
                  <span className="tabular-nums text-xs text-white/80">18 h transit</span>
                </div>
              </div>
            </PerspectiveFrostedCard>

            {/* Card 3: Spoilage Loss Spectrum */}
            <PerspectiveFrostedCard
              reducedMotion={reducedMotion}
              className="flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10">
                    <BarChart3 className="h-3.5 w-3.5 text-white" />
                  </span>
                  <div>
                    <div className="font-display text-xs font-semibold text-white">
                      Spoilage Rate
                    </div>
                    <div className="text-xs text-white/75">Dynamic FEFO vs FIFO</div>
                  </div>
                </div>
                <Link
                  to="/dashboard"
                  aria-label="Open Operations Dashboard"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
                >
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  <div className="font-display tabular-nums text-2xl font-bold tracking-tight text-white">
                    6.4%
                  </div>
                  <div className="mt-0.5 tabular-nums text-xs text-white/80">vs 14.6% FIFO</div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <div className="flex h-10 items-end gap-1">
                    {HERO_BAR_SPECTRUM.map((bar, idx) => (
                      <span
                        key={idx}
                        style={{ height: bar.h }}
                        className={`w-1 rounded-full ${bar.active ? "bg-white" : "bg-white/35"
                          }`}
                      />
                    ))}
                  </div>
                  <div className="flex w-full justify-between tabular-nums text-xs text-white/75">
                    <span>R1</span>
                    <span>R2</span>
                    <span>R3</span>
                  </div>
                </div>
              </div>
            </PerspectiveFrostedCard>
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* SECTION 2: STICKY EDITORIAL + MOVED LIVE CHAMBER SNAPSHOT + MATRIX  */}
      {/* =================================================================== */}
      <section
        id="chamber-snapshot"
        ref={section2Ref}
        className="flex min-h-screen items-center border-b border-[#0F2942]/15 bg-[#F3F6FA] py-20"
      >
        <div className="mx-auto grid w-full max-w-7xl gap-12 px-6 sm:px-10 lg:grid-cols-12">
          {/* Left Sticky Narrative + Vertical Datum Spine */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-20 lg:space-y-6">
              <div className="flex items-stretch gap-4">
                <div className="relative w-1 shrink-0 overflow-hidden rounded-full bg-[#DCE5F0]">
                  <div
                    style={{
                      transform: `scaleY(${rulerScaleY})`,
                      transformOrigin: "top",
                    }}
                    className="h-full w-full bg-[#0369A1]"
                  />
                </div>
                <div className="space-y-4">
                  <h2 className="font-display text-balance text-3xl font-bold tracking-[-0.025em] text-[#0F2942] sm:text-4xl">
                    Biological clockwork replaces static calendar rotation.
                  </h2>
                  <p className="max-w-[50ch] text-base leading-relaxed text-[#0F2942]/80 [text-wrap:pretty]">
                    Two pallets harvested the same morning age at completely different rates once a
                    door gasket drifts or a chiller cycles. Every reading updates remaining
                    commercial days before dispatch order locks.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <PrimaryButton to="/rooms">
                      Open /rooms Workspace
                      <ArrowUpRight className="h-4 w-4" />
                    </PrimaryButton>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Card 1 = Moved Live Chamber Snapshot, Card 2 = 24-Slot Ledger */}
          <div className="space-y-7 lg:col-span-7">
            {/* Moved from Hero: Live Chamber Snapshot */}
            <div className="overflow-hidden rounded-2xl border border-[#0F2942]/20 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0F2942]/12 bg-[#E9EFF6] px-6 py-4">
                <span className="font-display text-lg font-bold text-[#0F2942]">
                  Live Chamber Snapshot
                </span>
                <span className="tabular-nums text-xs font-semibold text-[#0369A1]">
                  18 h Transit Cutoff · 3 Active Chambers
                </span>
              </div>

              <div className="divide-y divide-[#0F2942]/12">
                {CHAMBERS.map((room) => (
                  <div
                    key={room.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-6 py-5"
                  >
                    <div>
                      <div className="font-display text-base font-bold text-[#0F2942]">
                        {room.name} · {room.crop}
                      </div>
                      <div className="tabular-nums text-xs text-[#0F2942]/75">
                        {room.capacity} · {room.cadence}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="font-display tabular-nums text-2xl font-bold text-[#0F2942]">
                          {room.temp}
                        </div>
                        <div className="tabular-nums text-xs font-semibold text-[#0F2942]/75">
                          {room.rh} · {room.occupancy}% full
                        </div>
                      </div>
                      <StatusBadge tone={room.tone}>{room.status}</StatusBadge>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Scroll-driven translating & rotating 24-Slot Spatial Chamber Ledger */}
            <div ref={matrixRef} className="py-2">
              <div
                style={{
                  transform: `translate3d(${matrixShiftX}px, 0, 0) rotate(${matrixRotate}deg)`,
                }}
                className="rounded-2xl border border-[#0F2942]/20 bg-white p-6 sm:p-8"
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#0F2942]">
                      24-Slot Spatial Chamber Ledger
                    </h3>
                    <p className="text-sm text-[#0F2942]/75">
                      Room 1 Clementine bays encode shelf life across strict two-hue intensity
                      steps.
                    </p>
                  </div>
                  <StatusBadge tone="primary" className="!bg-[#0369A1]">
                    Two-Hue Clarity
                  </StatusBadge>
                </div>
                <MiniChamberMatrix slots={CHAMBERS[0].slots} columns={12} />
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#0F2942]/10 pt-4 sm:grid-cols-4">
                  {QUEUE_LOTS.slice(0, 4).map((lot) => (
                    <div key={lot.id} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-display tabular-nums text-sm font-bold text-[#0F2942]">
                          {lot.id}
                        </span>
                        <span className="tabular-nums text-xs font-semibold text-[#0369A1]">
                          {lot.remainingDays.toFixed(1)} d
                        </span>
                      </div>
                      <div className="tabular-nums text-xs text-[#0F2942]/75">{lot.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 3: /dashboard ROUTE SHOWCASE (KPI STRIP + Q10 BREAKDOWN UI) */}
      {/* =================================================================== */}
      <section
        ref={dashboardPreviewRef}
        className="flex min-h-screen items-center border-b border-[#0F2942]/15 bg-white py-20"
      >
        <div className="mx-auto w-full max-w-7xl px-6 sm:px-10">
          <div className="mb-10 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="space-y-3 lg:col-span-8">
              <div className="flex items-center gap-2.5">
                <StatusBadge tone="subtle">/dashboard</StatusBadge>
                <span className="text-xs font-semibold text-[#0369A1]">
                  Interactive Route Preview
                </span>
              </div>
              <h2 className="font-display text-balance text-3xl font-bold tracking-[-0.025em] text-[#0F2942] sm:text-5xl">
                Operations Dashboard &amp; Q10 Countdown
              </h2>
              <p className="max-w-[54ch] text-base leading-relaxed text-[#0F2942]/80 [text-wrap:pretty]">
                Four KPI tiles, open excursion alerts, and stacked Q10 shelf-life countdown bars
                help shift supervisors spot risk in under five seconds. Click any lot bar below to
                inspect its deducted life components.
              </p>
            </div>
            <div className="lg:col-span-4 lg:text-right">
              <PrimaryButton to="/dashboard">
                Open /dashboard Route
                <LayoutDashboard className="h-4 w-4" />
              </PrimaryButton>
            </div>
          </div>

          {/* Interactive Dashboard UI Shell */}
          <div className="overflow-hidden rounded-2xl border border-[#0F2942]/20 bg-[#F3F6FA]">
            {/* KPI Strip */}
            <div className="grid divide-y divide-[#0F2942]/12 border-b border-[#0F2942]/12 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="px-6 py-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#0F2942]/75">
                  Chambers Live
                </div>
                <div className="mt-1 font-display tabular-nums text-3xl font-bold text-[#0F2942]">
                  2 / 3
                </div>
                <div className="mt-1 text-xs font-medium text-[#0369A1]">
                  1 stale room flagged
                </div>
              </div>
              <div className="px-6 py-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#0F2942]/75">
                  Lots At Risk
                </div>
                <div className="mt-1 font-display tabular-nums text-3xl font-bold text-[#0F2942]">
                  2
                </div>
                <div className="mt-1 text-xs font-medium text-[#0F2942]/75">
                  1 Critical · 1 Warning
                </div>
              </div>
              <div className="px-6 py-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#0F2942]/75">
                  Value At Risk
                </div>
                <div className="mt-1 font-display tabular-nums text-3xl font-bold text-[#0F2942]">
                  630,000 DZD
                </div>
                <div className="mt-1 text-xs font-medium text-[#0F2942]/75">
                  Across LOT-103 &amp; LOT-101
                </div>
              </div>
              <div className="px-6 py-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#0F2942]/75">
                  Next To Ship
                </div>
                <div className="mt-1 font-display tabular-nums text-3xl font-bold text-[#0369A1]">
                  LOT-103
                </div>
                <div className="mt-1 tabular-nums text-xs font-medium text-[#0F2942]/75">
                  Tomatoes · 1.2 d left
                </div>
              </div>
            </div>

            {/* Interactive Q10 Countdown Breakdown + Selected Lot Detail (flat divider grid) */}
            <div className="grid divide-y divide-[#0F2942]/12 bg-white lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              <div className="space-y-5 p-6 sm:p-8 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F2942]">
                      Shelf-Life Countdown &amp; Q10 Loss Breakdown
                    </h3>
                    <p className="text-xs text-[#0F2942]/75">
                      Select a lot row to inspect its Q10 component breakdown.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#0F2942]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#0284C7]" />
                      Remaining
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#0F2942]" />
                      Excursion
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#0F2942]/45" />
                      Storage
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-[#0F2942]/12 border-y border-[#0F2942]/12">
                  {QUEUE_LOTS.slice(0, 4).map((lot) => {
                    const isSelected = lot.id === selectedDashLot;
                    const total =
                      lot.remainingDays + lot.tempLoss + lot.storageLoss + lot.intakeLoss;
                    const pct = (v) => `${((v / Math.max(total, 24)) * 100 * barScale).toFixed(1)}%`;

                    return (
                      <button
                        key={lot.id}
                        type="button"
                        onClick={() => setSelectedDashLot(lot.id)}
                        className={`block w-full cursor-pointer px-4 py-4 text-left transition ${isSelected ? "bg-[#F4F7FB]" : "bg-white hover:bg-[#F3F6FA]/70"
                          }`}
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[#0F2942]">
                            {lot.id} · {lot.crop}
                          </span>
                          <span className="tabular-nums text-xs font-semibold text-[#0369A1]">
                            {lot.remainingDays.toFixed(1)} d left · {lot.value}
                          </span>
                        </div>
                        <div className="flex h-5 w-full overflow-hidden rounded-[6px] border border-[#0F2942]/12 bg-[#DCE5F0]">
                          <div style={{ width: pct(lot.remainingDays) }} className="h-full bg-[#0284C7]" />
                          <div style={{ width: pct(lot.tempLoss) }} className="h-full bg-[#0F2942]" />
                          <div
                            style={{ width: pct(lot.storageLoss) }}
                            className="h-full bg-[#0F2942]/45"
                          />
                          <div
                            style={{ width: pct(lot.intakeLoss) }}
                            className="h-full bg-[#0F2942]/15"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Lot Component Readout Panel */}
              <div className="flex flex-col justify-between bg-[#F3F6FA] p-6 sm:p-8 lg:col-span-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-bold text-[#0F2942]">
                      {activeDashLot.id} Breakdown
                    </span>
                    <StatusBadge tone="primary" className="!bg-[#0369A1]">
                      Selected
                    </StatusBadge>
                  </div>
                  <div className="text-sm font-medium text-[#0F2942]/80">
                    {activeDashLot.crop} · {activeDashLot.room}
                  </div>

                  <dl className="divide-y divide-[#0F2942]/10 border-t border-[#0F2942]/10 text-sm">
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#0F2942]/75">Remaining Safe Life</dt>
                      <dd className="font-display tabular-nums font-bold text-[#0369A1]">
                        {activeDashLot.remainingDays.toFixed(1)} d
                      </dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#0F2942]/75">Temp Excursion Loss</dt>
                      <dd className="tabular-nums font-semibold text-[#0F2942]">
                        -{activeDashLot.tempLoss.toFixed(1)} d
                      </dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#0F2942]/75">Storage Elapsed</dt>
                      <dd className="tabular-nums font-semibold text-[#0F2942]">
                        -{activeDashLot.storageLoss.toFixed(1)} d
                      </dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#0F2942]/75">Intake &amp; Delay</dt>
                      <dd className="tabular-nums font-semibold text-[#0F2942]">
                        -{activeDashLot.intakeLoss.toFixed(1)} d
                      </dd>
                    </div>
                  </dl>
                </div>

                <Link to="/dashboard" className={`${BTN_OUTLINE} mt-6 w-full`}>
                  Inspect Full Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 4: /rooms ROUTE SHOWCASE (FROST RAIL + 24-SLOT INTERACTION) */}
      {/* =================================================================== */}
      <section
        ref={roomsPreviewRef}
        className="flex min-h-screen items-center border-b border-[#0F2942]/15 bg-[#F3F6FA] py-20"
      >
        <div className="mx-auto w-full max-w-7xl px-6 sm:px-10">
          <div className="mb-10 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="space-y-3 lg:col-span-8">
              <div className="flex items-center gap-2.5">
                <StatusBadge tone="navy">/rooms</StatusBadge>
                <span className="text-xs font-semibold text-[#0369A1]">
                  Interactive Master-Detail Split
                </span>
              </div>
              <h2 className="font-display text-balance text-3xl font-bold tracking-[-0.025em] text-[#0F2942] sm:text-5xl">
                Cold Rooms &amp; 24-Slot Spatial Heatmap
              </h2>
              <p className="max-w-[54ch] text-base leading-relaxed text-[#0F2942]/80 [text-wrap:pretty]">
                Switch chambers in the Frost Rail and click any slot tile (`S-01`–`S-24`) to inspect
                pallet state, chamber temperature history, and relative humidity without leaving the
                layout.
              </p>
            </div>
            <div className="lg:col-span-4 lg:text-right">
              <PrimaryButton to="/rooms">
                Open /rooms Route
                <Snowflake className="h-4 w-4" />
              </PrimaryButton>
            </div>
          </div>

          {/* Interactive Frost Rail + Matrix UI Shell */}
          <div
            style={{ transform: `translate3d(0, ${roomsCardY}px, 0)` }}
            className="grid overflow-hidden rounded-2xl border border-[#0F2942]/20 bg-white lg:grid-cols-12"
          >
            {/* Left Frost Rail Chamber Selector (flat divide-y list, zero nested cards) */}
            <div className="border-b border-[#0F2942]/12 bg-[#E9EFF6] lg:col-span-4 lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between border-b border-[#0F2942]/12 px-5 py-4">
                <span className="font-display text-base font-bold text-[#0F2942]">
                  Cold Chambers
                </span>
                <StatusBadge tone="subtle" className="tabular-nums">
                  3 rooms
                </StatusBadge>
              </div>

              <div className="divide-y divide-[#0F2942]/12">
                {CHAMBERS.map((room) => {
                  const isSelected = room.id === activeRoom.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        setSelectedRoomId(room.id);
                        setSelectedSlotIdx(0);
                      }}
                      className={`block w-full cursor-pointer px-5 py-4 text-left transition ${isSelected
                        ? "bg-white ring-2 ring-inset ring-[#0284C7]"
                        : "bg-[#F4F7FB]/80 hover:bg-white"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display text-base font-bold text-[#0F2942]">
                            {room.name}
                          </div>
                          <div className="text-xs text-[#0F2942]/75">{room.crop}</div>
                        </div>
                        <StatusBadge tone={room.tone}>{room.status}</StatusBadge>
                      </div>
                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="font-display tabular-nums text-xl font-bold text-[#0F2942]">
                          {room.temp}
                        </span>
                        <span className="tabular-nums text-xs font-semibold text-[#0F2942]/75">
                          {room.rh} · {room.occupancy}% full
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Inspection Pane */}
            <div className="space-y-6 p-6 sm:p-8 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0F2942]/12 pb-4">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#0F2942]">
                    {activeRoom.name} · {activeRoom.crop}
                  </h3>
                  <div className="tabular-nums text-xs text-[#0F2942]/75">
                    {activeRoom.capacity} capacity · {activeRoom.cadence}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2942]">
                  <Thermometer className="h-4 w-4 text-[#0369A1]" />
                  <span className="tabular-nums">
                    Slot S-{String(selectedSlotIdx + 1).padStart(2, "0")}: {activeSlotState}
                  </span>
                </div>
              </div>

              {/* Interactive 24-Slot Grid */}
              <div className="space-y-3">
                <MiniChamberMatrix
                  slots={activeRoom.slots}
                  columns={8}
                  activeSlot={selectedSlotIdx}
                  onSelectSlot={setSelectedSlotIdx}
                />
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-[#0F2942]/80">
                  {MATRIX_LEGEND.map((item) => (
                    <span key={item.key} className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-3 w-3 rounded-[3px] ${SLOT_TILE_CLASSES[item.key]}`}
                      />
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* 24h Reading Table Strip (flat hairline divider grid) */}
              <div className="border-t border-[#0F2942]/12 pt-5">
                <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#0F2942]/75">
                  Recent Chamber Readings
                </div>
                <div className="grid grid-cols-2 divide-y divide-[#0F2942]/12 border border-[#0F2942]/12 bg-[#F3F6FA] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
                  {activeRoom.readings.map((reading) => (
                    <div key={reading.ts} className="px-3.5 py-2.5">
                      <div className="tabular-nums text-xs text-[#0F2942]/75">{reading.ts}</div>
                      <div className="mt-0.5 font-display tabular-nums text-sm font-bold text-[#0F2942]">
                        {reading.temp}
                      </div>
                      <div className="tabular-nums text-xs text-[#0369A1]">{reading.rh}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 5: /queue & /orders ROUTE SHOWCASE (TRANSIT + APPROVAL UI)  */}
      {/* =================================================================== */}
      <section
        ref={queuePreviewRef}
        className="flex min-h-screen items-center border-b border-[#0F2942]/15 bg-white py-20"
      >
        <div className="mx-auto w-full max-w-7xl px-6 sm:px-10">
          <div className="mb-10 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="space-y-3 lg:col-span-8">
              <div className="flex items-center gap-2.5">
                <StatusBadge tone="primary" className="!bg-[#0369A1]">
                  /queue · /orders
                </StatusBadge>
                <span className="text-xs font-semibold text-[#0369A1]">
                  Live Transit-Cutoff &amp; Order Review UI
                </span>
              </div>
              <h2 className="font-display text-balance text-3xl font-bold tracking-[-0.025em] text-[#0F2942] sm:text-5xl">
                Dynamic FEFO Queue &amp; Dispatch Approval
              </h2>
              <p className="max-w-[54ch] text-base leading-relaxed text-[#0F2942]/80 [text-wrap:pretty]">
                Toggle transit hours between 18 h, 36 h, and 48 h to watch lot classifications shift
                instantly in the queue, then test the manager dispatch approval panel for pending
                truck orders.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <PrimaryButton to="/queue">
                Open /queue
                <ClipboardList className="h-4 w-4" />
              </PrimaryButton>
              <Link to="/orders" className={BTN_OUTLINE}>
                Open /orders
              </Link>
            </div>
          </div>

          <div
            style={{ transform: `translate3d(0, ${queueCardY}px, 0)` }}
            className="grid gap-6 lg:grid-cols-12"
          >
            {/* Left: Interactive /queue Table */}
            <div className="overflow-hidden rounded-2xl border border-[#0F2942]/20 bg-white lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0F2942]/12 bg-[#F3F6FA] px-6 py-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F2942]">
                    FEFO Priority Queue
                  </h3>
                  <div className="tabular-nums text-xs text-[#0F2942]/75">
                    Cutoff = {(demoTransitH / 24 + 1).toFixed(1)} d ({demoTransitH} h transit + 1.0 d
                    margin)
                  </div>
                </div>

                {/* Transit Hours Interactive Selector */}
                <div className="flex items-center gap-1.5" role="group" aria-label="Transit hours">
                  {[18, 36, 48].map((hrs) => {
                    const active = demoTransitH === hrs;
                    return (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setDemoTransitH(hrs)}
                        aria-pressed={active}
                        className={`inline-flex h-11 min-h-[44px] cursor-pointer items-center rounded-lg px-3.5 font-display tabular-nums text-xs font-bold transition ${active
                          ? "bg-[#0369A1] text-white"
                          : "border border-[#0F2942]/20 bg-white text-[#0F2942] hover:border-[#0F2942]"
                          }`}
                      >
                        {hrs} h
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="divide-y divide-[#0F2942]/12">
                {QUEUE_LOTS.map((lot, idx) => {
                  const status = classifyLot(lot.remainingDays, demoTransitH, lot.held);
                  return (
                    <div
                      key={lot.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#0F2942] font-display tabular-nums text-xs font-bold text-white">
                          #{idx + 1}
                        </span>
                        <div>
                          <div className="font-display text-sm font-bold text-[#0F2942]">
                            {lot.id} · {lot.crop}
                          </div>
                          <div className="tabular-nums text-xs text-[#0F2942]/75">
                            {lot.room} · {lot.mass} · {lot.value}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-display tabular-nums text-base font-bold text-[#0F2942]">
                          {lot.remainingDays.toFixed(1)} d
                        </span>
                        <StatusBadge
                          tone={status.tone}
                          className={status.tone === "primary" ? "!bg-[#0369A1]" : ""}
                        >
                          {status.label}
                        </StatusBadge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Interactive /orders Approval & Lot Control Preview */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#0F2942]/20 bg-[#F3F6FA] p-6 sm:p-8 lg:col-span-5">
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#0F2942]/12 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Truck className="h-5 w-5 text-[#0369A1]" />
                    <span className="font-display text-lg font-bold text-[#0F2942]">
                      Order ORD-0007
                    </span>
                  </div>
                  <StatusBadge
                    tone={demoOrderApproved ? "primary" : "navy"}
                    className={demoOrderApproved ? "!bg-[#0369A1]" : ""}
                  >
                    {demoOrderApproved ? "APPROVED" : "PENDING"}
                  </StatusBadge>
                </div>

                <dl className="divide-y divide-[#0F2942]/10 text-sm">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#0F2942]/75">Assigned Lot</dt>
                    <dd className="font-display tabular-nums font-bold text-[#0F2942]">
                      LOT-103 (Tomatoes)
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#0F2942]/75">Buyer / Truck</dt>
                    <dd className="tabular-nums font-semibold text-[#0F2942]">
                      Buyer B-03 · Truck T-01
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#0F2942]/75">Transit Window</dt>
                    <dd className="tabular-nums font-semibold text-[#0369A1]">
                      {demoTransitH} h scheduled
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-[#0F2942]/12 pt-4 text-xs leading-relaxed text-[#0F2942]/85">
                  {demoOrderApproved ? (
                    <span className="flex items-center gap-2 font-semibold text-[#0369A1]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Dispatch approved by Manager — loading record confirmed for Truck T-01.
                    </span>
                  ) : (
                    <span className="flex items-center gap-2 font-medium text-[#0F2942]/80">
                      <Lock className="h-4 w-4 shrink-0 text-[#0F2942]" />
                      Pending proposals move no inventory until a supervisor approves dispatch.
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <PrimaryButton
                  onClick={() => setDemoOrderApproved((prev) => !prev)}
                  className="flex-1"
                >
                  {demoOrderApproved ? "Reset Order State" : "Approve Dispatch"}
                </PrimaryButton>
                <Link to="/orders" className={BTN_OUTLINE}>
                  <PauseCircle className="h-4 w-4" />
                  Orders Page
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* LARGE MULTI-COLUMN EDITORIAL FOOTER + SOCIAL MEDIA LINKS            */}
      {/* =================================================================== */}
      <footer className="bg-[#0F2942] text-white">
        <div className="mx-auto max-w-7xl px-6 py-16 sm:px-10">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/15 pb-12">
            <div>
              <div className="font-display text-5xl font-bold tracking-[-0.04em] text-white sm:text-7xl lg:text-8xl">
                SmartStock Agro
              </div>
              <p className="mt-4 max-w-[60ch] text-base text-white/80 [text-wrap:pretty]">
                The Refrigerated Ledger for multi-chamber agricultural cold stores — continuous Q10
                shelf-life tracking, spatial chamber heatmaps, and dynamic FEFO dispatch control.
              </p>
            </div>

            {/* Social Media Links */}
            <div className="flex flex-wrap items-center gap-2.5" aria-label="Social media">
              {SOCIAL_LINKS.map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition hover:border-[#0284C7] hover:bg-[#0369A1]"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                );
              })}
            </div>
          </div>

          <div className="grid gap-10 py-12 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="font-display text-lg font-bold text-white">
                Shift-Floor Dispatch Briefing
              </div>
              <p className="max-w-[45ch] text-sm text-white/80">
                Receive crop thermal calibration updates, packhouse UI notes, and release digests.
              </p>
              <FooterEmailForm />
            </div>

            <div className="grid gap-8 sm:grid-cols-3 lg:col-span-7">
              {FOOTER_LINK_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-white/75">
                    {group.heading}
                  </div>
                  <ul className="space-y-1.5">
                    {group.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          to={link.to}
                          className="inline-flex min-h-[36px] items-center text-sm text-white/90 transition hover:text-[#7DD3FC]"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-white/75">
            <span className="tabular-nums">
              SmartStock Agro · Cold-Chain Operations · 3 Chambers · 72 Bays
            </span>
            <span>Decision support only · No hardware actuation</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
