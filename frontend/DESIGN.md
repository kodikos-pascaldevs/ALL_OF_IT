---
name: SmartStock Agro
description: High-contrast two-hue cold-chain operations and Q10 shelf-life ledger.
colors:
  cryo-cerulean: "#0284c7"
  cerulean-deep: "#0369a1"
  polar-abyss: "#0f2942"
  pure-frost: "#ffffff"
  glacial-mist: "#f3f6fa"
  frost-rail: "#e9eff6"
  ice-card-tint: "#f4f7fb"
  slate-frost: "#e2e8f0"
  track-mist: "#dce5f0"
typography:
  display:
    fontFamily: "\"Plus Jakarta Sans\", \"IBM Plex Sans\", sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "\"Plus Jakarta Sans\", \"IBM Plex Sans\", sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "\"Plus Jakarta Sans\", \"IBM Plex Sans\", sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "\"IBM Plex Sans\", system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "\"IBM Plex Sans\", system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: "0.025em"
rounded:
  tile: "3px"
  badge: "6px"
  field: "8px"
  card: "12px"
  box: "14px"
  surface: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.cryo-cerulean}"
    textColor: "{colors.pure-frost}"
    rounded: "{rounded.field}"
    padding: "0 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.cerulean-deep}"
  button-outline:
    backgroundColor: "{colors.pure-frost}"
    textColor: "{colors.polar-abyss}"
    rounded: "{rounded.field}"
    padding: "0 16px"
    height: "44px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.polar-abyss}"
    rounded: "{rounded.field}"
    padding: "0 8px"
    height: "36px"
  card:
    backgroundColor: "{colors.pure-frost}"
    textColor: "{colors.polar-abyss}"
    rounded: "{rounded.surface}"
    padding: "24px"
  kpi-card:
    backgroundColor: "{colors.pure-frost}"
    textColor: "{colors.polar-abyss}"
    rounded: "{rounded.card}"
    padding: "16px 20px"
  input:
    backgroundColor: "{colors.glacial-mist}"
    textColor: "{colors.polar-abyss}"
    rounded: "{rounded.field}"
    padding: "0 12px"
    height: "44px"
  badge-primary:
    backgroundColor: "{colors.cryo-cerulean}"
    textColor: "{colors.pure-frost}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  badge-navy:
    backgroundColor: "{colors.polar-abyss}"
    textColor: "{colors.pure-frost}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  badge-subtle:
    backgroundColor: "{colors.glacial-mist}"
    textColor: "{colors.polar-abyss}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  badge-held:
    backgroundColor: "{colors.pure-frost}"
    textColor: "{colors.polar-abyss}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.pure-frost}"
    rounded: "{rounded.field}"
    padding: "10px 14px"
    height: "44px"
  nav-item-active:
    backgroundColor: "{colors.cryo-cerulean}"
    textColor: "{colors.pure-frost}"
    rounded: "{rounded.field}"
    padding: "10px 14px"
    height: "44px"
---

# Design System: SmartStock Agro

## Overview

**Creative North Star: "The Refrigerated Ledger"**

SmartStock Agro is an industrial, utilitarian cold-chain control surface designed for rapid operational clarity under shift pressure. Every chamber reading, Q10 shelf-life deduction, and SHA-256 loading certificate is laid out like an audited manifest: crisp hairline borders, unornamented flat planes, and strict two-hue encoding keep operators focused on what needs immediate cooling inspection or FEFO dispatch.

Rather than relying on conventional warehouse traffic-light alarms, the interface strips visual noise down to a single chromatic signal over deep maritime ink and cool ice-tinted surfaces. It explicitly rejects soft pastels, multi-hue alarm palettes, playful excessive rounding, ambient glassmorphism, and decorative gradients.

**Key Characteristics:**
- **Industrial & utilitarian clarity:** Dense telemetry tables, 24-slot spatial matrices, and high-contrast numeric KPIs built for fast scanning on desktops and warehouse tablets.
- **Strict two-hue discipline:** Cryo Cerulean carries every active signal, chart series, and primary action; Polar Abyss Navy carries structure, dark ink, and secondary warnings.
- **Operational speed first:** Generous 44px touch targets, unmistakable selection rings, and column-aligned tabular numerals eliminate misclicks and reading hesitation.
- **Flat architectural surfaces:** Depth comes from cool tonal stepping and 1px hairline borders rather than heavy shadows or gradients.

## Colors

The palette pairs a single high-visibility cyan-blue signal with deep maritime navy ink and cool ice-tinted neutral planes.

### Primary
- **Cryo Cerulean** (`#0284c7`): Primary CTAs, active navigation state, Q10 remaining-life bars, temperature telemetry line series, critical/expired actionable badges, active selection borders, and text selection highlight.
- **Cerulean Deep** (`#0369a1`): Hover and pressed feedback state for primary buttons and clickable cerulean controls.

### Neutral
- **Polar Abyss Navy** (`#0f2942`): Persistent sidebar background, primary headings and body ink, warning/stale/held-contrast badges, temperature excursion loss bars, modal scrim tint (at 45% opacity), and hairline structural borders (at 8%–30% opacity).
- **Pure Frost** (`#ffffff`): Elevated card, KPI tile, data table, modal dialog, and tooltip surfaces, plus foreground ink on dark navy or cerulean fills.
- **Glacial Mist** (`#f3f6fa`): Global application canvas, table header rows, form field wells, empty chamber slot tiles, subtle badges, and the `BrandMark` container frame.
- **Frost Rail** (`#e9eff6`): Full-height muted left chamber-selector rail in the Cold Rooms split view.
- **Ice Card Tint** (`#f4f7fb` at 70% opacity): Resting surface fill for unselected room cards inside the Frost Rail.
- **Slate Frost** (`#e2e8f0`): Base structural divider token (`--color-base-300`) and subtle neutral separator.
- **Track Mist** (`#dce5f0`): Background track fill for chamber occupancy `<progress>` bars.

### Named Rules
**The Strict Two-Hue Rule.** Every semantic state, chart segment, and badge resolves strictly to Cryo Cerulean, Polar Abyss Navy, Pure Frost, or their calibrated alpha steps—never introduce red, green, yellow, or amber traffic-light hues.

**The Flat-Surface Rule.** Never apply linear or radial gradients to cards, buttons, bars, or backgrounds; visual separation relies exclusively on solid fills and 1px hairline borders.

## Typography

**Display Font:** Plus Jakarta Sans (with IBM Plex Sans and sans-serif fallback)
**Body Font:** IBM Plex Sans (with system-ui, -apple-system, and sans-serif fallback)

**Character:** Geometric display headlines give cold-chain metrics and chamber temperatures crisp architectural weight, while IBM Plex Sans keeps dense tables, timestamps, and Q10 calculations effortless to scan.

### Hierarchy
- **Display** (700, 30px / `1.875rem` desktop, 1.2 line-height, `-0.02em` tracking): Primary page titles (`PageHeader` large size and landing hero up to 36px).
- **Headline** (700, 24px / `1.5rem`, 1.25 line-height, `-0.02em` tracking): Modal dialog headers, `KpiCard` primary figures, and chamber temperature readouts.
- **Title** (700, 18px–20px / `1.125rem`–`1.25rem`, 1.3 line-height, `-0.02em` tracking): Section titles, card headings, room names, and sidebar brand wordmark.
- **Body** (400–600, 14px–16px / `0.875rem`–`1rem`, 1.5 line-height): Lead subtitles (`16px` at 75% Polar Abyss) and standard table cells, form inputs, and operational copy (`14px`).
- **Label** (600–700, 12px / `0.75rem`, 1.33 line-height, `0.025em` tracking, uppercase on table headers): Table column headers, `StatusBadge` pills, form field labels, and helper captions (with `10px`–`11px` micro-labels reserved for chart axis ticks and inline metadata).

### Named Rules
**The Ledger Numerals Rule.** Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to every temperature, weight (`kg`), volume (`m³`), currency (`DZD`), rank index, remaining-day value, and timestamp so numbers align cleanly across rows.

## Layout

Dashboard routes sit inside a persistent two-region shell (`DashboardLayout`): a fixed `256px` (`w-64`) Polar Abyss Navy left sidebar on viewports `>= 768px` (collapsing to a horizontal scrollable top bar below `768px`) paired with a scrollable Glacial Mist main canvas. Standard pages center content inside a `1152px` (`max-w-6xl`) container with `16px` horizontal padding on mobile (`32px` from `640px` upward) and `20px`–`24px` vertical spacing between sections.

The Cold Rooms workspace (`/rooms`) breaks out of the centered container into an edge-to-edge master-detail split: a `384px` (`lg:w-96`) Frost Rail chamber list on the left and a fluid right-hand inspection pane (`20px`–`24px` padding) housing the 24-slot matrix and temperature history. The Operations Dashboard pairs a 4-column `KpiCard` strip with a fluid main chart column and a `320px`–`340px` right alert/ship-priority rail above `1024px`.

### Named Rules
**The 44px Touch-Floor Rule.** Primary navigation links, form inputs, selects, and primary page CTAs maintain a minimum `44px` height (`h-11` / `min-h-[44px]`) for reliable tablet and control-desk operation, reserving compact `28px`–`32px` triggers (`btn-xs`) strictly for dense inline table row actions.

## Elevation & Depth

Surfaces are **flat-by-default with hairline borders**: depth across the page relies on cool tonal contrast (`#f3f6fa` canvas → `#e9eff6` rail → `#ffffff` cards) and `1px` Polar Abyss hairline borders (`15%`–`20%` opacity), keeping resting tables and KPI cards completely shadow-free. Structural shadows appear strictly to signal active selection or z-axis interruption.

### Shadow Vocabulary
- **Active Selection Lift** (`box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05)` paired with `border-[#0284c7]/60` and `ring-1 ring-[#0284c7]/20`): Applied to the selected room card in `RoomGridMatrix` and hovered quick-route cards on the landing page.
- **Floating Overlay** (`box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)`): Applied to floating action buttons, slot hover tooltips, and the bottom-right offline dataset toast.
- **Modal Scrim & Dialog** (`box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)` over a `45%` Polar Abyss `1px`-blurred backdrop): Reserved for blocking modal dialogs (`LotIntakeModal`, `Propose order`) and high-priority error alerts.

### Named Rules
**The Flat-By-Default Rule.** Resting cards, data tables, and chart containers carry zero drop shadow; never add decorative elevation to static content panels.

## Shapes

The form language uses crisp rectilinear geometry whose corner radius scales strictly with container size:
- **Micro-tiles (`3px`):** 24-slot chamber heatmap squares.
- **Inline badges & mark (`6px`):** Queue rank indices, stacked bar tracks, and the `BrandMark` 3x3 cold-grid emblem.
- **Interactive controls (`8px`):** Inputs, selects, primary/outline buttons, and sidebar navigation items (`--radius-field` / `--radius-selector`).
- **Secondary containers (`12px`):** `KpiCard` tiles, room selector cards, alert cards, temperature chart wells, and status toasts.
- **Primary surfaces (`16px`):** Major dashboard panels, data table wrappers, and modal dialogs (`--radius-box` at `14px` for DaisyUI defaults, `16px` via `rounded-2xl` on structural shells).
- **Telemetry pills (`9999px`):** `StatusBadge` pills, sidebar count indicators, and floating action buttons.

## Components

Utilitarian and deliberate — dense data containers paired with high-contrast action controls and unmistakable focus/selection rings.

### Buttons
- **Shape:** Crisp rounded rectangle (`8px` radius), `44px` standard height (`36px` for compact header triggers, `28px`–`32px` for inline table actions), `9999px` pill for floating action buttons.
- **Primary:** Solid Cryo Cerulean (`#0284c7`) fill with Pure Frost (`#ffffff`) bold label (`14px`, `font-semibold`).
- **Hover / Focus:** Transitions (`150ms`) to Cerulean Deep (`#0369a1`) on primary actions; outline buttons darken their hairline border (`25%`–`30%` Polar Abyss).
- **Secondary / Ghost:** Outline buttons use Pure Frost (`#ffffff`) fill with `1px` Polar Abyss (`25%`–`30%` opacity) border and Polar Abyss text; dismiss/close triggers use transparent ghost styling (`text-[#0f2942]/70`).

### Chips
- **Style:** Pill-shaped `StatusBadge` (`9999px` radius, `2px 10px` padding, `12px` semibold text, `whitespace-nowrap`) with four strict two-hue variants: `primary` (Cryo Cerulean fill, Pure Frost text for `CRITICAL`/`APPROVED`), `navy` (Polar Abyss fill, Pure Frost text for `WARNING`/`PENDING`/`STALE`), `subtle` (Glacial Mist fill, `1px` 20% Polar Abyss border, Polar Abyss text for `OK`/`REJECTED`), and `held` (Pure Frost fill, `1px` 50% Polar Abyss border, Polar Abyss text for `HELD`).

### Cards / Containers
- **Corner Style:** `12px` radius on `KpiCard`, room cards, and alert cards; `16px` radius on major data tables, chart panels, and modals.
- **Background:** Pure Frost (`#ffffff`) over Glacial Mist (`#f3f6fa`), with unselected room cards softened to Ice Card Tint (`#f4f7fb` at 70% opacity).
- **Shadow Strategy:** Flat by default; `Active Selection Lift` (`shadow-sm` + `1px` Cryo Cerulean ring) on selected room cards.
- **Border:** `1px` solid Polar Abyss at `15%` opacity (`border-[#0f2942]/15`), tightening to `60%` Cryo Cerulean when selected.
- **Internal Padding:** `16px 20px` (`px-5 py-4`) on `KpiCard`; `20px`–`24px` (`p-5` / `p-6`) on standard panels and modals.

### Inputs / Fields
- **Style:** `44px` height, `8px` radius, Glacial Mist (`#f3f6fa`) or Pure Frost (`#ffffff`) background, `1px` Polar Abyss (`25%` opacity) stroke, `14px` body text.
- **Focus:** High-contrast outline/ring shift anchoring the field without soft ambient glow.
- **Error / Disabled:** Validation errors surface in a `2px` Polar Abyss-bordered Glacial Mist banner (`border-2 border-[#0f2942] bg-[#f3f6fa]`); disabled actions drop opacity and block pointer events.

### Navigation
- **Style:** Full-height Polar Abyss Navy (`#0f2942`) sidebar (`256px` wide on desktop, horizontal scrollable header bar on mobile) anchored by the `36px` `BrandMark` grid emblem, `44px`-tall nav items (`14px` semibold) shifting from `80%` white to solid Cryo Cerulean (`#0284c7`) when active, `9999px` Pure Frost count pills, and a bottom translucent status card (`bg-white/8 border-white/15`) displaying telemetry source, role, and seed.

### Signature Components
- **24-Slot Chamber Heatmap (`RoomGridMatrix`):** A responsive `8` → `12` → `24`-column grid of `3px`-radius square slot tiles encoding lot state exclusively through Cryo Cerulean and Polar Abyss opacity steps (`OK` at 25% cerulean, `WARNING` at 60% cerulean, `CRITICAL` at 100% cerulean, `EXPIRED` in solid Polar Abyss, `HELD` in Pure Frost with 50% navy stroke, `EMPTY` in Glacial Mist).
- **Q10 Loss Breakdown Bar (`ShelfLifeBreakdownChart`):** Horizontal `20px`-tall stacked bars comparing remaining safe life (`#0284c7`) against temperature excursion (`#0f2942`), storage (`#0f2942` at 45%), and quality/delay (`#0f2942` at 15%) losses, bisected by a dashed Cryo Cerulean transit cutoff marker.

## Do's and Don'ts

### Do:
- **Do** enforce **The Strict Two-Hue Rule** across every new chart, badge, and alert state—map severity to Cryo Cerulean (`#0284c7`), Polar Abyss Navy (`#0f2942`), and their alpha tints.
- **Do** apply `tabular-nums` on every numeric readout, weight, volume, currency, rank, and timestamp (**The Ledger Numerals Rule**).
- **Do** keep primary interactive controls (buttons, inputs, selects, nav items) at or above `44px` height (**The 44px Touch-Floor Rule**).
- **Do** separate surfaces with `1px` Polar Abyss hairline borders (`8%`–`20%` opacity) and cool Glacial Mist / Frost Rail tonal contrast (**The Flat-By-Default Rule**).

### Don't:
- **Don't** introduce red, green, amber, or rainbow traffic-light status colors anywhere in the UI.
- **Don't** use linear gradients, ambient drop shadows on resting cards, or translucent glassmorphism overlays (**The Flat-Surface Rule**).
- **Don't** replace hairline borders with heavy shadows or drop below `12px` labels for table headers and operational badges.
