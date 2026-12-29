# MediInfo AI

An AI-powered medicine and wellness information app built with **Expo, React Native, TypeScript, Express, PostgreSQL, and Google Gemini**.

MediInfo AI helps users explore medicine information, identify medicines from packaging images, compare medicines, review possible interactions, and access a collection of health and wellness utilities. It includes guest/local usage as well as optional account-based data synchronization.

> **Health and safety notice:** MediInfo AI provides informational assistance only. AI-generated content may be incomplete or inaccurate and is not a diagnosis, prescription, or substitute for a qualified healthcare professional. Always verify medicine and dosage information with a doctor or pharmacist. For emergencies, contact local emergency services.

---

## Contents

- [Highlights](#highlights)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Running the application](#running-the-application)
- [Database setup](#database-setup)
- [Available workspace commands](#available-workspace-commands)
- [Architecture overview](#architecture-overview)
- [API overview](#api-overview)
- [Privacy and security notes](#privacy-and-security-notes)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Highlights

### Medicine information
- Search for a medicine by name and view AI-generated information.
- Scan medicine packaging using an image and request medicine identification and details.
- Compare two medicines.
- Check possible interactions between multiple medicines.
- Ask medicine-related questions through the in-app chat.

### Health information and utilities
- Search for disease-related information and general guidance.
- Check symptoms and receive informational guidance.
- Access adult and child dosage-related calculators.
- Check food–drug interactions and identify pills.
- Use health and wellness features such as BMI, vitals, pulse, tracking, and insights.
- Find nearby hospitals, pharmacies, and clinics using location-based services.

### Personal organization
- Save favorite medicines and review search history.
- Manage a medicine cabinet and reminders.
- Use profile and settings features.
- Use the app as a guest with local device storage.
- Create an account to synchronize supported app data across devices.

Feature availability can depend on network access, device permissions, backend configuration, and third-party API availability.

## Technology stack

| Area | Technologies |
| --- | --- |
| Mobile app | React Native 0.81, Expo SDK 54, TypeScript |
| Navigation | Expo Router |
| Backend | Node.js, Express 5, TypeScript |
| AI | Google Gemini API (Gemini 2.5 Flash integration) |
| Database | PostgreSQL, Drizzle ORM |
| Database hosting | Compatible PostgreSQL provider (for example, Neon) |
| Local storage | AsyncStorage |
| Authentication | JWT, bcryptjs |
| Validation | Zod |
| Email | Nodemailer (optional SMTP configuration) |
| Workspace/package manager | pnpm workspaces |

## Repository structure

```text
.
├── artifacts/
│   ├── api-server/
│   │   ├── src/
│   │   │   ├── routes/          # API route handlers
│   │   │   ├── services/        # Gemini and email services
│   │   │   ├── middlewares/     # API middleware
│   │   │   └── lib/             # Shared server utilities
│   │   └── package.json
│   │
│   └── mobile/
│       ├── app/                 # Expo Router screens and routes
│       │   ├── (tabs)/          # Main tab screens
│       │   └── medicine/        # Medicine detail route
│       ├── components/          # Reusable UI components
│       ├── context/             # App and authentication contexts
│       ├── services/            # API, auth, sync and storage logic
│       ├── types/               # TypeScript types
│       ├── constants/           # App constants and theme colors
│       └── package.json
│
├── lib/
│   ├── api-client-react/        # Generated/shared API client
│   ├── api-spec/                # OpenAPI specification and codegen
│   ├── api-zod/                 # Shared Zod schemas
│   └── db/                      # Drizzle database schema and config
│
├── scripts/                     # Workspace scripts
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

## Prerequisites

Install the following before setting up the project:

- **Node.js 24** (the workspace is configured for Node 24).
- **pnpm 10** (the repository declares pnpm `10.34.9`).
- A Google Gemini API key for AI-powered backend features.
- A PostgreSQL database for account-based storage and synchronization.
- Expo Go or an Android/iOS simulator for mobile development. Some native features may require a development build or physical device.

## Getting started

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/<your-repository>.git
cd <your-repository>
```

Replace the URL and folder name with your actual GitHub repository details.

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment variables

Create the backend and mobile environment files described in [Environment configuration](#environment-configuration).

### 4. Set up the database

Configure `DATABASE_URL`, then push the Drizzle schema:

```bash
pnpm --filter @workspace/db run push
```

### 5. Start the backend

In the first terminal:

```bash
pnpm --filter @workspace/api-server run dev
```

The API server is configured to run on port **5000**.

### 6. Start the mobile app

In a second terminal:

```bash
pnpm --filter @workspace/mobile run dev
```

Follow the Expo CLI instructions to open the app in Expo Go or a suitable simulator. Ensure the mobile app's API domain points to a host reachable from the device. When testing on a physical phone, `localhost` usually refers to the phone itself, not your development computer.

## Environment configuration

The repository's README refers to these environment variables. Create the files locally; do not commit real credentials.

### Backend: `artifacts/api-server/.env`

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
JWT_SECRET=replace_with_a_long_random_secret
GEMINI_API_KEY=your_google_gemini_api_key

# Optional: configure SMTP to send password-reset emails.
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
```

- `DATABASE_URL`: PostgreSQL connection string.
- `JWT_SECRET`: secret used to sign authentication tokens. Use a strong, unique value.
- `GEMINI_API_KEY`: Google Gemini API key used by the backend AI service.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`: optional SMTP settings for password-reset email delivery. Without SMTP configuration, reset links are logged by the server for development rather than emailed.

Generate a random JWT secret locally, for example:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Mobile: `artifacts/mobile/.env`

```dotenv
EXPO_PUBLIC_DOMAIN=http://YOUR_API_HOST:5000
```

Set `YOUR_API_HOST` to the hostname or IP address where the API server can be reached from the device. Use the appropriate URL for your local network or deployment. Do not put the Gemini API key or JWT signing secret in the mobile environment.

> The ZIP does not include actual credentials. Keep `.env` files out of version control and use your hosting provider's secret/environment-variable manager in production.

## Running the application

For local development, run the backend and Expo app in separate terminals:

```bash
# Terminal 1 — API server
pnpm --filter @workspace/api-server run dev

# Terminal 2 — Expo mobile app
pnpm --filter @workspace/mobile run dev
```

The mobile application needs the backend for AI-powered operations. Features using device capabilities—such as camera, image selection, notifications, or location—also require the relevant device permissions.

## Database setup

The project uses PostgreSQL with Drizzle ORM. The database package contains the schema, including tables for:

- `users`
- `password_reset_tokens`
- `user_data`

After setting `DATABASE_URL` in the backend environment, run:

```bash
pnpm --filter @workspace/db run push
```

Run this when setting up a new database or when you intentionally need to apply schema changes. Review schema changes and back up important data before applying changes to a production database.

## Available workspace commands

| Command | Description |
| --- | --- |
| `pnpm install` | Install workspace dependencies |
| `pnpm --filter @workspace/mobile run dev` | Start the Expo development server |
| `pnpm --filter @workspace/api-server run dev` | Build and start the API server in development mode |
| `pnpm run typecheck` | Run TypeScript checks across the workspace |
| `pnpm run build` | Run typechecks and package build scripts |
| `pnpm --filter @workspace/db run push` | Push the Drizzle schema to the configured database |
| `pnpm --filter @workspace/api-spec run codegen` | Regenerate API client/hooks from the OpenAPI specification |

## Architecture overview

```text
┌───────────────────────────────┐
│      Expo / React Native      │
│                               │
│ Screens • Context • Services  │
└───────────────┬───────────────┘
                │ HTTP requests
                ▼
┌───────────────────────────────┐
│        Express API            │
│                               │
│ Auth • Medicine • Disease     │
│ Wellness • Sync                │
└───────────┬───────────┬───────┘
            │           │
            ▼           ▼
      Google Gemini  PostgreSQL
                       (Drizzle)
```

- The mobile app contains the screens, navigation, reusable components, app state, and device integrations.
- The Express backend exposes API routes and calls the Gemini service for AI-generated information.
- Gemini requests are made by the backend so the Gemini API key does not need to be bundled into the mobile app.
- AsyncStorage supports guest/local data persistence.
- Authenticated users can use the generic sync API backed by the `user_data` table to synchronize supported local data.
- Authentication uses email/password, JWT sessions, and bcrypt password hashing.

## API overview

The backend includes route groups for authentication, medicine information, disease information, wellness insights, health checks, and user data synchronization.

Examples of implemented medicine endpoints include:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/medicine/search` | Search for medicine information |
| `POST` | `/api/medicine/scan` | Analyze a medicine image |
| `POST` | `/api/medicine/compare` | Compare two medicines |
| `POST` | `/api/medicine/interaction` | Check interactions for a list of medicines |
| `POST` | `/api/medicine/chat` | Ask a medicine-related question |
| `POST` | `/api/medicine/symptoms` | Request symptom guidance |
| `POST` | `/api/disease/search` | Search disease-related information |
| `POST` | `/api/wellness/insight` | Generate an insight from wellness history |

Authentication and synchronization endpoints are also implemented. Refer to `lib/api-spec/openapi.yaml` and the route files in `artifacts/api-server/src/routes/` for the current API contract and request/response details. The endpoint list above is an overview, not a replacement for the OpenAPI specification.

## Privacy and security notes

- Never commit API keys, database credentials, JWT secrets, SMTP passwords, or real user data.
- Keep `GEMINI_API_KEY` on the backend; do not expose it through `EXPO_PUBLIC_*` variables.
- Use HTTPS and secure environment-variable storage when deploying.
- Request camera, photo-library, notification, and location permissions only when needed by the relevant feature.
- AI output can be wrong or outdated. Do not rely on it alone for medical decisions.

## Troubleshooting

**The mobile app cannot connect to the API**
- Confirm the API server is running on port `5000`.
- Check `EXPO_PUBLIC_DOMAIN` in `artifacts/mobile/.env`.
- If using a physical phone, use your computer's LAN IP or a reachable deployed API URL rather than `localhost`.
- Ensure the phone and computer can communicate on the network and that the port is not blocked.

**AI requests fail**
- Check that `GEMINI_API_KEY` is present and valid in the backend environment.
- Check backend logs for provider errors or rate limits.
- Confirm the backend can access the internet.

**Database or account operations fail**
- Verify `DATABASE_URL`.
- Confirm the database is reachable and the schema has been pushed.
- Check backend logs for connection or migration/schema errors.

**Password-reset emails are not arriving**
- Configure the SMTP variables in the backend environment.
- During development without SMTP, the reset link is logged by the server instead of being emailed.

## Contributing

Contributions and improvements are welcome.

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/your-feature`.
3. Make your changes and run `pnpm run typecheck`.
4. Commit your changes: `git commit -m "Add: your feature"`.
5. Push the branch and open a Pull Request.

Please avoid committing secrets, generated build output, or personal data.

## License

The root `package.json` declares the project license as **MIT**. If you distribute this repository, make sure the repository includes the corresponding `LICENSE` file and that it reflects the intended license terms.
