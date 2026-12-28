# MediInfo AI

A complete AI-powered medicine information mobile app built with Expo (React Native). Search any medicine by name or scan its packaging with the camera, get full AI-generated medicine details, disease guidance, side-by-side comparisons, and save favorites — all powered by Google Gemini.

## Run & Operate

- `pnpm --filter @workspace/mobile run dev` — run the Expo dev server
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks/schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (creates the `users`, `password_reset_tokens`, `user_data` tables)
- Required env (`artifacts/api-server/.env`, see `.env.example`):
  - `DATABASE_URL` — Postgres connection string (e.g. from [Neon](https://neon.tech): create a free project → Dashboard → Connect → copy the connection string)
  - `JWT_SECRET` — random secret for signing login sessions (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
  - `GEMINI_API_KEY` — Google Gemini API key for AI features
  - `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` — optional; without these, password-reset links are only logged to the server console instead of emailed (fine for development)
- Required env (`artifacts/mobile/.env`, see `.env.example`):
  - `EXPO_PUBLIC_DOMAIN` — host where `api-server` is running

First-time setup for accounts: create a Neon project, put its connection string in `DATABASE_URL`, then run `pnpm --filter @workspace/db run push` once to create the tables.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo SDK 54, expo-router (file-based), React Native 0.81
- API: Express 5 (Node.js backend in artifacts/api-server)
- AI: Google Gemini 2.5 Flash via REST API
- Storage: AsyncStorage (guest/local persistence) + PostgreSQL (synced account data)
- Camera/OCR: expo-image-picker + Gemini Vision
- DB: PostgreSQL (Neon) + Drizzle ORM — powers accounts and cross-device sync
- Auth: email + password, JWT sessions, bcryptjs password hashing, email-based password reset (nodemailer)
- Validation: Zod
- Build: esbuild (API server CJS bundle)

## Where things live

```
artifacts/mobile/          # Expo mobile app
  app/(tabs)/              # Tab screens: index, search, scan, compare, favorites, profile
  app/medicine/[name].tsx  # Medicine detail screen (stack)
  app/disease.tsx          # Disease search screen (stack)
  app/login.tsx, signup.tsx, forgot-password.tsx  # Auth screens
  components/              # Reusable UI components
  context/AppContext.tsx   # App-wide state (favorites, history, settings)
  context/AuthContext.tsx  # Login state + guest-data/account sync on login
  services/api.ts          # API calls to Express backend
  services/authApi.ts      # Signup/login/forgot-password calls
  services/syncApi.ts      # Generic per-user data sync (push/pull)
  services/storage.ts      # AsyncStorage helpers (mirror writes to sync when logged in)
  types/medicine.ts        # Shared TypeScript types
  constants/colors.ts      # Light + dark theme tokens
artifacts/api-server/      # Express API server
  src/services/gemini.ts   # Gemini REST API integration
  src/routes/medicine.ts   # /api/medicine/search|scan|compare
  src/routes/disease.ts    # /api/disease/search
  src/routes/auth.ts       # /api/auth/signup|login|me|forgot-password|reset-password
  src/routes/sync.ts       # /api/sync — generic per-user key/value data store
lib/db/src/schema/         # users, password_reset_tokens, user_data tables
lib/api-spec/openapi.yaml  # OpenAPI spec (source of truth)
```

## Architecture decisions

- **Gemini calls go through the backend** to keep the API key secret (never exposed in the Expo bundle).
- **AsyncStorage for all local persistence**: favorites, history, recently viewed, and user settings (dark mode, language). No backend DB needed for first build.
- **Frontend-first design**: all Gemini API responses are structured JSON — the backend parses and forwards them; the mobile client just renders.
- **Dark mode via `useColors()` hook**: reads `constants/colors.ts` light/dark palettes automatically based on device scheme.
- **expo-image-picker** captures base64 from the picker directly; falls back to FileReader on web.

## Accounts & Sync

- **Guest mode by default**: without an account, everything (favorites, history, reminders, cabinet, tracker, vitals, settings, notes) stays in local `AsyncStorage` only, exactly as before.
- **Login is email + password**, with a "Forgot password" flow that emails a reset link.
- **Sync is generic, not per-feature**: every local storage key is mirrored to a single `user_data` table (`{ userId, dataKey, dataValue }`) via `/api/sync/:key`. This means any current or future local storage key automatically becomes cross-device-syncable without new backend routes.
- **First login/signup on a device**: if the account has no synced data yet, the device's current guest data is uploaded (nothing is lost). If the account already has synced data (e.g. logging in on a second device), it's pulled down and overwrites local storage.
- **Logging out never deletes local data** — it just stops syncing; the guest data stays on the device.

## Product

Users can:
1. **Search** any medicine by name → full AI info (dosage, side effects, interactions, pregnancy, etc.)
2. **Scan** medicine packaging with camera → OCR + AI identification + full details
3. **Disease search** → symptom guidance, lifestyle advice, when to see a doctor (no prescription medicines)
4. **Compare** two medicines side by side in a structured table
5. **Save favorites** and view **search history** (synced to account when logged in)
6. **Set medicine reminders** with daily notifications
7. **Find nearby hospitals/pharmacies** via OpenStreetMap/Overpass
8. **Create an account** (email + password) to sync data across devices, or stay in guest mode
9. **Switch language** between English and Hindi for AI explanations
10. **Dark mode** support
11. **Pulse & Wellness** — measure heart rate via the phone camera (finger + flash), get an HRV-based calm score, and AI-generated wellness trend insights

## Pulse & Wellness feature

- **Heart rate**: place a fingertip over the rear camera + flash; the app samples the camera image ~7-8×/sec, tracks brightness changes in the red channel (this is how blood-flow-driven pulse is optically detected — the same principle behind clinical pulse oximeters), and detects beats via peak detection (`utils/pulseSignal.ts`).
- **HRV / Calm Score**: computed from the variability between detected beats (RMSSD) — a common, legitimate wellness metric, not a diagnosis.
- **What this is NOT**: not a substitute for a real BP monitor, glucometer, ECG, or any medical device. There is no reliable way to measure blood pressure or blood sugar from a phone alone — the app does not attempt this, to avoid giving people false confidence in dangerous numbers.
- **AI Insight** (`/api/wellness/insight`): sends recent pulse/HRV history (plus optional self-reported sleep/stress/activity) to Gemini for a short, non-diagnostic wellness summary and tips.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Gemini JSON parsing is optimistic — non-JSON model output returns a 500; acceptable for now but watch for prompt drift.
- expo-image-picker requires camera/photo library permissions declared in app.json (already configured).
- Set `EXPO_PUBLIC_DOMAIN` (e.g. in a `.env` file in `artifacts/mobile`) to point the app at your running API server; never hardcode domains in app code.
- All shadow style props use the old RN API — deprecation warnings appear on web (non-blocking).
- Password reset emails require `SMTP_*` env vars; without them the reset link is only logged server-side (useful for testing before an email provider is wired up).
- `pnpm --filter @workspace/db run push` must be run once against a fresh `DATABASE_URL` before signup/login will work (creates the `users`/`password_reset_tokens`/`user_data` tables).


## Mobile API and medicine image scanning setup

1. Copy `artifacts/mobile/.env.example` to `artifacts/mobile/.env`. Set `EXPO_PUBLIC_API_URL` to the API server address reachable from your phone (for example `http://192.168.1.25:5000`). Do not use `localhost` or a WSL/Docker-only IP from a physical Android phone.
2. Ensure the phone and computer are on the same Wi-Fi, allow inbound TCP port 5000 in Windows Firewall, and start the API server.
3. Copy `artifacts/api-server/.env.example` to `artifacts/api-server/.env` and restore your own `DATABASE_URL`, `JWT_SECRET`, `PORT`, and `GROQ_API_KEY` values. Never commit `.env` files.
4. Restart Expo after changing public environment variables: `pnpm exec expo start -c`.
5. Image analysis uses Groq's vision-capable `qwen/qwen3.8-27b` model. Confirm the Groq key has access to this model.
#   m e d i c i n e - i n f o r m e r  
 