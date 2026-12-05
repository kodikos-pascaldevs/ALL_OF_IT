# SmartStock Agro — Frontend

React + Vite single-page application (`icehold-frontend`) for monitoring cold-room telemetry, inspecting Q10 shelf-life breakdowns, prioritizing FEFO dispatch queues, and managing order approvals.

---

## Prerequisites

- **Node.js 18+**
- **npm** (bundled with Node.js)
- **Backend API** running on `http://localhost:8000` (see [../backend/README.md](../backend/README.md)) — *optional: if unreachable, the UI automatically enters read-only offline mode using [`src/offline/dataset.json`](./src/offline/dataset.json).*

---

## Setup & Installation

Run all commands from the `frontend/` directory.

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure API Base URL (Optional)

The API client in [`src/api/v1.js`](./src/api/v1.js) reads `VITE_API_BASE_URL` and defaults to `http://localhost:8000` if unset.

To point the frontend at a different backend host or port, create or update `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

> **Note:** `.env` files are gitignored. Trailing slashes or `/api` suffixes on `VITE_API_BASE_URL` are stripped automatically by `normalizeBaseUrl`.

### 3. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) (or `http://127.0.0.1:5173`) in your browser.

---

## Available Scripts

Defined in [`package.json`](./package.json):

| Script | Command | Description |
|---|---|---|
| Dev server | `npm run dev` | Start Vite HMR development server (default port `5173`) |
| Production build | `npm run build` | Bundle optimized static assets into `dist/` |
| Preview build | `npm run preview` | Serve the `dist/` production bundle locally |
| Unit tests | `npm test` | Run the Vitest test suite once (`vitest run`) |

---

## Testing & Verification

Run unit tests with:

```bash
npm test
```

Verify the production build compiles cleanly:

```bash
npm run build
```

Test suites live alongside the source modules:
- [`src/domain/shelfLife.test.js`](./src/domain/shelfLife.test.js) — Q10 temperature factor (`fTemp`), 5-component shelf-life breakdown (`computeBackendLifeComponents`), and FEFO urgency classification (`classifyStatus`).
- [`src/api/v1.test.js`](./src/api/v1.test.js) — API error extraction (`extractApiError`) and HTTP client route/payload contracts. *(Note: order and lot lifecycle client wrappers referenced by `v1.test.js` are pending alignment in `src/api/v1.js`.)*

---

## Tech Stack & Project Structure

- **Core:** React 18, Vite 6, React Router 7
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`), DaisyUI v5 (`icehold` theme), Lucide React icons
- **Data & Testing:** Axios, Vitest 5

```text
frontend/
├── index.html              HTML entry point and Google Fonts setup
├── package.json            Dependencies and npm scripts
├── vite.config.js          Vite + React + Tailwind v4 plugin configuration
├── DESIGN.md               Design system guidelines
├── PRODUCT.md              Product context and operating constraints
└── src/
    ├── main.jsx            React root + BrowserRouter mount
    ├── App.jsx             Application routes and layout wiring
    ├── index.css           Tailwind v4 & theme styles
    ├── api/                Axios client (v1.js) and contract tests (v1.test.js)
    ├── domain/             Shelf-life math & status policy (shelfLife.js, shelfLife.test.js)
    ├── hooks/              State & polling hook (useSmartStock.js)
    ├── offline/            Bundled fallback dataset (dataset.json)
    ├── components/         Layout shell, room matrix/modals, reusable UI primitives
    └── pages/              Landing, Dashboard, Rooms, RoomDetail, Queue, LotDetail, Certificate
```

---

## Application Routes

Configured in [`src/App.jsx`](./src/App.jsx):

| Route | Screen | Purpose |
|---|---|---|
| `/` | `LandingPage` | Overview & entry launchpad |
| `/dashboard` | `TodayPage` | Shelf-life countdown, value at risk, open alerts, quick lot intake |
| `/rooms` | `RoomsPage` | Live room telemetry, 24-slot matrix, readings chart |
| `/rooms/:roomId` | `RoomDetailPage` | Single cold-room inspection |
| `/queue` | `QueuePage` | Dynamic FEFO dispatch ranking and transit-cutoff filter |
| `/lots/:lotId` | `LotDetailPage` | 5-part Q10 breakdown, timeline, hold/release/write-off actions |
| `/orders` | `CertificatePage` | Dispatch order approvals and loading records (`/certificate` redirects here) |
