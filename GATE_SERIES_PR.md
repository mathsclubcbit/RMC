# Pull Request: GATE Series Registration, Coordinator Dashboard, Daily 5+5 Engine & Events Listing

## Summary
Introduces the **GATE Series** (`16 Dec – 3 Feb`, 50 days of daily GATE preparation) across the RMC platform:
- **Google-Authenticated Registration** (`/gate-series/register`)
- **Restricted Coordinator Dashboard** (`/gate-series/coordinator`) with manual & JSON bulk question dumping, 1-click Daily 5+5 publisher, and 3 Mock Tests manager
- **Participant Series Hub** (`/gate-series`) with top paper switcher, transparent scorecard + streak bonus breakdown, today's 10 questions (5 General + 5 Paper-Specific), 3 Mock Tests, and Leaderboard
- **Events Page Integration** (`/events`) featuring the official GATE Series banner (`public/assets/events/gate-series-banner.jpg`)

---

## Key Changes

### 1. Database Migrations (`supabase/migrations/`)
- **[`035_gate_series_registrations.sql`](file:///c:/projects/RMC/supabase/migrations/035_gate_series_registrations.sql)**: Stores Google-verified registrations (`email`, `name`, `roll_no`, `college`, `preferred_paper`).
- **[`036_gate_series_engine.sql`](file:///c:/projects/RMC/supabase/migrations/036_gate_series_engine.sql)**: Creates `gate_series_question_bank`, `gate_series_daily_sets`, `gate_series_daily_submissions`, `gate_series_mocks` (seeded with Mock Test 1–3), `gate_series_mock_questions`, `gate_series_mock_attempts`, and `gate_series_participant_stats`.

### 2. Modular Core Engine (`src/lib/gate-series/`)
- **[`constants.ts`](file:///c:/projects/RMC/src/lib/gate-series/constants.ts)**: All 9 GATE papers (`CS`, `DA`, `MA`, `EC`, `EE`, `ME`, `CE`, `IN`, `ST`), `normalizePaperCode()`, and scoring rules.
- **[`auth.ts`](file:///c:/projects/RMC/src/lib/gate-series/auth.ts)**: `gate_coordinator_token` JWT authentication (`GATE_COORDINATOR_PASSWORD` / `ADMIN_PASSWORD` fallback).
- **[`question-validator.ts`](file:///c:/projects/RMC/src/lib/gate-series/question-validator.ts)**: Validates manual & bulk JSON questions (`question`, `subject`, `options`, `correct_option`, `solution`, optional `category`).
- **[`daily-fetcher.ts`](file:///c:/projects/RMC/src/lib/gate-series/daily-fetcher.ts)**: Modular 1-click daily 5+5 auto-fetcher (`5 GENERAL` + `5 per paper`, prioritizing unused questions).

### 3. API Routes (`src/app/api/gate-series/`)
- **Registration**: `GET/POST /api/gate-series/register`
- **Coordinator**: `POST /coordinator/login`, `POST /coordinator/logout`, `GET /coordinator/stats`, `GET/POST/DELETE /coordinator/questions`, `GET/POST /coordinator/daily`, `GET/POST /coordinator/mocks`
- **Participant**: `GET /feed`, `POST /daily/submit`, `GET /mocks/[mockId]`, `POST /mocks/[mockId]/submit`, `GET /leaderboard`

### 4. Responsive UI, Banner & Events Integration
- **Banner**: Added [`gate-series-banner.jpg`](file:///c:/projects/RMC/public/assets/events/gate-series-banner.jpg) on `/events`, `/gate-series/register`, and `/gate-series`.
- **Events Listing**: Updated [`events/page.jsx`](file:///c:/projects/RMC/src/app/events/page.jsx), [`EventsClient.jsx`](file:///c:/projects/RMC/src/app/events/EventsClient.jsx), and [`HolographicCard.jsx`](file:///c:/projects/RMC/src/components/events/HolographicCard.jsx) to display **GATE Series** with direct registration link (`/gate-series/register`) and `gate series` filter category.
- **Layout Fix**: Added `w-full flex-1` to `#main-content` in [`layout.jsx`](file:///c:/projects/RMC/src/app/layout.jsx) and excluded `/gate-series/coordinator` from the public header in [`ConditionalShell.jsx`](file:///c:/projects/RMC/src/components/layout/ConditionalShell.jsx), with mobile-first responsive cards/tables across all GATE Series pages.

---

## Setup Required in Supabase & Vercel
1. Run [`035_gate_series_registrations.sql`](file:///c:/projects/RMC/supabase/migrations/035_gate_series_registrations.sql) and [`036_gate_series_engine.sql`](file:///c:/projects/RMC/supabase/migrations/036_gate_series_engine.sql) in **Supabase Dashboard → SQL Editor**.
2. Optionally set `GATE_COORDINATOR_PASSWORD` in `.env.local` and Vercel (defaults to `ADMIN_PASSWORD` if omitted).

---

## Verification
- `npx vitest run src/__tests__/gate-series-register.test.ts src/__tests__/gate-series-engine.test.ts` → **2 test files passed, 7/7 tests passed**
- `npx tsc --noEmit` → **0 errors**
- `npx eslint src/lib/gate-series src/app/gate-series src/app/api/gate-series src/app/events src/components/events/HolographicCard.jsx src/app/layout.jsx src/components/layout/ConditionalShell.jsx` → **0 errors**
