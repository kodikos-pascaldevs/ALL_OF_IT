# SmartStock / IceHold Frontend Design System Reference

> Audited from the existing React + Vite + Tailwind CSS v4 + DaisyUI v5 codebase (`icehold-frontend`).
> All new UI components (including `src/pages/LandingPage.jsx` and future Figma-to-React implementations) must adhere to these tokens, typography, and component patterns.

---

## 1. Tech Stack & Styling Setup

- **Framework:** React `^18.3.1` + React Router `^7.18.7` + Vite `^6.0.3`
- **Styling:** Tailwind CSS `^4.0.0` via `@tailwindcss/vite` (CSS-first configuration in `src/index.css`; no `tailwind.config.*` file)
- **Component Library:** DaisyUI `^5.0.0` with custom light theme `icehold` (`<html lang="en" data-theme="icehold">`)
- **Icon Library:** `lucide-react` `^0.468.0`
- **Assets Directory:** `src/assets/` does not exist yet; create `src/assets/` when exporting new static SVG/raster assets from Figma.
- **UI Primitives Directory:** `src/components/ui/` does not exist yet; currently UI primitives use DaisyUI classes + Tailwind utilities directly. Reusable shared primitives should be extracted into `src/components/ui/`.

---

## 2. Brand & Color Palette

The application enforces a **high-contrast two-hue palette** (Deep Navy + Ice Blue) over crisp white and cool ice-tinted neutral surfaces. **No gradients are used**, and semantic status states (success, warning, error) deliberately map onto shades/alphas of Navy and Ice Blue rather than introducing off-brand colors.

### Core Brand & Theme Tokens (`src/index.css` — DaisyUI `icehold` theme)

| Token / Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--color-primary` / `--color-accent` / `--color-info` / `--color-success` | `#0284C7` | Primary CTAs, active nav item, chart primary series, highlights, focus/active accents, `::selection` background |
| `--color-primary-content` | `#FFFFFF` | Text/icons on `#0284C7` surfaces |
| `--color-secondary` / `--color-neutral` / `--color-base-content` / `--color-warning` / `--color-error` | `#0F2942` | Primary dark ink, sidebar background, primary headings, high-contrast badges, modal backdrop tint (`#0F2942/45`) |
| `--color-secondary-content` | `#FFFFFF` | Text/icons on `#0F2942` surfaces |
| `--color-base-100` | `#FFFFFF` | Card, modal, table, and stat container surfaces |
| `--color-base-200` | `#F3F6FA` | Global page canvas (`body`), table headers, nested summary wells, input fills, empty slot tiles |
| `--color-base-300` | `#E2E8F0` | Base border/divider neutral |

### Extended Surface & Opacity Scale (Observed in `src/components/` & `src/pages/`)

| Token / Class | Value | Usage |
| :--- | :--- | :--- |
| Muted rail surface | `#E9EFF6` | Left room-list rail background (`RoomGridMatrix.jsx`) |
| Subtle card tint | `#F4F7FB/70` | Unselected room card background |
| Progress track | `#DCE5F0` | Occupancy `<progress>` track fill |
| Text secondary | `#0F2942/75` – `#0F2942/85` | Subtitles, descriptions, table cell metadata |
| Text muted | `#0F2942/60` – `#0F2942/70` | Axis ticks, footer source text, helper captions |
| Borders & dividers | `#0F2942/10` – `#0F2942/20` | Card borders (`border-[#0F2942]/15`), table row dividers (`border-[#0F2942]/10`) |
| Control borders | `#0F2942/25` – `#0F2942/30` | Input borders, outline button borders |
| Active selection ring | `border-[#0284C7]/60 ring-1 ring-[#0284C7]/20` | Selected room card |
| Dark surface muted text | `text-white/70` – `text-white/85` | Sidebar subtitle, inactive nav items (`text-white/80`), tooltip body |
| Dark surface hover | `hover:bg-white/10` | Sidebar inactive nav hover |
| Gradients | None | Flat architectural surfaces only |

### Status & Data Visualization Mapping

| State / Series | Background / Fill | Text | Border |
| :--- | :--- | :--- | :--- |
| `CRITICAL` / `EXPIRED` (actionable) / `APPROVED` | `#0284C7` | `#FFFFFF` | `#0284C7` |
| `WARNING` / `PENDING` / `STALE` / `EXPIRED` (tile) | `#0F2942` | `#FFFFFF` | `#0F2942` |
| `WARNING` (heatmap tile) | `#0284C7/60` | — | `#0284C7/70` |
| `OK` (heatmap tile) | `#0284C7/25` | — | `#0284C7/35` |
| `OK` / `REJECTED` (badge) | `#F3F6FA` | `#0F2942` | `#0F2942/20`–`30` |
| `HELD` | `#FFFFFF` | `#0F2942` | `#0F2942/50` |
| `EMPTY` (slot tile) | `#F3F6FA` | — | `#0F2942/15` |
| Q10 Loss Breakdown Bars | Remaining: `#0284C7` · Temp excursion: `#0F2942` · Storage: `#0F2942/45` · Quality & delay: `#0F2942/15` | — | — |

---

## 3. Typography Scale

Loaded via Google Fonts in `index.html`:

- **Display Font (`h1`, `h2`, `h3`, `.font-display`):** `"Plus Jakarta Sans", "IBM Plex Sans", sans-serif` (weights `600`, `700`, `800`; `letter-spacing: -0.02em`)
- **Body Font (`body`):** `"IBM Plex Sans", system-ui, -apple-system, sans-serif` (weights `400`, `500`, `600`, `700`; base `font-size: 16px`, `antialiased`)
- **Numeric Alignment:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) is mandatory on all temperatures, weights, volumes, currency (`DZD`), remaining days, ranks, and timestamps.

### Type Hierarchy

| Role | Classes | Size / Weight |
| :--- | :--- | :--- |
| Page Title (`H1`) | `font-display text-3xl font-bold text-[#0F2942]` | `30px` / `700` / `-0.02em` |
| Modal Title / KPI Value / Room Temp | `font-display text-2xl font-bold` | `24px` / `700` / `-0.02em` |
| Section / Lot Detail Title | `font-display text-xl font-bold` | `20px` / `700` |
| Card Heading / Brand Title | `font-display text-lg font-bold` | `18px` / `700` |
| Sub-section Heading | `font-display text-base font-bold` | `16px` / `700` |
| Page Lead / Subtitle | `text-base text-[#0F2942]/75` | `16px` / `400` |
| Standard Body / Table / Form Input | `text-sm` | `14px` / `400–600` |
| Table Headers | `text-xs uppercase tracking-wide text-[#0F2942]/75` | `12px` / `600–700` |
| Helper Text / Badges / Footers | `text-xs` | `12px` / `400–600` |
| Micro Labels / Chart Ticks | `text-[11px]` or `text-[10px]` | `11px` / `10px` |

---

## 4. Spacing, Radii, Shadows & Breakpoints

### Layout & Spacing Conventions
- **App Shell (`DashboardLayout.jsx`):**
  - Sidebar (`Sidebar.jsx`): `w-full md:w-64 md:h-screen bg-[#0F2942]`, internal padding `p-5`, nav gap `gap-1.5`, min nav item touch height `min-h-[44px]`.
  - Main content container: `mx-auto max-w-6xl space-y-5` (pages with `px-4 py-6 sm:px-8`).
  - Page vertical rhythm: `space-y-5` or `space-y-6`.
  - Card padding: `p-5` (standard cards) or `p-6` (detail panels & modals).
  - Form grid: `grid gap-4 sm:grid-cols-2` or `sm:grid-cols-3`, control height `h-11` (`44px`).

### Border Radius Tokens
- `--radius-box`: `0.875rem` (`14px`) for DaisyUI box primitives
- `--radius-field` / `--radius-selector`: `0.5rem` (`8px`) for inputs, selects, and selectors
- Tailwind radii in use:
  - `rounded-2xl` (`16px`): Major cards, data table containers, modal dialogs
  - `rounded-xl` (`12px`): Nested cards, KPI stat bar, alert cards, offline toast, inner chart wells
  - `rounded-lg` (`8px`): Nav items, alert banners, rank pills in Queue, legend/hover boxes
  - `rounded-md` (`6px`): Inline rank badges (`TodayPage`), bar tracks, SVG `BrandMark` outer frame
  - `rounded-[3px]` / `rounded-[2px]`: Room slot heatmap tiles
  - `rounded-full`: Floating action buttons (`h-12`), counter badges

### Shadows & Overlays
- **Cards & Tables:** Flat with `1px` border (`border border-[#0F2942]/15`), no drop shadow by default.
- **Active Card:** `shadow-sm` + `ring-1 ring-[#0284C7]/20`.
- **Floating Elements (FABs, Toasts, Tooltips):** `shadow-lg` (error toast uses `shadow-xl` + `border-2 border-[#0F2942]`).
- **Modals:** Backdrop `bg-[#0F2942]/45 backdrop-blur-[1px]`, dialog `shadow-xl`.

### Responsive Breakpoints
- Tailwind standard breakpoints: `sm` (`640px`), `md` (`768px`, sidebar flips from horizontal top bar to `w-64` left rail), `lg` (`1024px`, 2-column dashboard/rooms split & horizontal stats), `xl` (`1280px`, wider `360px` right rail on Today).

---

## 5. Existing Components & Brand Assets

### Brand Mark (`src/components/layout/Sidebar.jsx`)
- `BrandMark` inline SVG (`viewBox="0 0 36 36"`): `#F3F6FA` rounded square container (`rx="6"`), 8 `#0284C7` `6×6` cold-storage grid blocks, and 1 `#0F2942` top-right highlight block (`7×7`, `#F3F6FA` stroke).
- Brand title in sidebar: `SmartStock Agro` / `Cold-Chain Operations`. (Note: `<title>` in `index.html` and `package.json` refer to `IceHold` / `icehold-frontend`).

### Layout & Domain Components
- `src/components/layout/DashboardLayout.jsx` — Persistent sidebar shell, `max-w-6xl` outlet, footer slot, offline dataset toast.
- `src/components/layout/Sidebar.jsx` — `BrandMark` + primary navigation (`Dashboard`, `Rooms`, `Queue`, `Orders & Verify`) with count pills.
- `src/components/rooms/RoomGridMatrix.jsx` — Master-detail room selector rail + 24-slot heatmap matrix + hover tooltip.
- `src/components/rooms/RoomDetailsContent.jsx` — Responsive SVG `TemperatureLineChart` + excursion records table + room lots list.
- `src/components/rooms/LotIntakeModal.jsx` — Accessible modal form (`role="dialog"`, `aria-modal="true"`, Escape close, backdrop close).

### Existing Route Pages
- `src/pages/LandingPage.jsx` — Currently empty placeholder (`return <div />;`) mounted at `/` outside `DashboardLayout`.
- `src/pages/TodayPage.jsx` — 4-KPI `stats` strip, `ShelfLifeBreakdownChart`, `Needs attention`, `Next to ship`.
- `src/pages/RoomsPage.jsx` — `RoomGridMatrix` + floating `Lot intake` FAB + `LotIntakeModal`.
- `src/pages/RoomDetailPage.jsx`, `src/pages/QueuePage.jsx`, `src/pages/LotDetailPage.jsx`, `src/pages/CertificatePage.jsx`.

### DaisyUI Primitives Used
- Buttons: `btn btn-primary`, `btn btn-outline`, `btn btn-neutral`, `btn btn-ghost`, `btn-xs`, `btn-sm`
- Forms: `form-control`, `label-text`, `input input-bordered`, `select select-bordered`, `checkbox checkbox-primary`, `range range-primary`
- Data/Feedback: `stats` / `stat`, `table` / `table-sm`, `badge`, `progress progress-primary`, `join` / `join-item`
