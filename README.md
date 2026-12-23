# 🛡️ GUARDIAN Security Service

**Guardian** is an adaptive authentication service that intercepts anomalous login attempts using a transparent, rule-based trust scoring engine. Every sign-in is scored from its location, device fingerprint and local time, then allowed, challenged with an emailed code, or blocked. Every decision is logged with the reasons behind it.

---

## 🚀 Key Features

### 🔐 Adaptive Security Engine
- **Risk-based authentication**: each sign-in gets a 0-100 trust score from IP geolocation, device fingerprint, local hour and recent failed passwords.
- **Policy actions**: `ALLOW`, `CHALLENGE` (step-up code by email) or `BLOCK`, based on the score.
- **Learning baseline**: the first sign-in is always verified, which sets the usual city, country and trusted device. Each verified or trusted sign-in updates the baseline, so users who move or change devices are re-learned after one verification.
- **Graceful failure**: if the IP lookup fails or times out, the location rules are skipped and a single moderate penalty applies instead.

### 🧱 Hardening
- Passwords hashed with bcrypt; unknown usernames cost the same time as real ones, so timing does not reveal accounts.
- Wrong passwords are logged; an account is locked for 15 minutes after 5 failures.
- Verification codes are random, stored only as SHA-256 hashes, expire after 10 minutes, allow 5 tries and can be used once.
- The server scores the IP it sees. A client-supplied IP is honoured only in demo mode, which the server refuses to run in production.
- JWT sessions (HS256, 1 hour by default); the app will not start in production without a strong `JWT_SECRET`.
- Helmet headers, CORS allow-list, rate limiting, request size limits and Zod validation.
- The audit log is readable by admins only.

### 📊 Visibility
- Every attempt is stored with its score, outcome and the rules that fired (for example "Sign-in from London, usual country is UG (−50)").
- Admin dashboard with 24-hour stats, filters by outcome, the reasons for each decision, challenge results and paging.

---

## 🛠️ Technical Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Zustand, Framer Motion.
- **Backend**: Node.js, Express, TypeScript, Prisma (SQLite via better-sqlite3), Zod, Winston, Vitest + Supertest.

---

## 🔌 Getting Started

Requires Node.js 20.19 or later.

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env          # defaults work for local development
npx prisma generate
npx prisma migrate dev         # creates dev.db
npm run dev                    # http://localhost:3000
```

Create the admin who can read the audit log:
```bash
ADMIN_USERNAME=admin ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='choose-a-long-password' npm run create-admin
```
Running it for an existing username promotes that user to admin.

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env           # VITE_API_URL=http://localhost:3000/api
npm run dev                    # http://localhost:5173
```

### 3. Tests
```bash
cd backend && npm test     # unit + API tests
cd frontend && npm test    # sign-in, verification and dashboard screens
```
The backend tests build a throwaway SQLite database from the migrations and use a fixed table of IP addresses, so they run offline. The frontend tests render the app in jsdom against a mocked API.

---

## 🎬 Demo: the MVP story

With `DEMO_MODE=true` (the default outside production), the sign-in page shows a demo panel, and the emailed code is shown on screen because email is simulated.

1. **Create an account** on the sign-in page.
2. **First sign-in**: Guardian has no baseline, so it asks for the code (score 65, CHALLENGE). Enter it. Your city, country and this browser are now trusted.
3. **Sign in again** from the same place and browser: score 100, ALLOW.
4. **Simulate stolen credentials**: in the demo panel, pick another country's IP (or use a real VPN) and tick "Pretend to be a new device". Sign in: score 10, BLOCK.
5. **Trusted device abroad**: untick "new device" and sign in from the foreign IP: score 50, CHALLENGE.
6. **Open the Audit tab** as the admin to see every attempt, its score and why.

---

## 🛡️ Scoring rules

Starting from 100, these penalties apply (see `backend/src/services/TrustScorer.ts` to tune them):

| Signal | Penalty |
| :--- | :--- |
| No baseline yet (first sign-in) | score fixed at 65 |
| Different country from usual | −50 |
| Different city, same country | −35 |
| Device not trusted | −40 |
| Local time between 01:00 and 05:59 | −15 |
| IP location unavailable (instead of the location rules) | −25 |
| 3 or more wrong passwords in the last 15 minutes | −20 |

| Action | Score | Response |
| :--- | :--- | :--- |
| **ALLOW** | 80 - 100 | Signed in. Baseline refreshed. |
| **CHALLENGE** | 40 - 79 | Code sent by email. Once verified, the device is trusted and the location becomes usual. |
| **BLOCK** | 0 - 39 | Access denied with a plain explanation. |

---

## 🔗 API

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/health` | none | Health check |
| GET | `/api/config` | none | `{ demoMode }` for the frontend |
| POST | `/api/register` | none | `{ username, email, password }` |
| POST | `/api/login` | none | `{ username, password, deviceHash, ip? }` → ALLOW with token, CHALLENGE with `challengeId`, or 403 BLOCK |
| POST | `/api/challenge/verify` | none | `{ challengeId, code }` → token |
| GET | `/api/me` | user | Profile and learned baseline |
| GET | `/api/admin/logs` | admin | `?action=&username=&limit=&cursor=` |
| GET | `/api/admin/stats` | admin | Counts by outcome, all time and last 24 hours |

---

## ⚙️ Configuration

All settings are in `backend/.env.example`. For production:

- `NODE_ENV=production`, `DEMO_MODE=false`
- `JWT_SECRET` of at least 32 random characters (`openssl rand -hex 32`)
- `CORS_ORIGIN` set to the frontend's address
- `TRUST_PROXY=1` behind a load balancer such as Render, so the real client IP is scored
- `IP_INFO_TOKEN` for higher ipinfo.io limits
- Run `npx prisma migrate deploy` before starting, then `npm run build && npm start`

Email is simulated by `ConsoleMailer` (`backend/src/services/Mailer.ts`). To send real codes, implement the `Mailer` interface with an email provider and pass it to `createApp`.

---

## 📂 Project Structure

```text
├── backend/
│   ├── prisma/             # Database schema & migrations
│   ├── src/
│   │   ├── config/         # Validated environment settings
│   │   ├── controllers/    # Request orchestration
│   │   ├── middleware/     # Auth, security headers, rate limits, validation, errors
│   │   ├── repositories/   # Data access
│   │   ├── services/       # Trust scoring, policy, geolocation, challenges, mail
│   │   ├── scripts/        # create-admin
│   │   ├── app.ts          # createApp(), used by the server and the tests
│   │   └── server.ts       # Entry point
│   └── tests/              # Unit and API tests
└── frontend/
    └── src/
        ├── components/     # UI kit, risk meter, verification panel
        ├── hooks/          # Device fingerprint and public IP
        ├── lib/            # API client
        ├── pages/          # Sign-in, account, audit dashboard
        └── store/          # Session state
```

---

## 🔒 Known limits

- Email is mocked; codes are logged (and shown in demo mode) instead of sent.
- Lockout is per username, so someone who knows a username can lock it for 15 minutes. Rate limiting per IP limits how fast that can be done.
- Device fingerprints change when a browser updates or the screen changes; the user then verifies once more.
- SQLite suits a single instance. Moving to Postgres means changing the Prisma provider and adapter.
