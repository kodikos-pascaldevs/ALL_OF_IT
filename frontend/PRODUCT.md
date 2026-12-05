# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are cold-storage facility operators, shift supervisors, and packhouse managers evaluating or launching SmartStock Agro to manage multi-chamber perishable inventory, monitor live chamber telemetry, prioritize dispatches, and issue verified loading manifests.

## Product Purpose

SmartStock Agro replaces reactive warehouse guesswork and static FIFO rotation with continuous Q10 biological shelf-life modeling, real-time chamber monitoring, dynamic FEFO dispatch ranking, and SHA-256 loading certificates for agricultural cold chains.

## Positioning

Unlike generic warehouse inventory tools or conventional traffic-light dashboards, SmartStock Agro couples 15-second chamber telemetry (temperature and relative humidity) directly to crop-specific Q10 shelf-life deductions, 24-slot spatial chamber heatmaps, transit-cutoff dispatch safety classification, and manager-approved SHA-256 loading certificates.

## Operating Context

- Multi-chamber agricultural cold storage (`Room 1` Citrus / Clementine 120 m³, `Room 2` Tomatoes / Greenhouse 90 m³, `Room 3` Potatoes / Ware 150 m³) operating under shift-floor tablets and control-desk displays.
- Live Wokwi ESP32/MQTT sensor cadence (`15s` expected interval) with automatic stale-sensor detection and pessimistic shelf-life penalties during temperature excursions.
- End-to-end operational routes inside the same web app: `/` (landing launchpad), `/dashboard` (Operations Dashboard), `/rooms` (24-slot Cold Rooms workspace), `/queue` (Dynamic FEFO Dispatch Queue), `/lots/:lotId` (lot audit & hold/release/write-off), and `/orders` (Orders & SHA-256 Loading Certificates).
- Economic value tracked in Algerian Dinar (`DZD`), mass in `kg`, volume in `m³`, and shelf-life in days (`remaining_days`).

## Capabilities and Constraints

- Dynamic Q10 shelf-life engine (`computeLifeComponents`) deducting intake quality loss, pre-arrival delay loss, elapsed storage days, and temperature excursion penalties.
- Transit-horizon classification (`OK`, `WARNING`, `CRITICAL`, `EXPIRED`, `HELD`) parametrized by transit duration (default `18h` cutoff + `1d` safety margin).
- Strict adherence to the existing **SmartStock Agro ("The Refrigerated Ledger")** visual system in `DESIGN.md`: two-hue Cryo Cerulean (`#0284c7`) and Polar Abyss Navy (`#0f2942`) over Pure Frost (`#ffffff`) and Glacial Mist (`#f3f6fa`), zero traffic-light colors, zero decorative gradients or shadows on resting cards, tabular numerals, and `44px` minimum interactive touch targets.
- Existing interactive operational routes (`/dashboard`, `/rooms`, `/queue`, `/lots/:lotId`, `/orders`) and domain logic must remain intact.

## Brand Commitments

- Brand name: **SmartStock Agro** ("Cold-Chain Operations").
- Existing `BrandMark` 3x3 grid emblem (`src/assets/brand-mark.svg`) and `DESIGN.md` design tokens are binding.

## Evidence on Hand

- Verified repository benchmark (`src/offline/dataset.json`, Seed `42`, Scenario `A`):
  - **Dynamic FEFO**: `6.4%` mean loss (`± 1.1%` 95% CI), `31 / 10 / 9` win/tie/lose vs baseline, `0.92` holdout pair accuracy.
  - **Static FEFO**: `9.2%` mean loss (`± 1.3%` 95% CI), `0.84` holdout pair accuracy.
  - **FIFO**: `14.6%` mean loss (`± 1.8%` 95% CI), `6 / 3 / 41` win/tie/lose, `0.61` holdout pair accuracy.
- Verified crop storage parameters (`src/offline/dataset.json`, FAO / MADR storage estimates):
  - Citrus / Clementine: `2.0–6.0°C`, `85–92% RH`, `21.0` base days, `Q10 = 2.1`, `420 kg/m³`.
  - Tomatoes / Greenhouse: `10.0–13.0°C`, `85–90% RH`, `14.0` base days, `Q10 = 2.4`, `380 kg/m³` (chilling-sensitive below `10°C`).
  - Potatoes / Ware: `4.0–7.0°C`, `88–95% RH`, `30.0` base days, `Q10 = 1.9`, `500 kg/m³`.
- No external customer testimonials or third-party facility logos exist in the repo; social proof must use verified benchmark and telemetry evidence labeled transparently without inventing customer quotes or company names.

## Product Principles

1. Lead with operational proof and biological physics, never unverified marketing hype.
2. Keep every metric, unit, and confidence interval transparent and ledger-aligned (`tabular-nums`).
3. Make the transition from the landing showcase (`/`) into live operations (`/dashboard`, `/rooms`, `/queue`, `/orders`) immediate and frictionless.
4. Preserve shift-floor legibility across desktop, tablet, and mobile viewports.

## Accessibility & Inclusion

- Minimum `44px` touch targets on all primary links, inputs, and CTAs; high contrast (`>= 4.5:1` body, `>= 3:1` display); full `prefers-reduced-motion` support so scroll-driven choreography remains readable and calm when reduced motion is requested.
