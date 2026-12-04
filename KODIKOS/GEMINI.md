# Frontend Development Guidelines (React + Vite + Tailwind CSS)

## 1. Tech Stack & Packages
- **Core:** React + Vite + Tailwind CSS.
- **Dependencies:** You are encouraged to install any helpful packages as needed (e.g., `react-router-dom`, `lucide-react`, `axios`, `clsx`, `tailwind-merge`, etc.) to move fast and keep the UI polished.
- Use `.env` (and keep a `.env.example` updated) for configuration such as `VITE_API_BASE_URL`.

## 2. Folder Structure
Keep `src/` strictly organized by responsibility—never put API calls, business logic, and large UI markup all in one file:

```text
src/
├── api/            # HTTP client setup & endpoint functions (one file per domain, e.g., auth.js, users.js)
├── assets/         # Static images, icons, fonts
├── components/     # Reusable UI components
│   ├── ui/         # Generic primitives (Button, Input, Modal, Card, Spinner)
│   └── layout/     # App shell (Navbar, Sidebar, Footer, PageContainer)
├── context/        # React Context providers for global state (e.g., AuthContext)
├── hooks/          # Custom hooks (e.g., useAuth, useFetchData) bridging UI and api/
├── mocks/          # Mock data matching expected backend JSON shapes (for pre-backend UI work)
├── pages/          # Route-level page components (compose components + hooks)
├── utils/          # Pure helpers, formatters, constants, validators
├── App.jsx         # Router and top-level providers
└── main.jsx        # Entry point
```

## 3. Architecture & Backend Integration Rules
- **Centralized API Layer (`src/api/`):**
  - Create a single configured client (`src/api/client.js`) that reads `import.meta.env.VITE_API_BASE_URL`, sets default headers, attaches auth tokens if present, and normalizes errors.
  - **Never** call `fetch()` or `axios` directly inside `pages/` or `components/`. Always go through `src/api/<domain>.js` (and optionally a custom hook in `src/hooks/`).
- **Mock-First, Easy Swap:**
  - If the backend endpoint isn't ready yet, return mock data from `src/mocks/` inside the `src/api/` functions (with a `USE_MOCK` flag or fallback) so the UI works end-to-end and can be switched to the live backend by changing one file.
- **UI States:**
  - Every data-driven view must cleanly handle **loading**, **error**, and **empty** states.

## 4. Code Quality & Styling
- Keep components small and focused; extract repeated UI patterns into `src/components/ui/`.
- Use Tailwind CSS utility classes consistently and ensure layouts are responsive.
- After making changes, verify there are no syntax/import/build errors (e.g., `npm run build` or lint checks).
- Follow any additional feature or design instructions I provide in chat on top of these defaults.
